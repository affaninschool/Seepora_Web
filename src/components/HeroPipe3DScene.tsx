import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Droplet, RotateCcw, ShieldCheck, Move3d } from 'lucide-react';

// Module-scoped reusable objects to guarantee zero GC allocations in render loop
const _tmpColorA = new THREE.Color();
const _tmpColorB = new THREE.Color();

function createCartoonGradientMap(): THREE.DataTexture {
  const shades = new Uint8Array([100, 170, 228, 255]);
  const tex = new THREE.DataTexture(shades, 4, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.28)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.11)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkyDomeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#bae6fd'); // Soft bright cartoon sky top
    grad.addColorStop(0.38, '#e0f2fe');
    grad.addColorStop(0.52, '#f1f5f9'); // Horizon studio mist
    grad.addColorStop(1.0, '#cbd5e1');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLabFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle tile checkerboard tint
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillRect(256, 256, 256, 256);

    // Fine engineering grid lines
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    // Major tile seam
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, 512, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = maxAniso;
  return tex;
}

function createWallChartTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 512, 256);

    // Header bar
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 42);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('SEEPORA LAB BENCH · IMPEDANCE MONITOR', 20, 27);

    // Subtle grid
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    for (let x = 24; x < 488; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 60);
      ctx.lineTo(x, 224);
      ctx.stroke();
    }
    for (let y = 60; y <= 224; y += 32) {
      ctx.beginPath();
      ctx.moveTo(24, y);
      ctx.lineTo(488, y);
      ctx.stroke();
    }

    // Cartoon blue decay curve
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(30, 82);
    ctx.lineTo(180, 84);
    ctx.bezierCurveTo(230, 86, 240, 196, 300, 198);
    ctx.lineTo(480, 200);
    ctx.stroke();

    // Threshold dashed line
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = '#e11d48';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(24, 152);
    ctx.lineTo(488, 152);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createRaindropSensorSleeveTexture(
  isWet: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  // High-resolution transparent flexible PCB film covered with fine interdigitated sensor lines
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 1024, 512);

    // Subtle translucent polyimide/film substrate so flowing pipe water remains clearly visible inside
    ctx.fillStyle = isWet ? 'rgba(14, 165, 233, 0.14)' : 'rgba(254, 243, 199, 0.16)';
    ctx.fillRect(0, 0, 1024, 512);

    // Note on CylinderGeometry UV:
    // U (0..1024) wraps around the circumference of the pipe!
    // V (0..512) runs along the FULL axial length of the pipe!
    const traceColorA = isWet ? '#0284c7' : '#d97706';
    const traceColorB = isWet ? '#f43f5e' : '#eab308';
    const railColor = isWet ? '#0369a1' : '#b45309';

    // Fine circumferential & longitudinal interdigitated raindrop-sensor lines across the ENTIRE pipe
    const numCols = 32; // around circumference
    const colW = 1024 / numCols;

    for (let c = 0; c < numCols; c++) {
      const xCenter = c * colW + colW * 0.5;
      const isBus = c % 4 === 0;

      if (isBus) {
        // Fine continuous longitudinal spine trace along the full pipe length
        ctx.strokeStyle = railColor;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(xCenter, 8);
        ctx.lineTo(xCenter, 504);
        ctx.stroke();
      } else {
        // Interlocking fine horizontal comb trace lines (classic FC-37 raindrop sensor pattern)
        const dir = c % 2 === 0 ? 1 : -1;
        ctx.strokeStyle = c % 2 === 0 ? traceColorA : traceColorB;
        ctx.lineWidth = 2.2;
        for (let y = 14; y <= 498; y += 16) {
          ctx.beginPath();
          ctx.moveTo(xCenter - colW * 0.42 * dir, y);
          ctx.lineTo(xCenter + colW * 0.42 * dir, y);
          ctx.stroke();
        }
      }
    }

    // Subtle fine ring dividers at regular axial intervals along the pipe
    ctx.strokeStyle = isWet ? 'rgba(2, 132, 199, 0.45)' : 'rgba(180, 83, 9, 0.35)';
    ctx.lineWidth = 1.6;
    for (let y = 24; y < 500; y += 96) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1024, y);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createTeardropGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = (t - 0.35) * 0.26;
    const r = Math.sin(t * Math.PI) * (1 - t * 0.52) * 0.1;
    pts.push(new THREE.Vector2(Math.max(0.001, r), y));
  }
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.computeVertexNormals();
  return geo;
}

