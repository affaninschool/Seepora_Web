import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Camera,
  Maximize2,
  Minimize2,
  Droplet,
  Eye,
  EyeOff,
  RotateCw
} from 'lucide-react';

export type LabPipeMaterial = 'PVC' | 'HDPE' | 'IRON' | 'COPPER';
export type LabCameraPreset = 'hero' | 'macro_invert' | 'dual_crown' | 'cutaway_bore';

export interface VirtualLab3DProps {
  pipeMaterial: LabPipeMaterial;
  flowRate: number;
  pressure: number;
  crackSize: number;
  externalRain: number;
  dualStripMode: boolean;
  leakAxialPercent: number;
  leakAngularPos: number;
  showStreamlines: boolean;
  showLeakVisuals: boolean;
  showSensorPulses: boolean;
  cutawayMode: boolean;
  isSimPlaying: boolean;
  simSpeed: number;
  invertResistanceKOhms: number;
  crownResistanceKOhms: number;
  invertVoltage: number;
  invertWettingPercent: number;
  crownWettingPercent: number;
  classificationLabel: string;
  classificationType: string;
  isAlert: boolean;
  onRelocateLeakAxial?: (pct: number) => void;
  onToggleCutaway?: () => void;
}

const CAMERA_PRESETS: Record<
  LabCameraPreset,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  hero: {
    label: 'Hero 3/4 Bench',
    pos: [3.2, 2.25, 3.85],
    target: [0.1, 0.95, 0.15]
  },
  macro_invert: {
    label: 'Macro Invert Strip',
    pos: [1.35, 0.85, 1.85],
    target: [0, 0.72, 0]
  },
  dual_crown: {
    label: 'Dual-Strip Differential',
    pos: [-2.1, 2.05, 2.55],
    target: [0, 1.15, 0]
  },
  cutaway_bore: {
    label: 'Cutaway Bore & Gauge',
    pos: [-2.65, 1.65, 2.0],
    target: [-1.25, 1.22, 0]
  }
};

const PIPE_MATERIAL_SPECS: Record<
  LabPipeMaterial,
  { color: number; roughness: number; metalness: number; flangeColor: number }
> = {
  PVC: { color: 0xe2e8f0, roughness: 0.36, metalness: 0.06, flangeColor: 0x94a3b8 },
  HDPE: { color: 0x1e293b, roughness: 0.56, metalness: 0.08, flangeColor: 0x334155 },
  COPPER: { color: 0xd97706, roughness: 0.22, metalness: 0.88, flangeColor: 0xb45309 },
  IRON: { color: 0x475569, roughness: 0.44, metalness: 0.76, flangeColor: 0x334155 }
};

// Reusable math objects outside animation loop (zero GC)
const _dummy = new THREE.Object3D();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _vec3 = new THREE.Vector3();

function createProceduralTextures(maxAniso: number) {
  // 1. Calibrated Optical Lab Bench Surface Texture
  const benchCanvas = document.createElement('canvas');
  benchCanvas.width = 1024;
  benchCanvas.height = 512;
  const bCtx = benchCanvas.getContext('2d')!;
  bCtx.fillStyle = '#182234';
  bCtx.fillRect(0, 0, 1024, 512);

  // Subtle metallic grid + optical breadboard holes
  bCtx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  bCtx.lineWidth = 1;
  for (let x = 0; x <= 1024; x += 32) {
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.lineTo(x, 512);
    bCtx.stroke();
  }
  for (let y = 0; y <= 512; y += 32) {
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(1024, y);
    bCtx.stroke();
  }
  bCtx.fillStyle = 'rgba(15, 23, 42, 0.65)';
  for (let x = 16; x < 1024; x += 32) {
    for (let y = 16; y < 512; y += 32) {
      bCtx.beginPath();
      bCtx.arc(x, y, 2.2, 0, Math.PI * 2);
      bCtx.fill();
    }
  }
  // Bench millimeter calibration rule along front edge
  bCtx.fillStyle = '#0f172a';
  bCtx.fillRect(40, 446, 944, 34);
  bCtx.strokeStyle = '#38bdf8';
  bCtx.lineWidth = 1.2;
  bCtx.strokeRect(40, 446, 944, 34);
  bCtx.fillStyle = '#bae6fd';
  bCtx.font = 'bold 14px monospace';
  bCtx.fillText('SEEPORA HYDRAULIC RIG · 50mm TEST SPAN (420 mm)', 60, 468);
  bCtx.fillStyle = '#94a3b8';
  bCtx.font = '11px monospace';
  bCtx.fillText('CALIBRATION BENCH · 0–8 BAR HYDROSTATIC LOOP', 650, 468);

  const benchTex = new THREE.CanvasTexture(benchCanvas);
  benchTex.colorSpace = THREE.SRGBColorSpace;
  benchTex.anisotropy = maxAniso;

  // 2. Bourdon Pressure Gauge Dial Face (0 - 8 BAR)
  const dialCanvas = document.createElement('canvas');
  dialCanvas.width = 512;
  dialCanvas.height = 512;
  const dCtx = dialCanvas.getContext('2d')!;
  dCtx.fillStyle = '#ffffff';
  dCtx.beginPath();
  dCtx.arc(256, 256, 248, 0, Math.PI * 2);
  dCtx.fill();
  dCtx.strokeStyle = '#cbd5e1';
  dCtx.lineWidth = 8;
  dCtx.stroke();

  // Pressure arc zones
  dCtx.lineWidth = 16;
  dCtx.strokeStyle = '#10b981';
  dCtx.beginPath();
  dCtx.arc(256, 256, 185, Math.PI * 0.78, Math.PI * 1.45);
  dCtx.stroke();
  dCtx.strokeStyle = '#f59e0b';
  dCtx.beginPath();
  dCtx.arc(256, 256, 185, Math.PI * 1.45, Math.PI * 1.85);
  dCtx.stroke();
  dCtx.strokeStyle = '#e11d48';
  dCtx.beginPath();
  dCtx.arc(256, 256, 185, Math.PI * 1.85, Math.PI * 2.22);
  dCtx.stroke();

  // Tick marks 0..8
  for (let i = 0; i <= 16; i++) {
    const val = i * 0.5;
    const ang = (-125 + (val / 8) * 250 - 90) * (Math.PI / 180);
    const isMajor = i % 2 === 0;
    const r1 = isMajor ? 154 : 166;
    const r2 = 180;
    dCtx.strokeStyle = '#0f172a';
    dCtx.lineWidth = isMajor ? 5 : 2.5;
    dCtx.beginPath();
    dCtx.moveTo(256 + Math.cos(ang) * r1, 256 + Math.sin(ang) * r1);
    dCtx.lineTo(256 + Math.cos(ang) * r2, 256 + Math.sin(ang) * r2);
    dCtx.stroke();
    if (isMajor) {
      const lx = 256 + Math.cos(ang) * 124;
      const ly = 256 + Math.sin(ang) * 124;
      dCtx.fillStyle = '#0f172a';
      dCtx.font = 'bold 28px monospace';
      dCtx.textAlign = 'center';
      dCtx.textBaseline = 'middle';
      dCtx.fillText(String(val), lx, ly);
    }
  }
  dCtx.fillStyle = '#334155';
  dCtx.font = 'bold 24px monospace';
  dCtx.textAlign = 'center';
  dCtx.fillText('BAR', 256, 340);
  dCtx.fillStyle = '#0284c7';
  dCtx.font = 'bold 16px sans-serif';
  dCtx.fillText('SEEPORA LINE', 256, 372);

  const dialTex = new THREE.CanvasTexture(dialCanvas);
  dialTex.colorSpace = THREE.SRGBColorSpace;
  dialTex.anisotropy = maxAniso;

  // 3. Dynamic Live OLED Telemetry Display Texture on ESP8266 Bench Module
  const oledCanvas = document.createElement('canvas');
  oledCanvas.width = 512;
  oledCanvas.height = 256;
  const oledCtx = oledCanvas.getContext('2d')!;
  const oledTex = new THREE.CanvasTexture(oledCanvas);
  oledTex.colorSpace = THREE.SRGBColorSpace;
  oledTex.anisotropy = maxAniso;

  return {
    benchTex,
    dialTex,
    oledCanvas,
    oledCtx,
    oledTex,
    allTextures: [benchTex, dialTex, oledTex]
  };
}

export const VirtualLab3DScene: React.FC<VirtualLab3DProps> = (props) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [activePreset, setActivePreset] = useState<LabCameraPreset>('hero');
  const [autoOrbit, setAutoOrbit] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [contextLost, setContextLost] = useState<boolean>(false);

  // Store reactive props in ref so WebGL loop reads latest values with zero teardown
  const propsRef = useRef<VirtualLab3DProps>(props);
  propsRef.current = props;

  const camControlRef = useRef<{
    triggerPreset: (p: LabCameraPreset) => void;
    autoOrbit: boolean;
    transitionActive: boolean;
  }>({
    triggerPreset: () => {},
    autoOrbit: false,
    transitionActive: false
  });
  camControlRef.current.autoOrbit = autoOrbit;

  // Fullscreen management
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {
        setIsFullscreen((prev) => !prev);
      });
    } else {
      document.exitFullscreen?.().catch(() => {
        setIsFullscreen(false);
      });
    }
  };

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    // 1. Detect software WebGL cleanly per Three.js directives
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const gpu = String(probe.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = mount.clientWidth || 720;
    const height = mount.clientHeight || 480;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance'
    });
    const isCompactViewport = window.innerWidth < 1024;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isCompactViewport ? 1.5 : 2)
    );
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c1524);
    scene.fog = null;

    // Procedural Studio IBL Environment (mandatory for crisp PBR copper/steel/water reflections)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.72;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    camera.position.set(...CAMERA_PRESETS.hero.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.hero.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.35;
    controls.maxDistance = 8.5;
    controls.maxPolarAngle = Math.PI * 0.49;

    const onControlStart = () => {
      camControlRef.current.transitionActive = false;
      setAutoOrbit(false);
    };
    controls.addEventListener('start', onControlStart);

    camControlRef.current.triggerPreset = (p: LabCameraPreset) => {
      const spec = CAMERA_PRESETS[p];
      _camGoalPos.set(...spec.pos);
      _camGoalTarget.set(...spec.target);
      camControlRef.current.transitionActive = true;
      setActivePreset(p);
    };

    // Resource tracking for clean dispose
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createProceduralTextures(maxAniso);

    // 2. Three-Point Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.95);
    keyLight.position.set(4.5, 6.5, 4.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      const shadowRes = isCompactViewport ? 1024 : 2048;
      keyLight.shadow.mapSize.set(shadowRes, shadowRes);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 18;
      keyLight.shadow.camera.left = -4;
      keyLight.shadow.camera.right = 4;
      keyLight.shadow.camera.top = 4;
      keyLight.shadow.camera.bottom = -4;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.1);
    rimLight.position.set(-4.2, 3.2, -3.5);
    scene.add(rimLight);

    const invertSpot = new THREE.PointLight(0x0ea5e9, 0.9, 3.5, 2);
    invertSpot.position.set(0, 0.35, 0.85);
    scene.add(invertSpot);

    // 3. Optical Lab Workbench & Grounding Base
    const benchGroup = new THREE.Group();
    const benchTopMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.benchTex,
        roughness: 0.42,
        metalness: 0.25
      })
    );
    const benchTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.6, 0.14, 3.2)), benchTopMat);
    benchTop.position.set(0, -0.07, 0);
    benchTop.receiveShadow = true;
    benchGroup.add(benchTop);

    const trimMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.72 })
    );
    const benchFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.72, 0.08, 3.32)), trimMat);
    benchFrame.position.set(0, -0.14, 0);
    benchGroup.add(benchFrame);

    // Subtle dark surround floor beneath table so nothing floats in void
    const studioFloor = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(14, 48)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x09101c, roughness: 0.92, metalness: 0.05 }))
    );
    studioFloor.rotation.x = -Math.PI / 2;
    studioFloor.position.y = -0.22;
    benchGroup.add(studioFloor);

    // Cast-Aluminum Pipe Cradle Stanchions (Left & Right)
    const alumMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.82 })
    );
    const darkRubberMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85, metalness: 0.05 })
    );
    [-1.65, 1.65].forEach((sx) => {
      const foot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.07, 0.56)), darkRubberMat);
      foot.position.set(sx, 0.035, 0);
      foot.castShadow = true;
      foot.receiveShadow = true;
      benchGroup.add(foot);

      const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.065, 0.085, 0.92, 20)), alumMat);
      post.position.set(sx, 0.52, 0);
      post.castShadow = true;
      benchGroup.add(post);

      const collar = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.37, 0.032, 12, 32)),
        trimMat
      );
      collar.rotation.y = Math.PI / 2;
      collar.position.set(sx, 1.24, 0);
      collar.castShadow = true;
      benchGroup.add(collar);
    });
    scene.add(benchGroup);

    // 4. Composite 50 mm Test Pipe Assembly (Span x: -1.95 to +1.95, center y = 1.24)
    const PIPE_Y = 1.24;
    const PIPE_R_OUTER = 0.35;
    const PIPE_R_INNER = 0.295;
    const PIPE_LEN = 3.9;

    const pipeAssembly = new THREE.Group();
    const pipeOuterMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xe2e8f0,
        roughness: 0.36,
        metalness: 0.06,
        transparent: true,
        opacity: 0.42,
        clearcoat: 0.65,
        clearcoatRoughness: 0.14,
        depthWrite: false
      })
    );
    const pipeWallMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(PIPE_R_OUTER, PIPE_R_OUTER, PIPE_LEN, 48, 1, true)),
      pipeOuterMat
    );
    pipeWallMesh.rotation.z = Math.PI / 2;
    pipeWallMesh.position.set(0, PIPE_Y, 0);
    pipeWallMesh.renderOrder = 3;
    pipeWallMesh.castShadow = true;
    pipeAssembly.add(pipeWallMesh);

    // Inner Pressurized Water Core Cylinder
    const waterCoreMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x0284c7,
        emissive: 0x0369a1,
        emissiveIntensity: 0.22,
        roughness: 0.1,
        metalness: 0.02,
        transparent: true,
        opacity: 0.58,
        ior: 1.33,
        depthWrite: false
      })
    );
    const waterCoreMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(PIPE_R_INNER, PIPE_R_INNER, PIPE_LEN - 0.02, 36)),
      waterCoreMat
    );
    waterCoreMesh.rotation.z = Math.PI / 2;
    waterCoreMesh.position.set(0, PIPE_Y, 0);
    waterCoreMesh.renderOrder = 1;
    pipeAssembly.add(waterCoreMesh);

    // Bolted Coupling Flanges at both ends (-1.98 and +1.98)
    const flangeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.78 })
    );
    const boltMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.9 })
    );
    [-1.98, 1.98].forEach((fx) => {
      const disc = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.49, 0.49, 0.08, 32)),
        flangeMat
      );
      disc.rotation.z = Math.PI / 2;
      disc.position.set(fx, PIPE_Y, 0);
      disc.castShadow = true;
      pipeAssembly.add(disc);

      const gasket = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.47, 0.47, 0.03, 32)),
        darkRubberMat
      );
      gasket.rotation.z = Math.PI / 2;
      gasket.position.set(fx + (fx < 0 ? -0.05 : 0.05), PIPE_Y, 0);
      pipeAssembly.add(gasket);

      // 6 hex bolts per flange
      for (let b = 0; b < 6; b++) {
        const ang = (b / 6) * Math.PI * 2;
        const bolt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.14, 6)), boltMat);
        bolt.rotation.z = Math.PI / 2;
        bolt.position.set(fx, PIPE_Y + Math.sin(ang) * 0.415, Math.cos(ang) * 0.415);
        pipeAssembly.add(bolt);
      }

      // Vertical supply riser stub connecting down into optical table manifold
      const elbow = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.32, 24)),
        flangeMat
      );
      elbow.rotation.z = Math.PI / 2;
      elbow.position.set(fx + (fx < 0 ? -0.18 : 0.18), PIPE_Y, 0);
      pipeAssembly.add(elbow);

      const riser = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 1.24, 24)),
        trimMat
      );
      riser.position.set(fx + (fx < 0 ? -0.3 : 0.3), PIPE_Y / 2, 0);
      riser.castShadow = true;
      pipeAssembly.add(riser);
    });

    // Bourdon Pressure Gauge mounted atop inlet pipe (-1.45, PIPE_Y + 0.56, 0)
    const gaugeGroup = new THREE.Group();
    gaugeGroup.position.set(-1.45, PIPE_Y + 0.56, 0.02);
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 16)), boltMat);
    stem.position.y = -0.16;
    gaugeGroup.add(stem);

    const bezel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.09, 32)), boltMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.castShadow = true;
    gaugeGroup.add(bezel);

    const dialFace = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(0.21, 32)),
      trackMat(new THREE.MeshBasicMaterial({ map: textures.dialTex }))
    );
    dialFace.position.z = 0.047;
    gaugeGroup.add(dialFace);

    const needlePivot = new THREE.Group();
    needlePivot.position.z = 0.052;
    const needleMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.016, 0.16, 0.008)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0xe11d48 }))
    );
    needleMesh.position.y = 0.065;
    needlePivot.add(needleMesh);
    const needleCap = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.015, 16)),
      darkRubberMat
    );
    needleCap.rotation.x = Math.PI / 2;
    needlePivot.add(needleCap);
    gaugeGroup.add(needlePivot);
    pipeAssembly.add(gaugeGroup);

    scene.add(pipeAssembly);

    // 5. Instanced Parabolic Laminar Flow Tracer Particles (72 particles inside bore)
    const flowCount = 72;
    const flowGeo = trackGeo(new THREE.SphereGeometry(0.022, 10, 10));
    const flowMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.85
      })
    );
    const flowInst = new THREE.InstancedMesh(flowGeo, flowMat, flowCount);
    flowInst.frustumCulled = false;
    const flowSeeds = Array.from({ length: flowCount }, (_, idx) => {
      const radialFrac = Math.sqrt((idx % 9) / 9) * 0.82;
      const angle = (idx * 2.39996) % (Math.PI * 2);
      return {
        radialFrac,
        r: radialFrac * (PIPE_R_INNER - 0.03),
        angle,
        phase: (idx / flowCount + Math.random() * 0.1) % 1,
        parabolicFactor: Math.max(0.32, 1 - radialFrac * radialFrac * 0.72),
        scale: 0.75 + (idx % 3) * 0.25
      };
    });
    scene.add(flowInst);

    // 6. Dual Surface-Mounted SEEPORA Rainwater Sensor Strips (Invert 6 o'clock + Crown 12 o'clock)
    const STRIP_LEN = 3.2;
    const STRIP_W = 0.22;
    const INVERT_Y = PIPE_Y - PIPE_R_OUTER - 0.028; // 0.862
    const CROWN_Y = PIPE_Y + PIPE_R_OUTER + 0.028; // 1.618

    const buildSensorStrip = (yPos: number, isInvert: boolean) => {
      const grp = new THREE.Group();
      grp.position.set(0, yPos, 0);

      const pcbMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x064e3b,
          roughness: 0.45,
          metalness: 0.25
        })
      );
      const board = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(STRIP_LEN, 0.026, STRIP_W)),
        pcbMat
      );
      board.castShadow = true;
      board.receiveShadow = true;
      grp.add(board);

      // 32 Interdigitated Nickel-Gold Fingers along strip span
      const traceMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          roughness: 0.2,
          metalness: 0.9,
          emissive: 0x000000,
          emissiveIntensity: 0
        })
      );
      const fingerGeo = trackGeo(new THREE.BoxGeometry(0.026, 0.008, STRIP_W * 0.76));
      for (let i = 0; i < 32; i++) {
        const fx = -STRIP_LEN / 2 + 0.14 + (i / 31) * (STRIP_LEN - 0.28);
        const finger = new THREE.Mesh(fingerGeo, traceMat);
        finger.position.set(fx, isInvert ? -0.015 : 0.015, (i % 2 === 0 ? 1 : -1) * 0.012);
        grp.add(finger);
      }

      // 3 UV-Stabilized Nylon Zip-Tie Mounting Straps wrapping pipe
      [-1.15, 0, 1.15].forEach((zx) => {
        const zip = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(PIPE_R_OUTER + 0.014, 0.01, 8, 32)),
          darkRubberMat
        );
        zip.rotation.y = Math.PI / 2;
        zip.position.set(zx, PIPE_Y - yPos, 0);
        grp.add(zip);
      });

      return { grp, traceMat, pcbMat };
    };

    const invertStrip = buildSensorStrip(INVERT_Y, true);
    scene.add(invertStrip.grp);

    const crownStrip = buildSensorStrip(CROWN_Y, false);
    scene.add(crownStrip.grp);

    // Localized Wet Puddle Film + Detection Ripple Rings on Lower Invert Strip
    const wetFilmMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x0ea5e9,
        emissive: 0x0284c7,
        emissiveIntensity: 0.35,
        roughness: 0.06,
        metalness: 0.08,
        transparent: true,
        opacity: 0,
        clearcoat: 1.0
      })
    );
    const wetFilmMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.24, 0.26, 0.014, 24)),
      wetFilmMat
    );
    wetFilmMesh.position.set(0, INVERT_Y + 0.016, 0);
    scene.add(wetFilmMesh);

    const crownWetMat = wetFilmMat.clone();
    materials.push(crownWetMat);
    const crownWetMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 0.014, 24)),
      crownWetMat
    );
    crownWetMesh.scale.set(3.1, 1, 0.25);
    crownWetMesh.position.set(0, CROWN_Y + 0.016, 0);
    scene.add(crownWetMesh);

    // Expanding concentric 3D detection alert rings centered at leakX on invert strip
    const alertRingMats: THREE.MeshBasicMaterial[] = [];
    const alertRings: THREE.Mesh[] = [];
    for (let r = 0; r < 3; r++) {
      const rMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xf43f5e,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide
        })
      );
      alertRingMats.push(rMat);
      const rMesh = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.08, 0.115, 28)), rMat);
      rMesh.rotation.x = -Math.PI / 2;
      rMesh.position.set(0, INVERT_Y - 0.025, 0);
      scene.add(rMesh);
      alertRings.push(rMesh);
    }

    // 7. Dynamic Fissure Aperture Ring + Circumferential Gravity Film Stream + Falling Teardrops
    const fissureMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide })
    );
    const fissureMarker = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.042, 16, 16)), fissureMat);
    scene.add(fissureMarker);

    const gravityStreamMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.82 })
    );
    const gravityStreamBeads: THREE.Mesh[] = [];
    const beadGeo = trackGeo(new THREE.SphereGeometry(0.024, 10, 10));
    for (let i = 0; i < 8; i++) {
      const bead = new THREE.Mesh(beadGeo, gravityStreamMat);
      bead.visible = false;
      scene.add(bead);
      gravityStreamBeads.push(bead);
    }

    // Teardrop LatheGeometry for pressurized escaping droplets
    const dropPts = [
      new THREE.Vector2(0.001, 0.055),
      new THREE.Vector2(0.016, 0.025),
      new THREE.Vector2(0.026, -0.008),
      new THREE.Vector2(0.018, -0.03),
      new THREE.Vector2(0.001, -0.036)
    ];
    const dropGeo = trackGeo(new THREE.LatheGeometry(dropPts, 14));
    const dropMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.25,
        roughness: 0.05,
        transparent: true,
        opacity: 0.9
      })
    );
    const leakDropCount = 24;
    const leakDropsInst = new THREE.InstancedMesh(dropGeo, dropMat, leakDropCount);
    leakDropsInst.frustumCulled = false;
    scene.add(leakDropsInst);

    // 8. Simulated External Rainfall Instanced Streaks (110 streaks)
    const rainCount = 110;
    const rainGeo = trackGeo(new THREE.CylinderGeometry(0.004, 0.004, 0.28, 6));
    const rainMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.62 })
    );
    const rainInst = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
    rainInst.frustumCulled = false;
    const rainSeeds = Array.from({ length: rainCount }, () => ({
      x: (Math.random() - 0.5) * 4.4,
      z: (Math.random() - 0.5) * 1.4,
      phase: Math.random(),
      speed: 2.2 + Math.random() * 1.2
    }));
    scene.add(rainInst);

    // 9. Bench Electronics Station (ESP8266 NodeMCU + LM393 + Live OLED Screen + 85dB Piezo Buzzer)
    const elecStation = new THREE.Group();
    elecStation.position.set(0.3, 0.0, 1.05);

    const boxBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.35, 0.1, 0.72)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.48, metalness: 0.08 }))
    );
    boxBase.position.y = 0.05;
    boxBase.castShadow = true;
    boxBase.receiveShadow = true;
    elecStation.add(boxBase);

    // LM393 Blue Module + Potentiometer
    const lmBoard = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.45, 0.04, 0.34)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4, metalness: 0.2 }))
    );
    lmBoard.position.set(-0.78, 0.12, 0);
    elecStation.add(lmBoard);
    const trimPot = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.11, 0.09, 0.11)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 }))
    );
    trimPot.position.set(-0.78, 0.18, 0.04);
    elecStation.add(trimPot);

    const d0LedMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 0.4
      })
    );
    const d0Led = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.032, 12, 12)), d0LedMat);
    d0Led.position.set(-0.62, 0.16, -0.09);
    elecStation.add(d0Led);

    // ESP8266 NodeMCU + Shield + Live OLED Display Panel
    const espBoard = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.68, 0.04, 0.4)),
      darkRubberMat
    );
    espBoard.position.set(-0.08, 0.12, 0);
    elecStation.add(espBoard);
    const rfShield = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.24, 0.045, 0.22)),
      alumMat
    );
    rfShield.position.set(-0.18, 0.16, 0);
    elecStation.add(rfShield);

    // Tilted 3D Bench OLED Monitor showing live numbers on the desk
    const oledChassis = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.66, 0.34, 0.05)),
      trimMat
    );
    oledChassis.position.set(0.55, 0.25, -0.08);
    oledChassis.rotation.x = -0.35;
    elecStation.add(oledChassis);

    const oledScreen = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.6, 0.29)),
      trackMat(new THREE.MeshBasicMaterial({ map: textures.oledTex }))
    );
    oledScreen.position.set(0.55, 0.258, -0.052);
    oledScreen.rotation.x = -0.35;
    elecStation.add(oledScreen);

    // 85dB Piezo Buzzer Cylinder + Expanding Sound Rings
    const buzzerMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 24)),
      darkRubberMat
    );
    buzzerMesh.position.set(1.0, 0.16, 0.14);
    elecStation.add(buzzerMesh);

    const soundWaveMats: THREE.MeshBasicMaterial[] = [];
    const soundWaveRings: THREE.Mesh[] = [];
    for (let s = 0; s < 3; s++) {
      const sMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xf43f5e,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide
        })
      );
      soundWaveMats.push(sMat);
      const sRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.11, 0.135, 24)), sMat);
      sRing.rotation.x = -Math.PI / 2;
      sRing.position.set(1.0, 0.24, 0.14);
      elecStation.add(sRing);
      soundWaveRings.push(sRing);
    }
    scene.add(elecStation);

    // Curved Jumper Wires connecting Sensor Strips -> Bench Electronics + Signal Pulse Orbs
    const invertWireCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.55, INVERT_Y, 0.08),
      new THREE.Vector3(1.75, 0.52, 0.55),
      new THREE.Vector3(1.1, 0.2, 0.95),
      new THREE.Vector3(-0.48, 0.14, 1.05)
    ]);
    const crownWireCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.55, CROWN_Y, 0.08),
      new THREE.Vector3(2.05, 1.15, 0.45),
      new THREE.Vector3(1.6, 0.38, 0.85),
      new THREE.Vector3(-0.35, 0.14, 0.95)
    ]);
    const invertWireMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(invertWireCurve, 28, 0.014, 8, false)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.4 }))
    );
    const crownWireMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(crownWireCurve, 28, 0.014, 8, false)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 }))
    );
    scene.add(invertWireMesh, crownWireMesh);

    const pulseOrbMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0 })
    );
    const invertOrb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.036, 12, 12)), pulseOrbMat);
    scene.add(invertOrb);

    // Click pipe wall in 3D to relocate axial leak position
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPt = { x: 0, y: 0 };
    const onPointerDown = (e: PointerEvent) => {
      downPt = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects([pipeWallMesh, waterCoreMesh], false);
      if (hits.length > 0 && propsRef.current.onRelocateLeakAxial) {
        const hitX = hits[0].point.x;
        const rawPct = Math.round(((hitX + 1.95) / 3.9) * 100);
        const clamped = Math.max(20, Math.min(80, rawPct));
        propsRef.current.onRelocateLeakAxial(clamped);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Safe ResizeObserver
    let lastW = width;
    let lastH = height;
    let resizeRaf = 0;
    let disposed = false;

    const handleResize = () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        if (!mount || disposed) return;
        const w = mount.clientWidth;
        const h = mount.clientHeight;
        if (w <= 0 || h <= 0 || (w === lastW && h === lastH)) return;
        lastW = w;
        lastH = h;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      });
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(mount);

    const onCtxLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onCtxRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onCtxLost);
    renderer.domElement.addEventListener('webglcontextrestored', onCtxRestored);

    const clock = new THREE.Clock();
    let simAccumTime = 0;
    let frameId = 0;
    let oledCounter = 0;
    let isVisible = true;

    const visibilityObserver = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    visibilityObserver.observe(mount);

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      if (!isVisible || document.hidden) {
        clock.getDelta();
        if (isSoftwareGl) {
          frameId = window.setTimeout(tick, 200);
        } else {
          frameId = requestAnimationFrame(tick);
        }
        return;
      }
      const rawDelta = Math.min(clock.getDelta(), 0.08);
      const p = propsRef.current;

      if (p.isSimPlaying) {
        simAccumTime += rawDelta * p.simSpeed;
      }

      // Smooth Camera Preset Glide or Optional Judge Showcase Auto-Orbit
      if (camControlRef.current.transitionActive) {
        camera.position.lerp(_camGoalPos, 1 - Math.exp(-5.5 * rawDelta));
        controls.target.lerp(_camGoalTarget, 1 - Math.exp(-5.5 * rawDelta));
        if (camera.position.distanceTo(_camGoalPos) < 0.025) {
          camControlRef.current.transitionActive = false;
        }
      } else if (camControlRef.current.autoOrbit && !isSoftwareGl) {
        const orbitAngle = rawDelta * 0.28;
        _vec3.copy(camera.position).sub(controls.target);
        _vec3.applyAxisAngle(THREE.Object3D.DEFAULT_UP, orbitAngle);
        camera.position.copy(controls.target).add(_vec3);
      }
      controls.update();

      // Update Pipe Material & Cutaway Transparency
      const matSpec = PIPE_MATERIAL_SPECS[p.pipeMaterial];
      pipeOuterMat.color.setHex(matSpec.color);
      pipeOuterMat.roughness = matSpec.roughness;
      pipeOuterMat.metalness = matSpec.metalness;
      pipeOuterMat.transparent = p.cutawayMode;
      pipeOuterMat.opacity = p.cutawayMode ? 0.34 : 0.96;
      pipeOuterMat.depthWrite = !p.cutawayMode;
      flangeMat.color.setHex(matSpec.flangeColor);

      // Update Bourdon Pressure Gauge Needle (-125 deg to +125 deg)
      const targetAngleRad = -((-125 + (p.pressure / 8.0) * 250) * Math.PI) / 180;
      const flutter = p.isSimPlaying ? Math.sin(simAccumTime * 14) * 0.012 : 0;
      needlePivot.rotation.z = THREE.MathUtils.damp(
        needlePivot.rotation.z,
        targetAngleRad + flutter,
        10,
        rawDelta
      );

      // Animate Parabolic Flow Tracer Particles inside bore
      flowInst.visible = p.showStreamlines && p.cutawayMode;
      const flowSpeedFactor = p.flowRate > 0 ? 0.12 + (p.flowRate / 100) * 0.75 : 0;
      for (let i = 0; i < flowCount; i++) {
        const seed = flowSeeds[i];
        const prog = (seed.phase + simAccumTime * flowSpeedFactor * seed.parabolicFactor) % 1;
        const px = -1.9 + prog * 3.8;
        const py = PIPE_Y + Math.sin(seed.angle + simAccumTime * 0.6) * seed.r;
        const pz = Math.cos(seed.angle + simAccumTime * 0.6) * seed.r;
        _dummy.position.set(px, py, pz);
        _dummy.scale.setScalar(seed.scale);
        _dummy.updateMatrix();
        flowInst.setMatrixAt(i, _dummy.matrix);
      }
      flowInst.instanceMatrix.needsUpdate = true;

      // Leak Location Coordinates
      const leakX = -1.95 + (p.leakAxialPercent / 100) * 3.9;
      const leakActive = p.crackSize > 0 && p.showLeakVisuals;
      const angRad = (p.leakAngularPos * Math.PI) / 180;

      // Fissure Marker on Pipe Wall
      fissureMarker.visible = p.crackSize > 0;
      if (p.crackSize > 0) {
        const fy = PIPE_Y + Math.cos(angRad) * PIPE_R_OUTER;
        const fz = Math.sin(angRad) * PIPE_R_OUTER;
        fissureMarker.position.set(leakX, fy, fz);
        const fScale = 0.65 + (p.crackSize / 500) * 1.1;
        fissureMarker.scale.setScalar(fScale);
        fissureMat.color.setHex(p.isAlert ? 0xf43f5e : 0xf59e0b);
      }

      // Gravity-Driven Circumferential Film Beads flowing to 6 o'clock (ang = 180 deg)
      gravityStreamBeads.forEach((bead, bIdx) => {
        bead.visible = leakActive;
        if (leakActive) {
          const beadProg = (simAccumTime * (0.65 + p.pressure * 0.12) + bIdx / 8) % 1;
          const curDeg = p.leakAngularPos + (180 - p.leakAngularPos) * beadProg;
          const curRad = (curDeg * Math.PI) / 180;
          bead.position.set(
            leakX + Math.sin(bIdx) * 0.015,
            PIPE_Y + Math.cos(curRad) * (PIPE_R_OUTER + 0.015),
            Math.sin(curRad) * (PIPE_R_OUTER + 0.015)
          );
        }
      });

      // Falling Droplets from Invert Pipe Wall onto Lower Sensor Strip
      leakDropsInst.visible = leakActive;
      for (let i = 0; i < leakDropCount; i++) {
        if (!leakActive) {
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          leakDropsInst.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const fallFreq = 1.4 + p.pressure * 0.35;
        const frac = (simAccumTime * fallFreq + i / leakDropCount) % 1;
        const dropY = PIPE_Y - PIPE_R_OUTER - frac * 0.16;
        const spreadX = Math.sin(i * 2.13) * Math.min(0.18, p.crackSize / 2400);
        const spreadZ = Math.cos(i * 1.71) * Math.min(0.06, p.crackSize / 6500);
        _dummy.position.set(leakX + spreadX, dropY, spreadZ);
        _dummy.scale.setScalar(0.6 + (p.crackSize / 500) * 0.9);
        _dummy.updateMatrix();
        leakDropsInst.setMatrixAt(i, _dummy.matrix);
      }
      leakDropsInst.instanceMatrix.needsUpdate = true;

      // Dual Sensor Strip Wetting & Signal Visualization
      crownStrip.grp.visible = p.dualStripMode;
      crownWireMesh.visible = p.dualStripMode;

      const invWet = THREE.MathUtils.clamp(p.invertWettingPercent / 100, 0, 1);
      wetFilmMesh.visible = invWet > 0.02;
      wetFilmMesh.position.x = leakX;
      wetFilmMesh.scale.set(0.35 + invWet * 1.65, 1, 0.4 + invWet * 0.45);
      wetFilmMat.opacity = invWet > 0.02 ? 0.45 + invWet * 0.4 : 0;

      const crnWet = THREE.MathUtils.clamp(p.crownWettingPercent / 100, 0, 1);
      crownWetMesh.visible = p.dualStripMode && crnWet > 0.05;
      crownWetMat.opacity = crnWet * 0.65;

      // Strip electrode glow
      invertStrip.traceMat.emissive.setHex(p.isAlert ? 0xf43f5e : 0x0284c7);
      invertStrip.traceMat.emissiveIntensity = invWet > 0.1 ? 0.35 + invWet * 0.7 : 0;
      crownStrip.traceMat.emissive.setHex(0x0ea5e9);
      crownStrip.traceMat.emissiveIntensity = crnWet > 0.1 ? crnWet * 0.7 : 0;

      // Alert Shockwave Rings on Invert Strip + Signal Pulse along Wire + Piezo Sound Waves
      const showAlertFx = p.isAlert && p.showSensorPulses;
      alertRings.forEach((ring, idx) => {
        if (!showAlertFx) {
          alertRingMats[idx].opacity = 0;
          return;
        }
        const prog = (simAccumTime * 1.35 + idx * 0.33) % 1;
        ring.position.x = leakX;
        ring.scale.setScalar(0.8 + prog * 3.8);
        alertRingMats[idx].opacity = (1 - prog) * 0.85;
      });

      if (showAlertFx) {
        const sigProg = (simAccumTime * 1.9) % 1;
        invertWireCurve.getPoint(sigProg, invertOrb.position);
        pulseOrbMat.opacity = 0.95;
        d0LedMat.color.setHex(0xf43f5e);
        d0LedMat.emissive.setHex(0xf43f5e);
        d0LedMat.emissiveIntensity = 1.6;

        soundWaveRings.forEach((sRing, sIdx) => {
          const sProg = (simAccumTime * 1.7 + sIdx * 0.33) % 1;
          sRing.position.y = 0.24 + sProg * 0.45;
          sRing.scale.setScalar(0.8 + sProg * 2.2);
          soundWaveMats[sIdx].opacity = (1 - sProg) * 0.85;
        });
      } else {
        pulseOrbMat.opacity = 0;
        d0LedMat.color.setHex(0x10b981);
        d0LedMat.emissive.setHex(0x10b981);
        d0LedMat.emissiveIntensity = 0.35;
        soundWaveMats.forEach((m) => (m.opacity = 0));
      }

      // Simulated Rainfall Streaks
      const activeRainCount = Math.round((p.externalRain / 100) * rainCount);
      rainInst.visible = activeRainCount > 0;
      if (activeRainCount > 0) {
        for (let i = 0; i < rainCount; i++) {
          if (i >= activeRainCount) {
            _dummy.scale.setScalar(0);
            _dummy.updateMatrix();
            rainInst.setMatrixAt(i, _dummy.matrix);
            continue;
          }
          const rs = rainSeeds[i];
          const rProg = (rs.phase + simAccumTime * rs.speed) % 1;
          const ry = 2.9 - rProg * 2.85;
          const rx = rs.x - rProg * 0.45;
          _dummy.position.set(rx, ry, rs.z);
          _dummy.rotation.set(0, 0, -0.15);
          _dummy.scale.setScalar(1);
          _dummy.updateMatrix();
          rainInst.setMatrixAt(i, _dummy.matrix);
        }
        rainInst.instanceMatrix.needsUpdate = true;
      }

      // Update Live OLED Screen Canvas on the 3D Bench Electronics Station (every 8 frames)
      oledCounter++;
      if (oledCounter % 8 === 0) {
        const { oledCtx, oledTex } = textures;
        oledCtx.fillStyle = '#040b16';
        oledCtx.fillRect(0, 0, 512, 256);
        oledCtx.strokeStyle = p.isAlert ? '#f43f5e' : '#0ea5e9';
        oledCtx.lineWidth = 6;
        oledCtx.strokeRect(6, 6, 500, 244);

        oledCtx.fillStyle = p.isAlert ? '#fb7185' : '#38bdf8';
        oledCtx.font = 'bold 24px monospace';
        oledCtx.fillText('ESP8266 NODE_01 TELEMETRY', 24, 46);

        oledCtx.fillStyle = '#e2e8f0';
        oledCtx.font = 'bold 34px monospace';
        oledCtx.fillText(`Z_INV: ${p.invertResistanceKOhms.toFixed(1)} kΩ`, 24, 108);
        oledCtx.fillText(`ADC  : ${p.invertVoltage.toFixed(2)} V`, 24, 152);

        oledCtx.fillStyle = p.isAlert ? '#f43f5e' : '#10b981';
        oledCtx.fillRect(24, 178, 464, 52);
        oledCtx.fillStyle = '#ffffff';
        oledCtx.font = 'bold 26px monospace';
        oledCtx.fillText(
          p.isAlert ? 'ALERT: WETNESS DETECTED' : p.classificationType === 'RAIN' ? 'WEATHER RAIN SUPPRESSED' : 'STATUS: NOMINAL DRY',
          38,
          212
        );
        oledTex.needsUpdate = true;
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      cancelAnimationFrame(resizeRaf);
      clearTimeout(frameId);
      visibilityObserver.disconnect();
      ro.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onCtxLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onCtxRestored);

      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.allTextures.forEach((t) => t.dispose());
      envTex.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-[#0c1524] flex flex-col'
          : 'relative w-full h-[340px] sm:h-[430px] lg:h-[500px] rounded-2xl overflow-hidden border border-slate-200 bg-[#0c1524]'
      }
    >
      {/* Dedicated WebGL Mount */}
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label="Hyper-realistic 3D Hydraulic Lab Rig Simulation"
      />

      {contextLost && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-900 text-slate-100 p-6 text-center space-y-2">
          <Droplet className="w-8 h-8 text-sky-400" />
          <p className="text-sm font-bold">3D Graphics Context Unavailable</p>
        </div>
      )}

      {/* Minimal Top-Left Instrumentation Readout */}
      <div className="pointer-events-none absolute top-3 left-3 z-10 px-3 py-1.5 rounded-lg bg-slate-950/90 border border-slate-800 text-xs font-mono text-slate-200 flex items-center gap-2.5">
        <span className="font-bold text-sky-300">SEEPORA 3D LAB</span>
        <span aria-hidden="true" className="text-slate-600">·</span>
        <span className="tabular-nums">
          {props.pipeMaterial} Ø50mm · {props.pressure.toFixed(1)} bar
        </span>
      </div>

      {/* Top-Right Compact Utility Actions (Cutaway, Auto-Orbit, Fullscreen) */}
      <div className="pointer-events-auto absolute top-3 right-3 z-10 flex items-center gap-1.5">
        {props.onToggleCutaway && (
          <button
            type="button"
            onClick={props.onToggleCutaway}
            aria-label={props.cutawayMode ? 'Disable Pipe X-Ray cutaway view' : 'Enable Pipe X-Ray cutaway view'}
            aria-pressed={props.cutawayMode}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              props.cutawayMode
                ? 'bg-sky-700 border-sky-400 text-white'
                : 'bg-slate-950/90 border-slate-700 text-slate-200 hover:bg-slate-800'
            }`}
            title="Toggle X-Ray Cutaway Pipe View"
          >
            {props.cutawayMode ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{props.cutawayMode ? 'X-Ray On' : 'Solid Pipe'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setAutoOrbit((o) => !o)}
          aria-label={autoOrbit ? 'Disable automatic orbit rotation' : 'Enable automatic orbit rotation'}
          aria-pressed={autoOrbit}
          className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            autoOrbit
              ? 'bg-emerald-700 border-emerald-400 text-white'
              : 'bg-slate-950/90 border-slate-700 text-slate-200 hover:bg-slate-800'
          }`}
          title="Auto-orbit around the test rig for judge presentation"
        >
          <RotateCw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Orbit</span>
        </button>

        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? 'Exit 3D lab fullscreen' : 'Enter 3D lab fullscreen'}
          className="p-1.5 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          title={isFullscreen ? 'Exit Fullscreen' : 'Judge Presentation Fullscreen'}
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4 text-sky-300" /> : <Maximize2 className="w-4 h-4 text-sky-300" />}
        </button>
      </div>

      {/* Collapsible Single Bottom Camera Dock (Zero Viewport Occlusion) */}
      <div className="pointer-events-auto absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 p-1 rounded-xl bg-slate-950/92 border border-slate-800 max-w-[95%] overflow-x-auto">
        <Camera className="w-3.5 h-3.5 text-sky-400 ml-2 mr-1 shrink-0" />
        {(Object.keys(CAMERA_PRESETS) as LabCameraPreset[]).map((presetKey) => (
          <button
            key={presetKey}
            type="button"
            onClick={() => {
              setAutoOrbit(false);
              camControlRef.current.triggerPreset(presetKey);
            }}
            aria-pressed={activePreset === presetKey}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              activePreset === presetKey
                ? 'bg-sky-700 text-white'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            {CAMERA_PRESETS[presetKey].label}
          </button>
        ))}
      </div>
    </div>
  );
};