function addInkOutline(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  outlineMaterial: THREE.Material,
  scaleFactor = 1.05
): THREE.Mesh {
  const outline = new THREE.Mesh(geometry, outlineMaterial);
  outline.scale.setScalar(scaleFactor);
  outline.castShadow = false;
  outline.receiveShadow = false;
  parent.add(outline);
  return outline;
}

export const HeroPipe3DScene: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [leakActive, setLeakActive] = useState<boolean>(true);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const leakActiveRef = useRef<boolean>(true);
  const resetCameraFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    leakActiveRef.current = leakActive;
  }, [leakActive]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Software-WebGL detection
    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(320, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xe6f2ff);
    scene.fog = new THREE.FogExp2(0xe6f2ff, 0.045);

    const defaultCamPos = new THREE.Vector3(3.15, 1.85, 4.5);
    const defaultTarget = new THREE.Vector3(0, -0.08, 0);

    const camera = new THREE.PerspectiveCamera(39, width / height, 0.1, 80);
    camera.position.copy(defaultCamPos);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance'
      });
    } catch {
      setContextLost(true);
      return;
    }

    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Studio reflection environment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Interactive OrbitControls — full drag & zoom above lab floor
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(defaultTarget);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.minDistance = 2.6;
    controls.maxDistance = 7.6;
    controls.minPolarAngle = 0.22;
    controls.maxPolarAngle = Math.PI * 0.485;

    let cameraResetting = false;
    const onControlStart = () => {
      cameraResetting = false;
    };
    controls.addEventListener('start', onControlStart);

    resetCameraFnRef.current = () => {
      cameraResetting = true;
    };

    // 3-Point Warm/Cool Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0xf0f9ff, 0x94a3b8, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.85);
    keyLight.position.set(4.5, 6.5, 4.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 20;
    keyLight.shadow.camera.left = -5;
    keyLight.shadow.camera.right = 5;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    rimLight.position.set(-4.5, 3.2, -4.2);
    scene.add(rimLight);

    // Disposable tracking
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      textures.push(t);
      return t;
    };

    const toonGradient = trackTex(createCartoonGradientMap());
    const shadowTex = trackTex(createContactShadowTexture());
    const skyTex = trackTex(createSkyDomeTexture());
    const floorTex = trackTex(createLabFloorTexture(maxAniso));
    const chartTex = trackTex(createWallChartTexture(maxAniso));
    const sensorDryTex = trackTex(createRaindropSensorSleeveTexture(false, maxAniso));
    const sensorWetTex = trackTex(createRaindropSensorSleeveTexture(true, maxAniso));

    const inkMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x1e293b,
        side: THREE.BackSide
      })
    );

    // Materials
    const benchMat = trackMat(
      new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonGradient })
    );
    const benchEdgeMat = trackMat(
      new THREE.MeshToonMaterial({ color: 0x94a3b8, gradientMap: toonGradient })
    );
    const wallMat = trackMat(
      new THREE.MeshToonMaterial({ color: 0xe2e8f0, gradientMap: toonGradient })
    );
    const wallTrimMat = trackMat(
      new THREE.MeshToonMaterial({ color: 0x64748b, gradientMap: toonGradient })
    );
    const cradleMat = trackMat(
      new THREE.MeshToonMaterial({ color: 0x475569, gradientMap: toonGradient })
    );
    const pipeOuterMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x93c5fd,
        roughness: 0.16,
        metalness: 0.04,
        transparent: true,
        opacity: 0.34,
        clearcoat: 1.0,
        clearcoatRoughness: 0.1,
        depthWrite: false
      })
    );
    const pipeCoreWaterMat = trackMat(
      new THREE.MeshToonMaterial({
        color: 0x0ea5e9,
        gradientMap: toonGradient,
        transparent: true,
        opacity: 0.85
      })
    );
    const sensorSleeveDryMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: sensorDryTex,
        transparent: true,
        opacity: 0.96,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      })
    );
    const sensorSleeveWetMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: sensorWetTex,
        transparent: true,
        opacity: 0.98,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      })
    );
    const flangeMat = trackMat(
      new THREE.MeshToonMaterial({ color: 0x2563eb, gradientMap: toonGradient })
    );
    const boltMat = trackMat(
      new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: toonGradient })
    );
    const valveRedMat = trackMat(
      new THREE.MeshToonMaterial({ color: 0xf43f5e, gradientMap: toonGradient })
    );
    const brassStemMat = trackMat(
      new THREE.MeshToonMaterial({ color: 0xf59e0b, gradientMap: toonGradient })
    );
    const nodeBoxMat = trackMat(
      new THREE.MeshToonMaterial({ color: 0x1e293b, gradientMap: toonGradient })
    );
    const nodeScreenMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0x0f172a })
    );
    const ledMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
    const wireMat = trackMat(
      new THREE.MeshToonMaterial({ color: 0xf97316, gradientMap: toonGradient })
    );
    const bubbleMat = trackMat(
      new THREE.MeshToonMaterial({ color: 0xe0f2fe, gradientMap: toonGradient })
    );
    const dropletMat = trackMat(
      new THREE.MeshToonMaterial({ color: 0x0284c7, gradientMap: toonGradient })
    );
    const puddleMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x0ea5e9,
        transparent: true,
        opacity: 0.72,
        depthWrite: false
      })
    );
    const splashRingMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );

    const groundY = -1.22;

    // ---------------------------------------------------------
    // 1. FULL 3D SIMULATION BACKGROUND (Sky Dome, Tiled Lab Floor, Back Utility Wall, Monitor & Riser Pipes)
    // ---------------------------------------------------------
    const skyDome = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(28, 32, 24)),
      trackMat(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false }))
    );
    scene.add(skyDome);

    // Wide tiled laboratory floor
    const floorMesh = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(22, 64)),
      trackMat(
        new THREE.MeshStandardMaterial({
          map: floorTex,
          roughness: 0.85,
          metalness: 0.05
        })
      )
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = groundY - 0.16;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Raised Cartoon Lab Workbench Island under the Pipe Rig
    const benchTop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.1, 0.16, 2.5)),
      benchMat
    );
    benchTop.position.set(0, groundY - 0.08, 0);
    benchTop.receiveShadow = true;
    addInkOutline(benchTop, benchTop.geometry, inkMat, 1.018);
    scene.add(benchTop);

    const benchTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.2, 0.06, 2.6)),
      benchEdgeMat
    );
    benchTrim.position.set(0, groundY - 0.14, 0);
    scene.add(benchTrim);

    // Soft contact shadow directly under pipe supports
    const contactPlane = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(4.6, 2.1)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          depthWrite: false,
          opacity: 0.45
        })
      )
    );
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = groundY + 0.005;
    scene.add(contactPlane);

    // Background Utility Studio Wall & Lab Props (behind the workbench at z = -3.1)
    const backdropGroup = new THREE.Group();
    backdropGroup.position.set(0, groundY - 0.16, -3.2);
    scene.add(backdropGroup);

    const backWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(10.5, 4.2, 0.24)),
      wallMat
    );
    backWall.position.set(0, 2.1, 0);
    backWall.receiveShadow = true;
    backdropGroup.add(backWall);

    // Baseboard trim
    const baseboard = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(10.5, 0.22, 0.28)),
      wallTrimMat
    );
    baseboard.position.set(0, 0.11, 0.02);
    backdropGroup.add(baseboard);

    // Wall-mounted Cartoon Impedance Diagnostic Screen on back wall
    const boardFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.2, 1.65, 0.12)),
      nodeBoxMat
    );
    boardFrame.position.set(0, 2.25, 0.14);
    addInkOutline(boardFrame, boardFrame.geometry, inkMat, 1.03);
    backdropGroup.add(boardFrame);

    const boardFace = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(2.96, 1.44)),
      trackMat(new THREE.MeshBasicMaterial({ map: chartTex }))
    );
    boardFace.position.set(0, 2.25, 0.205);
    backdropGroup.add(boardFace);

    // Cartoon Background Vertical Supply Risers on Left & Right of Wall
    const riserGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 4.1, 16));
    const riserBandGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 16));
    [-3.4, 3.4].forEach((rx) => {
      const riser = new THREE.Mesh(riserGeo, flangeMat);
      riser.position.set(rx, 2.05, 0.24);
      addInkOutline(riser, riserGeo, inkMat, 1.05);
      backdropGroup.add(riser);

      [0.8, 2.1, 3.3].forEach((ry) => {
        const band = new THREE.Mesh(riserBandGeo, wallTrimMat);
        band.position.set(rx, ry, 0.24);
        backdropGroup.add(band);
      });
    });

    // Cute background floating water-molecule spheres gently drifting in the lab background
    const bgMoteGeo = trackGeo(new THREE.SphereGeometry(0.08, 12, 12));
    const bgMotes: { mesh: THREE.Mesh; baseX: number; baseY: number; baseZ: number; phase: number }[] = [];
    const motePositions = [
      [-2.8, 1.6, -1.8],
      [-2.2, 2.1, -2.2],
      [2.6, 1.8, -1.9],
      [3.0, 1.2, -1.6],
      [-1.5, 2.3, -2.4],
      [1.7, 2.2, -2.3]
    ];
    motePositions.forEach(([mx, my, mz], idx) => {
      const mote = new THREE.Mesh(
        bgMoteGeo,
        trackMat(
          new THREE.MeshToonMaterial({
            color: idx % 2 === 0 ? 0x38bdf8 : 0x7dd3fc,
            gradientMap: toonGradient,
            transparent: true,
            opacity: 0.55
          })
        )
      );
      mote.position.set(mx, my, mz);
      scene.add(mote);
      bgMotes.push({ mesh: mote, baseX: mx, baseY: my, baseZ: mz, phase: idx * 1.1 });
    });

    // ---------------------------------------------------------
    // 2. MAIN COMPOSITE CARTOON PIPE RIG
    // ---------------------------------------------------------
    const pipeRigGroup = new THREE.Group();
    scene.add(pipeRigGroup);

    const pipeY = 0.05;
    const pipeLength = 3.4;

    // Two Lab Support Cradles grounded flush on workbench top (y = groundY)
    const supportGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.88, 0.42));
    const footGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.12, 0.62));
    [-1.12, 1.12].forEach((sx) => {
      const cradle = new THREE.Group();
      cradle.position.set(sx, groundY, 0);

      const foot = new THREE.Mesh(footGeo, cradleMat);
      foot.position.y = 0.06;
      foot.castShadow = true;
      foot.receiveShadow = true;
      addInkOutline(foot, footGeo, inkMat, 1.05);
      cradle.add(foot);

      const post = new THREE.Mesh(supportGeo, cradleMat);
      post.position.y = 0.54;
      post.castShadow = true;
      addInkOutline(post, supportGeo, inkMat, 1.05);
      cradle.add(post);

      pipeRigGroup.add(cradle);
    });

    // Inner Flowing Water Core Cylinder + Outer Translucent Pipe Shell
    const waterCoreGeo = trackGeo(
      new THREE.CylinderGeometry(0.38, 0.38, pipeLength, 32)
    );
    const waterCore = new THREE.Mesh(waterCoreGeo, pipeCoreWaterMat);
    waterCore.rotation.z = Math.PI / 2;
    waterCore.position.y = pipeY;
    pipeRigGroup.add(waterCore);

    const pipeShellGeo = trackGeo(
      new THREE.CylinderGeometry(0.49, 0.49, pipeLength, 32, 1, true)
    );
    const pipeShell = new THREE.Mesh(pipeShellGeo, pipeOuterMat);
    pipeShell.rotation.z = Math.PI / 2;
    pipeShell.position.y = pipeY;
    pipeShell.renderOrder = 3;
    pipeRigGroup.add(pipeShell);

    // FULL-PIPE STRIP-LINED RAINDROP SENSOR WRAP (Covers entire pipe length cleanly with fine comb lines, NO bold bar!)
    const sensorSleeveLength = pipeLength - 0.34; // spans cleanly between left and right flanges
    const sensorSleeveGeo = trackGeo(
      new THREE.CylinderGeometry(0.502, 0.502, sensorSleeveLength, 48, 1, true)
    );
    const fullPipeSensorSleeve = new THREE.Mesh(sensorSleeveGeo, sensorSleeveWetMat);
    fullPipeSensorSleeve.rotation.z = Math.PI / 2;
    fullPipeSensorSleeve.position.y = pipeY;
    fullPipeSensorSleeve.renderOrder = 5;
    pipeRigGroup.add(fullPipeSensorSleeve);

    // Thin end-cap rings at both ends of pipe
    const endRingGeo = trackGeo(new THREE.TorusGeometry(0.49, 0.028, 12, 32));
    [-pipeLength / 2, pipeLength / 2].forEach((ex) => {
      const capRing = new THREE.Mesh(endRingGeo, flangeMat);
      capRing.rotation.y = Math.PI / 2;
      capRing.position.set(ex, pipeY, 0);
      addInkOutline(capRing, endRingGeo, inkMat, 1.06);
      pipeRigGroup.add(capRing);
    });

    // Flanged Cartoon Couplings + Radial Hex Bolts
    const flangeCollarGeo = trackGeo(new THREE.CylinderGeometry(0.64, 0.64, 0.18, 28));
    const boltGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 6));
    const boltPositions: THREE.Matrix4[] = [];
    const _dummy = new THREE.Object3D();

    [-1.58, 1.58].forEach((fx) => {
      const flange = new THREE.Mesh(flangeCollarGeo, flangeMat);
      flange.rotation.z = Math.PI / 2;
      flange.position.set(fx, pipeY, 0);
      flange.castShadow = true;
      addInkOutline(flange, flangeCollarGeo, inkMat, 1.045);
      pipeRigGroup.add(flange);

      for (let b = 0; b < 8; b++) {
        const angle = (b / 8) * Math.PI * 2;
        _dummy.position.set(
          fx,
          pipeY + Math.cos(angle) * 0.56,
          Math.sin(angle) * 0.56
        );
        _dummy.rotation.set(0, 0, Math.PI / 2);
        _dummy.updateMatrix();
        boltPositions.push(_dummy.matrix.clone());
      }
    });

    const boltInstances = new THREE.InstancedMesh(boltGeo, boltMat, boltPositions.length);
    boltPositions.forEach((mat, i) => boltInstances.setMatrixAt(i, mat));
    boltInstances.instanceMatrix.needsUpdate = true;
    boltInstances.computeBoundingSphere();
    pipeRigGroup.add(boltInstances);

    // Cartoon Red Handwheel Valve on Left Riser
    const valveGroup = new THREE.Group();
    valveGroup.position.set(-0.92, pipeY + 0.45, 0);
    pipeRigGroup.add(valveGroup);

    const neckGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.2, 0.36, 18));
    const neck = new THREE.Mesh(neckGeo, flangeMat);
    neck.position.y = 0.14;
    addInkOutline(neck, neckGeo, inkMat, 1.06);
    valveGroup.add(neck);

    const stemGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.32, 12));
    const stem = new THREE.Mesh(stemGeo, brassStemMat);
    stem.position.y = 0.42;
    addInkOutline(stem, stemGeo, inkMat, 1.08);
    valveGroup.add(stem);

    const wheelGroup = new THREE.Group();
    wheelGroup.position.y = 0.56;
    valveGroup.add(wheelGroup);

    const wheelTorusGeo = trackGeo(new THREE.TorusGeometry(0.32, 0.055, 14, 28));
    const wheelRing = new THREE.Mesh(wheelTorusGeo, valveRedMat);
    wheelRing.rotation.x = Math.PI / 2;
    wheelRing.castShadow = true;
    addInkOutline(wheelRing, wheelTorusGeo, inkMat, 1.06);
    wheelGroup.add(wheelRing);

    const spokeGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.62, 10));
    [0, Math.PI / 2].forEach((rotY) => {
      const spoke = new THREE.Mesh(spokeGeo, valveRedMat);
      spoke.rotation.z = Math.PI / 2;
      spoke.rotation.y = rotY;
      wheelGroup.add(spoke);
    });

    const hubGeo = trackGeo(new THREE.SphereGeometry(0.085, 14, 14));
    const hub = new THREE.Mesh(hubGeo, brassStemMat);
    addInkOutline(hub, hubGeo, inkMat, 1.08);
    wheelGroup.add(hub);

    // Small Brass Solder Terminal Clip connecting the full-pipe lined sensor sleeve to ESP8266 wire
    const terminalClipGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.07, 0.14));
    const terminalClip = new THREE.Mesh(terminalClipGeo, brassStemMat);
    terminalClip.position.set(0.95, pipeY - 0.51, 0.05);
    addInkOutline(terminalClip, terminalClipGeo, inkMat, 1.07);
    pipeRigGroup.add(terminalClip);

    // Stylized Cartoon ESP8266 Telemetry Box + Antenna + Status LED + Cable
    const espGroup = new THREE.Group();
    espGroup.position.set(1.18, groundY + 0.22, 0.64);
    espGroup.rotation.y = -0.35;
    pipeRigGroup.add(espGroup);

    const boxGeo = trackGeo(new THREE.BoxGeometry(0.56, 0.36, 0.34));
    const espBox = new THREE.Mesh(boxGeo, nodeBoxMat);
    espBox.castShadow = true;
    addInkOutline(espBox, boxGeo, inkMat, 1.05);
    espGroup.add(espBox);

    const screenGeo = trackGeo(new THREE.BoxGeometry(0.34, 0.16, 0.03));
    const screenMesh = new THREE.Mesh(screenGeo, nodeScreenMat);
    screenMesh.position.set(-0.04, 0.02, 0.17);
    espGroup.add(screenMesh);

    const ledGeo = trackGeo(new THREE.SphereGeometry(0.048, 12, 12));
    const statusLed = new THREE.Mesh(ledGeo, ledMat);
    statusLed.position.set(0.19, 0.07, 0.175);
    espGroup.add(statusLed);

    const antennaGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.03, 0.34, 10));
    const antenna = new THREE.Mesh(antennaGeo, flangeMat);
    antenna.position.set(0.18, 0.32, -0.05);
    addInkOutline(antenna, antennaGeo, inkMat, 1.08);
    espGroup.add(antenna);

    const antTipGeo = trackGeo(new THREE.SphereGeometry(0.05, 12, 12));
    const antTip = new THREE.Mesh(antTipGeo, ledMat);
    antTip.position.set(0.18, 0.5, -0.05);
    espGroup.add(antTip);

    // Curved Jumper Cable from Terminal Clip to ESP8266 Box
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.95, pipeY - 0.52, 0.06),
      new THREE.Vector3(1.06, pipeY - 0.85, 0.28),
      new THREE.Vector3(0.98, groundY + 0.35, 0.48),
      new THREE.Vector3(1.08, groundY + 0.25, 0.56)
    ]);
    const cableGeo = trackGeo(new THREE.TubeGeometry(cableCurve, 24, 0.026, 10, false));
    const cableMesh = new THREE.Mesh(cableGeo, wireMat);
    addInkOutline(cableMesh, cableGeo, inkMat, 1.08);
    pipeRigGroup.add(cableMesh);

    // Animated Flowing Water Bubbles Inside Pipe Core
    const bubbleGeo = trackGeo(new THREE.SphereGeometry(0.058, 12, 12));
    const bubbles: { mesh: THREE.Mesh; offset: number; y: number; z: number; speed: number }[] = [];
    for (let i = 0; i < 18; i++) {
      const b = new THREE.Mesh(bubbleGeo, bubbleMat);
      const scale = 0.52 + (i % 4) * 0.22;
      b.scale.setScalar(scale);
      const laneAngle = (i * 2.1) % (Math.PI * 2);
      const laneR = 0.1 + (i % 3) * 0.08;
      pipeRigGroup.add(b);
      bubbles.push({
        mesh: b,
        offset: (i / 18) * pipeLength,
        y: pipeY + Math.cos(laneAngle) * laneR,
        z: Math.sin(laneAngle) * laneR,
        speed: 0.72 + (i % 3) * 0.22
      });
    }

    // Cartoon Leak Joint Fissure + Falling Teardrops + Puddle + Splash Rings
    const leakX = 0.18;
    const crackRingGeo = trackGeo(new THREE.TorusGeometry(0.506, 0.018, 10, 28, Math.PI * 0.45));
    const crackRing = new THREE.Mesh(crackRingGeo, valveRedMat);
    crackRing.rotation.y = Math.PI / 2;
    crackRing.rotation.x = Math.PI * 0.27;
    crackRing.position.set(leakX, pipeY, 0);
    pipeRigGroup.add(crackRing);

    const dropGeo = trackGeo(createTeardropGeometry());
    const droplets: { mesh: THREE.Mesh; phase: number; driftZ: number }[] = [];
    for (let i = 0; i < 5; i++) {
      const drop = new THREE.Mesh(dropGeo, dropletMat);
      addInkOutline(drop, dropGeo, inkMat, 1.07);
      pipeRigGroup.add(drop);
      droplets.push({
        mesh: drop,
        phase: i / 5,
        driftZ: (i % 2 === 0 ? 1 : -1) * 0.025
      });
    }

    const puddleGeo = trackGeo(new THREE.CircleGeometry(0.42, 32));
    const puddle = new THREE.Mesh(puddleGeo, puddleMat);
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(leakX, groundY + 0.018, 0.02);
    pipeRigGroup.add(puddle);

    const rippleRingGeo = trackGeo(new THREE.RingGeometry(0.16, 0.21, 32));
    const rippleA = new THREE.Mesh(rippleRingGeo, splashRingMat);
    rippleA.rotation.x = -Math.PI / 2;
    rippleA.position.set(leakX, groundY + 0.022, 0.02);
    pipeRigGroup.add(rippleA);

    const rippleB = new THREE.Mesh(rippleRingGeo, splashRingMat.clone());
    trackMat(rippleB.material as THREE.Material);
    rippleB.rotation.x = -Math.PI / 2;
    rippleB.position.set(leakX, groundY + 0.023, 0.02);
    pipeRigGroup.add(rippleB);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(280, container.clientWidth);
      const h = Math.max(300, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const clock = new THREE.Clock();
    let frameId = 0;
    let isDisposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (isDisposed) return;
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (isDisposed) return;

      const delta = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      const isLeaking = leakActiveRef.current;

      if (cameraResetting) {
        camera.position.lerp(defaultCamPos, 1 - Math.exp(-6 * delta));
        controls.target.lerp(defaultTarget, 1 - Math.exp(-6 * delta));
        if (camera.position.distanceTo(defaultCamPos) < 0.02) {
          camera.position.copy(defaultCamPos);
          controls.target.copy(defaultTarget);
          cameraResetting = false;
        }
      }

      controls.update();

      // Gentle playful cartoon animation
      pipeRigGroup.position.y = Math.sin(elapsed * 1.4) * 0.015;
      wheelGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.45;

      // Floating background motes
      for (let i = 0; i < bgMotes.length; i++) {
        const m = bgMotes[i];
        m.mesh.position.y = m.baseY + Math.sin(elapsed * 0.9 + m.phase) * 0.14;
      }

      // Stream water bubbles inside translucent pipe
      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        const xTravel = ((elapsed * b.speed + b.offset) % pipeLength) - pipeLength / 2;
        b.mesh.position.set(
          xTravel,
          b.y + Math.sin(elapsed * 3.2 + i) * 0.02,
          b.z
        );
      }

      crackRing.visible = isLeaking;
      puddle.visible = isLeaking;
      rippleA.visible = isLeaking;
      rippleB.visible = isLeaking;

      if (isLeaking) {
        for (let i = 0; i < droplets.length; i++) {
          const d = droplets[i];
          const t = (elapsed * 0.95 + d.phase) % 1;
          d.mesh.visible = true;
          d.mesh.position.set(
            leakX + d.driftZ * t,
            pipeY - 0.51 - t * (pipeY - 0.51 - (groundY + 0.05)),
            0.03 * t
          );
          const stretchY = 0.85 + t * 0.45;
          const squashXZ = 1.0 - t * 0.15;
          d.mesh.scale.set(squashXZ, stretchY, squashXZ);
        }

        const rPhaseA = (elapsed * 0.9) % 1;
        const rPhaseB = (elapsed * 0.9 + 0.5) % 1;
        rippleA.scale.setScalar(0.6 + rPhaseA * 2.4);
        (rippleA.material as THREE.MeshBasicMaterial).opacity = (1 - rPhaseA) * 0.85;
        rippleB.scale.setScalar(0.6 + rPhaseB * 2.4);
        (rippleB.material as THREE.MeshBasicMaterial).opacity = (1 - rPhaseB) * 0.85;
        puddle.scale.setScalar(0.95 + Math.sin(elapsed * 4) * 0.05);

        // Full-pipe lined sensor sleeve switches to conductive wet state
        fullPipeSensorSleeve.material = sensorSleeveWetMat;
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 7.5);
        _tmpColorA.setHex(0xf43f5e);
        _tmpColorB.setHex(0xfbbf24);
        ledMat.color.copy(_tmpColorA).lerp(_tmpColorB, pulse * 0.45);
      } else {
        for (let i = 0; i < droplets.length; i++) {
          droplets[i].mesh.visible = false;
        }
        fullPipeSensorSleeve.material = sensorSleeveDryMat;
        ledMat.color.setHex(0x10b981);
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
      isDisposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envTex.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-[360px] sm:h-[430px] lg:h-full lg:min-h-[450px] rounded-2xl overflow-hidden border border-slate-200 bg-[#e6f2ff]">
      {/* Dedicated WebGL Mount Container */}
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D cartoon SEEPORA pipeline simulation — drag to rotate and scroll to zoom"
      />

      {/* WebGL Context Fallback */}
      {contextLost && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-50 p-6 text-center space-y-2">
          <Droplet className="w-8 h-8 text-blue-600" />
          <p className="text-sm font-semibold text-slate-900">
            3D Pipeline Preview Unavailable
          </p>
          <p className="text-xs text-slate-600 max-w-xs">
            Graphics context was suspended. Try refreshing or opening the Virtual Lab test bench.
          </p>
        </div>
      )}

      {/* Top Overlay Header */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
        <div className="px-3 py-1.5 rounded-lg bg-white/95 border border-slate-200 text-xs font-mono text-slate-800 shadow-xs">
          <span className="font-bold text-blue-700">3D Lab Simulation</span>
          <span className="mx-1.5 text-slate-300">·</span>
          <span className={leakActive ? 'text-rose-600 font-semibold' : 'text-emerald-700 font-semibold'}>
            {leakActive ? 'Leak Active' : 'Sealed Flow'}
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/95 border border-slate-200 text-[11px] font-mono text-slate-600 shadow-xs">
          <Move3d className="w-3.5 h-3.5 text-blue-600" />
          <span>Drag to rotate · Scroll to zoom</span>
        </div>
      </div>

      {/* Bottom Interactive Control Bar */}
      <div className="absolute bottom-3.5 left-3.5 right-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLeakActive((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-bold border transition-colors cursor-pointer whitespace-nowrap shadow-xs ${
              leakActive
                ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-600'
                : 'bg-white hover:bg-rose-50 text-slate-800 border-slate-300'
            }`}
          >
            {leakActive ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Seal Leak</span>
              </>
            ) : (
              <>
                <Droplet className="w-3.5 h-3.5 text-rose-600" />
                <span>Simulate Leak</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => resetCameraFnRef.current?.()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
            title="Reset 3D camera angle"
          >
            <RotateCcw className="w-3.5 h-3.5 text-blue-600" />
            <span>Reset Angle</span>
          </button>
        </div>

        <div className="px-2.5 py-1 rounded-lg bg-white/95 border border-slate-200 text-[11px] font-mono text-slate-600">
          Full-Pipe Lined Sensor + ESP8266
        </div>
      </div>
    </div>
  );
};
