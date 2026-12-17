import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Play,
  Pause,
  Droplet,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Sparkles,
  Camera,
  Zap,
  Waves
} from 'lucide-react';

type WaterConductivity = 'tap' | 'borewell' | 'ro';
type BenchCameraPreset = 'macro' | 'bench' | 'side';
type LeakMode = 'auto' | 'manual' | 'continuous';

interface ConductivityProfile {
  id: WaterConductivity;
  label: string;
  microSiemens: number;
  wetResistanceKOhm: number;
  wetVoltage: number;
  wetAdc: number;
  latencySec: number;
  waterColorHex: number;
}

const CONDUCTIVITY_PROFILES: Record<WaterConductivity, ConductivityProfile> = {
  tap: {
    id: 'tap',
    label: 'Tap Water (320 µS/cm)',
    microSiemens: 320,
    wetResistanceKOhm: 8.4,
    wetVoltage: 0.46,
    wetAdc: 142,
    latencySec: 1.2,
    waterColorHex: 0x38bdf8
  },
  borewell: {
    id: 'borewell',
    label: 'Borewell (680 µS/cm)',
    microSiemens: 680,
    wetResistanceKOhm: 3.8,
    wetVoltage: 0.24,
    wetAdc: 74,
    latencySec: 0.6,
    waterColorHex: 0x0ea5e9
  },
  ro: {
    id: 'ro',
    label: 'RO Filtered (18 µS/cm)',
    microSiemens: 18,
    wetResistanceKOhm: 41.5,
    wetVoltage: 1.48,
    wetAdc: 459,
    latencySec: 2.3,
    waterColorHex: 0x7dd3fc
  }
};

const CAMERA_PRESETS: Record<
  BenchCameraPreset,
  { pos: [number, number, number]; target: [number, number, number]; label: string }
> = {
  macro: { pos: [0.35, 2.05, 3.35], target: [0.0, 0.85, 0.0], label: 'Macro Strip' },
  bench: { pos: [2.95, 3.1, 4.6], target: [0.95, 0.72, 0.18], label: 'Full Bench' },
  side: { pos: [-3.15, 1.55, 2.15], target: [0.0, 0.85, 0.0], label: 'Side Cutaway' }
};

// Pre-allocated scratch math helpers (zero per-frame GC)
const _camGoalPos = new THREE.Vector3(...CAMERA_PRESETS.macro.pos);
const _camGoalTarget = new THREE.Vector3(...CAMERA_PRESETS.macro.target);
const _dummy = new THREE.Object3D();

interface LiveBenchState {
  isPlaying: boolean;
  leakMode: LeakMode;
  playbackRate: number;
  conductivity: WaterConductivity;
  soundEnabled: boolean;
  cameraTransitionActive: boolean;
  // Simulation physics state
  droplets: { active: boolean; y: number; vy: number; scale: number }[];
  meniscusGrowth: number; // 0..1 at pinhole before pinch-off
  wetness: number; // 0..1 saturation on FC-37 strip
  dropletCount: number;
  autoCycleTime: number;
  alarmActive: boolean;
  conductionPulse: number;
}

function createTeardropGeo(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = (t - 0.35) * 0.22;
    const r = Math.sin(t * Math.PI) * (1 - t * 0.52) * 0.095;
    pts.push(new THREE.Vector2(Math.max(0.001, r), y));
  }
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.computeVertexNormals();
  return geo;
}

function createLabTextures(maxAniso: number) {
  const allTextures: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(t: T): T => {
    allTextures.push(t);
    return t;
  };

  // 1. Dark Slate Lab Cutting Mat Grid
  const matCanvas = document.createElement('canvas');
  matCanvas.width = 512;
  matCanvas.height = 512;
  const mCtx = matCanvas.getContext('2d');
  if (mCtx) {
    mCtx.fillStyle = '#0f172a';
    mCtx.fillRect(0, 0, 512, 512);
    mCtx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    mCtx.lineWidth = 1;
    for (let i = 0; i <= 512; i += 32) {
      mCtx.beginPath();
      mCtx.moveTo(i, 0);
      mCtx.lineTo(i, 512);
      mCtx.stroke();
      mCtx.beginPath();
      mCtx.moveTo(0, i);
      mCtx.lineTo(512, i);
      mCtx.stroke();
    }
    mCtx.strokeStyle = 'rgba(56, 189, 248, 0.26)';
    mCtx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 128) {
      mCtx.beginPath();
      mCtx.moveTo(i, 0);
      mCtx.lineTo(i, 512);
      mCtx.stroke();
      mCtx.beginPath();
      mCtx.moveTo(0, i);
      mCtx.lineTo(512, i);
      mCtx.stroke();
    }
  }
  const benchMatTex = track(new THREE.CanvasTexture(matCanvas));
  benchMatTex.colorSpace = THREE.SRGBColorSpace;
  benchMatTex.wrapS = THREE.RepeatWrapping;
  benchMatTex.wrapT = THREE.RepeatWrapping;
  benchMatTex.repeat.set(4, 3);
  benchMatTex.anisotropy = maxAniso;

  // 2. Authentic FC-37 Interdigitated Nickel-Gold Trace PCB Texture
  const pcbCanvas = document.createElement('canvas');
  pcbCanvas.width = 512;
  pcbCanvas.height = 360;
  const pCtx = pcbCanvas.getContext('2d');
  if (pCtx) {
    // Deep blue FR-4 solder mask
    pCtx.fillStyle = '#0f2d5c';
    pCtx.fillRect(0, 0, 512, 360);
    pCtx.strokeStyle = '#60a5fa';
    pCtx.lineWidth = 5;
    pCtx.strokeRect(4, 4, 504, 352);

    // Top & bottom nickel-gold collector rails
    pCtx.fillStyle = '#eab308';
    pCtx.fillRect(22, 22, 430, 18);
    pCtx.fillRect(22, 320, 430, 18);

    // Interdigitated alternating comb fingers (1.2mm pitch look)
    const count = 20;
    const step = 410 / count;
    for (let i = 0; i < count; i++) {
      const x = 32 + i * step;
      pCtx.fillStyle = i % 2 === 0 ? '#facc15' : '#cbd5e1';
      pCtx.fillRect(x, i % 2 === 0 ? 40 : 68, 9, 252);
    }

    // Silkscreen label on right side
    pCtx.fillStyle = '#e2e8f0';
    pCtx.font = 'bold 16px monospace';
    pCtx.fillText('FC-37', 452, 165);
    pCtx.font = 'bold 12px monospace';
    pCtx.fillText('1.2mm', 452, 188);
  }
  const fc37Tex = track(new THREE.CanvasTexture(pcbCanvas));
  fc37Tex.colorSpace = THREE.SRGBColorSpace;
  fc37Tex.anisotropy = maxAniso;

  // 3. Breadboard Tie-Point Matrix Texture
  const bbCanvas = document.createElement('canvas');
  bbCanvas.width = 512;
  bbCanvas.height = 256;
  const bCtx = bbCanvas.getContext('2d');
  if (bCtx) {
    bCtx.fillStyle = '#f1f5f9';
    bCtx.fillRect(0, 0, 512, 256);
    bCtx.fillStyle = '#ef4444';
    bCtx.fillRect(14, 18, 484, 3);
    bCtx.fillStyle = '#2563eb';
    bCtx.fillRect(14, 42, 484, 3);
    bCtx.fillStyle = '#ef4444';
    bCtx.fillRect(14, 212, 484, 3);
    bCtx.fillStyle = '#2563eb';
    bCtx.fillRect(14, 236, 484, 3);

    // Center divider channel
    bCtx.fillStyle = '#cbd5e1';
    bCtx.fillRect(0, 122, 512, 12);

    // Pin socket holes
    bCtx.fillStyle = '#1e293b';
    for (let col = 24; col < 490; col += 16) {
      for (let row = 62; row <= 108; row += 14) {
        bCtx.fillRect(col, row, 6, 6);
      }
      for (let row = 144; row <= 190; row += 14) {
        bCtx.fillRect(col, row, 6, 6);
      }
    }
  }
  const breadboardTex = track(new THREE.CanvasTexture(bbCanvas));
  breadboardTex.colorSpace = THREE.SRGBColorSpace;
  breadboardTex.anisotropy = maxAniso;

  // 4. Radial Shadow
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 256;
  shCanvas.height = 256;
  const sCtx = shCanvas.getContext('2d');
  if (sCtx) {
    const g = sCtx.createRadialGradient(128, 128, 12, 128, 128, 124);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    sCtx.fillStyle = g;
    sCtx.fillRect(0, 0, 256, 256);
  }
  const shadowTex = track(new THREE.CanvasTexture(shCanvas));
  shadowTex.colorSpace = THREE.SRGBColorSpace;

  return { benchMatTex, fc37Tex, breadboardTex, shadowTex, allTextures };
}

export const LabBenchSensorSim: React.FC = () => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const scopeCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [leakMode, setLeakMode] = useState<LeakMode>('auto');
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [conductivity, setConductivity] = useState<WaterConductivity>('tap');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [activePreset, setActivePreset] = useState<BenchCameraPreset>('macro');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [contextLost, setContextLost] = useState<boolean>(false);

  // Live React Telemetry States (throttled cleanly at ~15Hz from WebGL physics)
  const [telemetry, setTelemetry] = useState({
    adc: 1023,
    voltage: 3.3,
    resistance: 485,
    wetPct: 0,
    droplets: 0,
    alarm: false,
    eventLabel: 'DRY BASELINE MONITORING'
  });

  const voltageHistoryRef = useRef<number[]>(new Array(90).fill(3.3));
  const audioCtxRef = useRef<AudioContext | null>(null);
  const lastBeepRef = useRef<number>(0);

  const liveRef = useRef<LiveBenchState>({
    isPlaying: true,
    leakMode: 'auto',
    playbackRate: 1,
    conductivity: 'tap',
    soundEnabled: false,
    cameraTransitionActive: true,
    droplets: Array.from({ length: 5 }, () => ({ active: false, y: 1.15, vy: 0, scale: 1 })),
    meniscusGrowth: 0,
    wetness: 0,
    dropletCount: 0,
    autoCycleTime: 0,
    alarmActive: false,
    conductionPulse: 0
  });

  useEffect(() => {
    liveRef.current.isPlaying = isPlaying;
    liveRef.current.leakMode = leakMode;
    liveRef.current.playbackRate = playbackRate;
    liveRef.current.conductivity = conductivity;
    liveRef.current.soundEnabled = soundEnabled;
  }, [isPlaying, leakMode, playbackRate, conductivity, soundEnabled]);

  const spawnDroplet = () => {
    const slot = liveRef.current.droplets.find((d) => !d.active);
    if (slot) {
      slot.active = true;
      slot.y = 1.14;
      slot.vy = -0.35;
      slot.scale = 1;
      liveRef.current.dropletCount += 1;
    }
  };

  const handleDropWater = () => {
    setLeakMode('manual');
    liveRef.current.leakMode = 'manual';
    setIsPlaying(true);
    liveRef.current.isPlaying = true;
    spawnDroplet();
  };

  const handleToggleContinuous = () => {
    const next: LeakMode = leakMode === 'continuous' ? 'auto' : 'continuous';
    setLeakMode(next);
    liveRef.current.leakMode = next;
    setIsPlaying(true);
    liveRef.current.isPlaying = true;
  };

  const handleWipeDry = () => {
    liveRef.current.wetness = 0;
    liveRef.current.meniscusGrowth = 0;
    liveRef.current.alarmActive = false;
    liveRef.current.autoCycleTime = 0;
    liveRef.current.dropletCount = 0;
    liveRef.current.droplets.forEach((d) => (d.active = false));
    setTelemetry({
      adc: 1023,
      voltage: 3.3,
      resistance: 485,
      wetPct: 0,
      droplets: 0,
      alarm: false,
      eventLabel: 'STRIP WIPED DRY · BASELINE RESTORED'
    });
  };

  const handleSelectPreset = (preset: BenchCameraPreset) => {
    setActivePreset(preset);
    const p = CAMERA_PRESETS[preset];
    _camGoalPos.set(...p.pos);
    _camGoalTarget.set(...p.target);
    liveRef.current.cameraTransitionActive = true;
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    if (next && !audioCtxRef.current && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        audioCtxRef.current = new AudioCtx();
      }
    }
    if (next && audioCtxRef.current?.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    setSoundEnabled(next);
  };

  const toggleFullscreen = () => {
    const next = !isFullscreen;
    setIsFullscreen(next);
    if (next) {
      rootRef.current?.requestFullscreen?.()?.catch?.(() => {});
    } else if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen((prev) => (prev ? false : prev));
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Main Three.js Macro Bench Scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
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
    const height = Math.max(300, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x09111f);
    scene.fog = null;

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
    camera.position.set(...CAMERA_PRESETS.macro.pos);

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

    const isCompactViewport = window.innerWidth < 1024;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isCompactViewport ? 1.5 : 2)
    );
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.55;
    pmrem.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.macro.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.6;
    controls.maxDistance = 8.5;
    controls.maxPolarAngle = Math.PI * 0.48;

    const onControlStart = () => {
      liveRef.current.cameraTransitionActive = false;
    };
    controls.addEventListener('start', onControlStart);

    // Lab Overhead Studio Lighting
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.65);
    scene.add(hemi);

    const benchSpot = new THREE.DirectionalLight(0xfff7ed, 1.9);
    benchSpot.position.set(2.8, 5.4, 3.2);
    benchSpot.castShadow = !isSoftwareGl;
    benchSpot.shadow.mapSize.set(1024, 1024);
    benchSpot.shadow.camera.near = 1;
    benchSpot.shadow.camera.far = 16;
    benchSpot.shadow.camera.left = -4;
    benchSpot.shadow.camera.right = 4;
    benchSpot.shadow.camera.top = 4;
    benchSpot.shadow.camera.bottom = -4;
    benchSpot.shadow.bias = -0.0005;
    scene.add(benchSpot);

    const cyanRim = new THREE.DirectionalLight(0x38bdf8, 0.85);
    cyanRim.position.set(-3.5, 2.5, -2.5);
    scene.add(cyanRim);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createLabTextures(maxAniso);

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

    // 1. Lab Cutting Mat Benchtop
    const benchMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.benchMatTex,
        roughness: 0.78,
        metalness: 0.08
      })
    );
    const benchFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(18, 12)), benchMat);
    benchFloor.rotation.x = -Math.PI / 2;
    benchFloor.receiveShadow = true;
    scene.add(benchFloor);

    // 2. Aluminum Pipe Clamps & Mounting Pedestals (Left & Right)
    const aluMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.82 })
    );
    const darkStandMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.52, metalness: 0.45 })
    );
    const brassMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.25, metalness: 0.85 })
    );

    [-1.75, 1.75].forEach((sx) => {
      const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.08, 0.65)), darkStandMat);
      base.position.set(sx, 0.04, 0);
      base.castShadow = !isSoftwareGl;
      base.receiveShadow = true;
      scene.add(base);

      const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.075, 1.48, 14)), aluMat);
      post.position.set(sx, 0.78, 0);
      post.castShadow = !isSoftwareGl;
      scene.add(post);

      const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.36, 0.045, 12, 24)), darkStandMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(sx, 1.48, 0);
      scene.add(ring);

      // End brass fittings
      const collar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.37, 0.37, 0.18, 20)), brassMat);
      collar.rotation.z = Math.PI / 2;
      collar.position.set(sx * 1.15, 1.48, 0);
      scene.add(collar);
    });

    // 3. 1-Inch Clear Acrylic Pipe & Inner Pressurized Water Stream
    const acrylicMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        roughness: 0.08,
        metalness: 0.05,
        clearcoat: isSoftwareGl ? 0 : 1.0,
        clearcoatRoughness: 0.06,
        transparent: true,
        opacity: 0.34,
        depthWrite: false
      })
    );
    const pipeTube = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.33, 0.33, 4.3, 28, 1, true)),
      acrylicMat
    );
    pipeTube.rotation.z = Math.PI / 2;
    pipeTube.position.set(0, 1.48, 0);
    pipeTube.renderOrder = 3;
    scene.add(pipeTube);

    const pipeWaterMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x0ea5e9,
        emissive: 0x0369a1,
        emissiveIntensity: 0.28,
        roughness: 0.14,
        metalness: 0.04,
        transparent: true,
        opacity: 0.68
      })
    );
    const pipeWaterCore = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.285, 0.285, 4.2, 24)),
      pipeWaterMat
    );
    pipeWaterCore.rotation.z = Math.PI / 2;
    pipeWaterCore.position.set(0, 1.48, 0);
    scene.add(pipeWaterCore);

    // 36 Pressurized Water Micro-Bubbles flowing inside the pipe
    const bubbleGeo = trackGeo(new THREE.SphereGeometry(0.022, 8, 8));
    const bubbleMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.85 })
    );
    const bubbleCount = 36;
    const bubbleInst = new THREE.InstancedMesh(bubbleGeo, bubbleMat, bubbleCount);
    bubbleInst.frustumCulled = false;
    const bubbleSeeds = Array.from({ length: bubbleCount }, (_, i) => ({
      phase: i / bubbleCount,
      r: 0.06 + ((i * 37) % 100) / 100 * 0.18,
      ang: (i * 2.39996) % (Math.PI * 2),
      scale: 0.7 + ((i * 19) % 100) / 100 * 0.8
    }));
    scene.add(bubbleInst);

    // 150µm Pinhole Orifice Ring on bottom invert of pipe (x=0, y=1.15, z=0)
    const pinholeRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.048, 0.012, 10, 20)),
      brassMat
    );
    pinholeRing.rotation.x = Math.PI / 2;
    pinholeRing.position.set(0, 1.15, 0);
    scene.add(pinholeRing);

    // Meniscus Droplet swelling at Pinhole
    const meniscusMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        roughness: 0.08,
        metalness: 0.05,
        transparent: true,
        opacity: 0.92
      })
    );
    const meniscusMesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 16, 12)), meniscusMat);
    meniscusMesh.position.set(0, 1.14, 0);
    scene.add(meniscusMesh);

    // Falling Teardrop Pool (5 reusable droplets)
    const teardropGeo = trackGeo(createTeardropGeo());
    const dropletMeshes = liveRef.current.droplets.map(() => {
      const m = new THREE.Mesh(teardropGeo, meniscusMat);
      m.visible = false;
      m.castShadow = !isSoftwareGl;
      scene.add(m);
      return m;
    });

    // 4. Mounted FC-37 Interdigitated Rainwater Sensor Strip beneath the Pinhole (y=0.38)
    const fc37BaseMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.fc37Tex,
        roughness: 0.42,
        metalness: 0.25
      })
    );
    const fc37Group = new THREE.Group();
    fc37Group.position.set(0, 0.36, 0);

    const fc37Board = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 0.055, 0.96)), fc37BaseMat);
    fc37Board.castShadow = !isSoftwareGl;
    fc37Board.receiveShadow = true;
    fc37Group.add(fc37Board);

    // Standoff Nylon Pillars under FC-37
    [
      [-0.62, -0.4],
      [0.62, -0.4],
      [-0.62, 0.4],
      [0.62, 0.4]
    ].forEach(([sx, sz]) => {
      const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 8)), darkStandMat);
      leg.position.set(sx, -0.19, sz);
      fc37Group.add(leg);
    });

    // Raised 3D Metallic Trace Fingers across FC-37 surface for specular glints
    const traceFingerGeo = trackGeo(new THREE.BoxGeometry(0.022, 0.012, 0.62));
    const traceMats: THREE.MeshStandardMaterial[] = [];
    for (let i = 0; i < 14; i++) {
      const tMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? 0xfacc15 : 0xe2e8f0,
          emissive: 0x000000,
          emissiveIntensity: 0,
          roughness: 0.22,
          metalness: 0.85
        })
      );
      traceMats.push(tMat);
      const finger = new THREE.Mesh(traceFingerGeo, tMat);
      finger.position.set(-0.48 + i * 0.072, 0.032, 0);
      fc37Group.add(finger);
    }

    // Spreading Water Puddle Film + Conduction Arc on FC-37 Top Surface (y = 0.395)
    const puddleMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.35,
        roughness: 0.08,
        metalness: 0.05,
        transparent: true,
        opacity: 0.0
      })
    );
    const puddleMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.46, 0.024, 24)), puddleMat);
    puddleMesh.position.set(0, 0.038, 0);
    puddleMesh.scale.set(0.01, 1, 0.01);
    fc37Group.add(puddleMesh);

    const sparkRingMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide
      })
    );
    const sparkRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.18, 0.23, 28)), sparkRingMat);
    sparkRing.rotation.x = -Math.PI / 2;
    sparkRing.position.set(0, 0.055, 0);
    fc37Group.add(sparkRing);

    scene.add(fc37Group);

    // 5. Physical Breadboard, LM393 Comparator, ESP8266 NodeMCU & 5V Piezo Buzzer
    const electronicsGroup = new THREE.Group();
    electronicsGroup.position.set(1.85, 0.0, 0.65);

    const bbMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.breadboardTex, roughness: 0.55, metalness: 0.05 })
    );
    const breadboard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.11, 0.96)), bbMat);
    breadboard.position.set(0, 0.055, 0);
    breadboard.castShadow = !isSoftwareGl;
    breadboard.receiveShadow = true;
    electronicsGroup.add(breadboard);

    // LM393 Comparator Module
    const lmBoard = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.55, 0.04, 0.34)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 }))
    );
    lmBoard.position.set(-0.5, 0.13, -0.2);
    electronicsGroup.add(lmBoard);

    const trimPot = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14, 0.12, 0.14)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 }))
    );
    trimPot.position.set(-0.58, 0.19, -0.2);
    electronicsGroup.add(trimPot);

    const d0LedMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 0.05,
        roughness: 0.25
      })
    );
    const d0Led = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.036, 10, 10)), d0LedMat);
    d0Led.position.set(-0.32, 0.17, -0.14);
    electronicsGroup.add(d0Led);

    // ESP8266 NodeMCU Module
    const espPcb = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.75, 0.045, 0.46)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.48 }))
    );
    espPcb.position.set(0.28, 0.14, -0.12);
    electronicsGroup.add(espPcb);

    const espShield = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.055, 0.3)),
      aluMat
    );
    espShield.position.set(0.38, 0.185, -0.12);
    electronicsGroup.add(espShield);

    const txLedMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.1,
        roughness: 0.2
      })
    );
    const txLed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.025, 0.03)), txLedMat);
    txLed.position.set(0.06, 0.175, -0.12);
    electronicsGroup.add(txLed);

    // 5V Active Piezo Buzzer + Animated Sound Wave Rings
    const buzzerBody = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.18, 20)),
      darkStandMat
    );
    buzzerBody.position.set(0.55, 0.2, 0.28);
    electronicsGroup.add(buzzerBody);

    const acousticRingMats: THREE.MeshBasicMaterial[] = [];
    const acousticRings: THREE.Mesh[] = [];
    for (let r = 0; r < 3; r++) {
      const rMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xf43f5e,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide
        })
      );
      acousticRingMats.push(rMat);
      const rMesh = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.16, 0.2, 24)), rMat);
      rMesh.rotation.x = -Math.PI / 2;
      rMesh.position.set(0.55, 0.32, 0.28);
      electronicsGroup.add(rMesh);
      acousticRings.push(rMesh);
    }

    scene.add(electronicsGroup);

    // Curved Jumper Wires connecting FC-37 Header Pins -> LM393 -> ESP8266
    const wireCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.7, 0.38, 0.08),
      new THREE.Vector3(0.95, 0.48, 0.28),
      new THREE.Vector3(1.18, 0.32, 0.42),
      new THREE.Vector3(1.35, 0.16, 0.45)
    ]);
    const wireGeo = trackGeo(new THREE.TubeGeometry(wireCurve, 24, 0.018, 8, false));
    const wireMesh = new THREE.Mesh(
      wireGeo,
      trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 }))
    );
    scene.add(wireMesh);

    const wireCurve2 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.7, 0.38, -0.08),
      new THREE.Vector3(0.92, 0.44, 0.12),
      new THREE.Vector3(1.15, 0.28, 0.26),
      new THREE.Vector3(1.35, 0.16, 0.32)
    ]);
    const wireMesh2 = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(wireCurve2, 24, 0.018, 8, false)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.45 }))
    );
    scene.add(wireMesh2);

    // Traveling Signal Pulse Orb along Jumper Wire
    const pulseOrbMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0 })
    );
    const pulseOrb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.038, 10, 10)), pulseOrbMat);
    scene.add(pulseOrb);

    // Click directly on pipe or strip to drop water!
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownXY = { x: 0, y: 0 };
    const onPointerDown = (e: PointerEvent) => {
      pointerDownXY = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownXY.x, e.clientY - pointerDownXY.y);
      if (moved > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects([pipeTube, pipeWaterCore, fc37Board], false);
      if (hits.length > 0) {
        spawnDroplet();
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Safe rAF-deferred ResizeObserver
    let lastW = width;
    let lastH = height;
    let resizeRaf = 0;
    let disposed = false;

    const handleResize = () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        if (!container || disposed) return;
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (w <= 0 || h <= 0 || (w === lastW && h === lastH)) return;
        lastW = w;
        lastH = h;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      });
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    const onCtxLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onCtxRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onCtxLost);
    renderer.domElement.addEventListener('webglcontextrestored', onCtxRestored);

    const clock = new THREE.Clock();
    let frameId = 0;
    let uiCounter = 0;
    let isVisible = true;

    const visibilityObserver = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    visibilityObserver.observe(container);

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
      const live = liveRef.current;
      const dt = live.isPlaying ? rawDelta * live.playbackRate : 0;
      const elapsed = clock.elapsedTime;
      const profile = CONDUCTIVITY_PROFILES[live.conductivity];

      // Camera preset glide
      if (live.cameraTransitionActive) {
        camera.position.lerp(_camGoalPos, 1 - Math.exp(-5.5 * rawDelta));
        controls.target.lerp(_camGoalTarget, 1 - Math.exp(-5.5 * rawDelta));
        if (camera.position.distanceTo(_camGoalPos) < 0.025) {
          live.cameraTransitionActive = false;
        }
      }
      controls.update();

      // Animate water color & flowing micro-bubbles inside 1-inch pipe
      pipeWaterMat.color.setHex(profile.waterColorHex);
      meniscusMat.color.setHex(profile.waterColorHex);
      puddleMat.color.setHex(profile.waterColorHex);

      for (let i = 0; i < bubbleCount; i++) {
        const b = bubbleSeeds[i];
        const prog = (b.phase + elapsed * 0.68) % 1;
        _dummy.position.set(
          -2.05 + prog * 4.1,
          1.48 + Math.sin(b.ang + elapsed * 1.4) * b.r,
          Math.cos(b.ang + elapsed * 1.4) * b.r
        );
        _dummy.scale.setScalar(b.scale);
        _dummy.updateMatrix();
        bubbleInst.setMatrixAt(i, _dummy.matrix);
      }
      bubbleInst.instanceMatrix.needsUpdate = true;

      // Auto-Cycle / Continuous Drip physics
      if (dt > 0) {
        if (live.leakMode === 'auto') {
          const prevT = live.autoCycleTime;
          live.autoCycleTime = (live.autoCycleTime + dt) % 8.0;
          if (live.autoCycleTime < prevT) {
            // Reset cycle cleanly
            live.wetness = 0;
            live.meniscusGrowth = 0;
            live.dropletCount = 0;
          }
          if (live.autoCycleTime >= 1.2 && live.autoCycleTime < 2.2) {
            live.meniscusGrowth = (live.autoCycleTime - 1.2) / 1.0;
          }
          if (prevT < 2.2 && live.autoCycleTime >= 2.2) {
            live.meniscusGrowth = 0.2;
            spawnDroplet();
          }
          if (prevT < 4.5 && live.autoCycleTime >= 4.5) {
            spawnDroplet();
          }
        } else if (live.leakMode === 'continuous') {
          live.meniscusGrowth += dt * 1.35;
          if (live.meniscusGrowth >= 1.0) {
            live.meniscusGrowth = 0.15;
            spawnDroplet();
          }
        } else {
          live.meniscusGrowth = THREE.MathUtils.damp(live.meniscusGrowth, 0.22, 4, dt);
        }

        // Falling droplets under gravity
        for (let i = 0; i < live.droplets.length; i++) {
          const d = live.droplets[i];
          if (!d.active) continue;
          d.vy -= 5.8 * dt;
          d.y += d.vy * dt;
          if (d.y <= 0.42) {
            d.active = false;
            // Impact adds capillary spread
            live.wetness = Math.min(1, live.wetness + 0.62);
          }
        }

        // Very slow evaporation when not receiving drops in manual mode
        if (live.leakMode === 'manual' && live.wetness > 0) {
          live.wetness = Math.max(0, live.wetness - dt * 0.015);
        }
      }

      // Render meniscus & droplet meshes
      const menScale = 0.25 + live.meniscusGrowth * 0.95;
      meniscusMesh.scale.set(menScale, menScale * (0.9 + live.meniscusGrowth * 0.4), menScale);
      meniscusMesh.visible = live.leakMode !== 'auto' || live.autoCycleTime >= 0.8;

      live.droplets.forEach((d, idx) => {
        const mesh = dropletMeshes[idx];
        mesh.visible = d.active;
        if (d.active) {
          mesh.position.set(0, d.y, 0);
          mesh.scale.setScalar(0.9 + Math.min(0.4, Math.abs(d.vy) * 0.08));
        }
      });

      // FC-37 Wet Film Spread + Electrolytic Conduction Glow
      const wFactor = THREE.MathUtils.clamp(live.wetness, 0, 1);
      const puddleRadiusScale = 0.02 + Math.pow(wFactor, 0.7) * 1.12;
      puddleMesh.scale.set(puddleRadiusScale, 1, puddleRadiusScale * 0.86);
      puddleMat.opacity = wFactor > 0.02 ? 0.75 * Math.min(1, wFactor * 1.4) : 0;

      const bridged = wFactor >= 0.28;
      live.alarmActive = bridged;

      // Animate metallic traces glowing on bridged contact
      traceMats.forEach((tMat, idx) => {
        const centerDist = Math.abs(idx - 6.5) / 6.5;
        const isCovered = bridged && centerDist <= wFactor * 1.05;
        if (isCovered) {
          tMat.emissive.setHex(profile.waterColorHex);
          tMat.emissiveIntensity = 0.4 + 0.35 * Math.sin(elapsed * 10 + idx);
        } else {
          tMat.emissive.setHex(0x000000);
          tMat.emissiveIntensity = 0;
        }
      });

      // Spark ring & traveling pulse orb along wire
      if (bridged) {
        live.conductionPulse = (elapsed * 1.8) % 1;
        sparkRing.scale.setScalar(0.6 + live.conductionPulse * 1.5);
        sparkRingMat.opacity = (1 - live.conductionPulse) * 0.75;
        pulseOrbMat.opacity = 0.95;
        wireCurve.getPoint(live.conductionPulse, pulseOrb.position);
      } else {
        sparkRingMat.opacity = 0;
        pulseOrbMat.opacity = 0;
      }

      // LM393 D0 LED + ESP8266 TX LED + Acoustic Buzzer Sound Rings
      if (bridged) {
        d0LedMat.color.setHex(0xf43f5e);
        d0LedMat.emissive.setHex(0xf43f5e);
        d0LedMat.emissiveIntensity = 1.6;
        txLedMat.emissiveIntensity = Math.sin(elapsed * 24) > 0 ? 1.8 : 0.2;

        acousticRings.forEach((rMesh, rIdx) => {
          const rProg = (elapsed * 1.6 + rIdx * 0.33) % 1;
          rMesh.position.y = 0.32 + rProg * 0.65;
          rMesh.scale.setScalar(0.8 + rProg * 2.2);
          acousticRingMats[rIdx].opacity = (1 - rProg) * 0.85;
        });

        // Optional crisp Web Audio API 2.4kHz piezo beep
        if (live.soundEnabled && audioCtxRef.current && elapsed - lastBeepRef.current > 0.65) {
          lastBeepRef.current = elapsed;
          try {
            const ctx = audioCtxRef.current;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(2400, ctx.currentTime);
            gain.gain.setValueAtTime(0.035, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.15);
          } catch {
            // Audio blocked until user gesture
          }
        }
      } else {
        d0LedMat.color.setHex(0x10b981);
        d0LedMat.emissive.setHex(0x10b981);
        d0LedMat.emissiveIntensity = 0.2;
        txLedMat.emissiveIntensity = 0.08;
        acousticRingMats.forEach((m) => (m.opacity = 0));
      }

      // Compute electrical values & update oscilloscope history
      const condRatio = bridged ? Math.min(1, (wFactor - 0.28) / 0.42) : 0;
      const instAdc = Math.round(1023 - condRatio * (1023 - profile.wetAdc));
      const instVoltage = Number((3.3 - condRatio * (3.3 - profile.wetVoltage)).toFixed(2));
      const instResistance = Number(
        (485 - condRatio * (485 - profile.wetResistanceKOhm)).toFixed(1)
      );

      uiCounter++;
      if (uiCounter % 3 === 0) {
        const hist = voltageHistoryRef.current;
        hist.push(instVoltage);
        if (hist.length > 90) hist.shift();

        // Draw crisp 60fps Oscilloscope Waveform
        const sCanvas = scopeCanvasRef.current;
        if (sCanvas) {
          const ctx = sCanvas.getContext('2d');
          if (ctx) {
            const sw = sCanvas.width;
            const sh = sCanvas.height;
            ctx.fillStyle = '#050c18';
            ctx.fillRect(0, 0, sw, sh);

            // Grid
            ctx.strokeStyle = 'rgba(51, 65, 85, 0.45)';
            ctx.lineWidth = 1;
            for (let gx = 0; gx < sw; gx += 30) {
              ctx.beginPath();
              ctx.moveTo(gx, 0);
              ctx.lineTo(gx, sh);
              ctx.stroke();
            }
            for (let gy = 0; gy < sh; gy += 22) {
              ctx.beginPath();
              ctx.moveTo(0, gy);
              ctx.lineTo(sw, gy);
              ctx.stroke();
            }

            // 1.65V LM393 Threshold dashed line
            const threshY = sh - (1.65 / 3.5) * (sh - 12) - 6;
            ctx.setLineDash([4, 4]);
            ctx.strokeStyle = '#f59e0b';
            ctx.beginPath();
            ctx.moveTo(0, threshY);
            ctx.lineTo(sw, threshY);
            ctx.stroke();
            ctx.setLineDash([]);

            // Trace waveform
            ctx.strokeStyle = bridged ? '#f43f5e' : '#38bdf8';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            for (let i = 0; i < hist.length; i++) {
              const px = (i / (hist.length - 1)) * sw;
              const py = sh - (hist[i] / 3.5) * (sh - 12) - 6;
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.stroke();
          }
        }
      }

      if (uiCounter % 6 === 0) {
        setTelemetry({
          adc: instAdc,
          voltage: instVoltage,
          resistance: instResistance,
          wetPct: Math.round(wFactor * 100),
          droplets: live.dropletCount,
          alarm: bridged,
          eventLabel: bridged
            ? `ELECTROLYTIC BRIDGE ACTIVE (${profile.wetResistanceKOhm} kΩ)`
            : live.droplets.some((d) => d.active)
            ? 'DROPLET FALLING TO FC-37 STRIP...'
            : live.meniscusGrowth > 0.35
            ? 'MENISCUS SWELLING AT 150µm PINHOLE...'
            : 'DRY BASELINE MONITORING'
        });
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

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-slate-950 p-4 flex flex-col gap-3 overflow-y-auto'
          : 'space-y-4'
      }
    >
      {/* Top Interactive Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900 border border-slate-800">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleDropWater}
            aria-label="Drop 0.05 milliliters of water onto FC-37 sensor strip"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-xs font-semibold cursor-pointer shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <Droplet className="w-3.5 h-3.5" />
            <span>Drop Water (0.05 mL)</span>
          </button>

          <button
            type="button"
            onClick={handleToggleContinuous}
            aria-label="Toggle continuous water drip simulation"
            aria-pressed={leakMode === 'continuous'}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              leakMode === 'continuous'
                ? 'bg-orange-700 border-orange-400 text-white'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
            }`}
          >
            <Waves className="w-3.5 h-3.5" />
            <span>{leakMode === 'continuous' ? 'Continuous Seep: ON' : 'Continuous Drip'}</span>
          </button>

          <button
            type="button"
            onClick={handleWipeDry}
            aria-label="Wipe sensor strip dry to reset baseline impedance"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Wipe Strip Dry</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Play / Auto Tour Toggle */}
          <button
            type="button"
            onClick={() => {
              const nextPlay = !isPlaying;
              setIsPlaying(nextPlay);
              if (nextPlay && leakMode === 'manual') {
                setLeakMode('auto');
              }
            }}
            aria-label={isPlaying ? 'Pause bench simulation' : 'Play bench simulation'}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-mono text-slate-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5 text-cyan-400" /> : <Play className="w-3.5 h-3.5 text-cyan-400" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          {/* Slo-Mo Speed Switch */}
          <button
            type="button"
            onClick={() => setPlaybackRate((r) => (r === 1 ? 0.5 : r === 0.5 ? 0.25 : 1))}
            aria-label="Cycle slow-motion playback speed"
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-mono text-slate-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            title="Cycle playback speed"
          >
            {playbackRate}x {playbackRate < 1 ? 'Slo-Mo' : 'Speed'}
          </button>

          {/* Buzzer Audio Toggle */}
          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundEnabled ? 'Mute simulated piezo buzzer audio' : 'Enable simulated piezo buzzer audio'}
            aria-pressed={soundEnabled}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-mono cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              soundEnabled
                ? 'bg-rose-950 border-rose-500 text-rose-200'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
            }`}
            title="Toggle simulated 85dB Piezo buzzer sound"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-rose-400" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>Buzzer Audio</span>
          </button>

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen lab bench' : 'Enter fullscreen lab bench'}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Lab Bench'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4 text-cyan-400" /> : <Maximize2 className="w-4 h-4 text-cyan-400" />}
          </button>
        </div>
      </div>

      {/* Main Split Stage: Interactive 3D Lab Rig (7 cols) + Live Bench Oscilloscope & Meters (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch flex-1">
        {/* 3D WebGL Bench Viewport */}
        <div
          className={`lg:col-span-7 relative rounded-xl overflow-hidden border border-slate-800 bg-slate-950 ${
            isFullscreen ? 'min-h-[380px] flex-1' : 'h-[290px] sm:h-[360px] lg:h-[420px]'
          }`}
        >
          <div
            ref={mountRef}
            className="absolute inset-0 cursor-grab active:cursor-grabbing"
            aria-label="Interactive 3D Laboratory Bench Simulation of FC-37 Sensor Reaction to Water Droplet"
          />

          {contextLost && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-900 text-slate-200 p-6 text-center space-y-2">
              <Droplet className="w-7 h-7 text-cyan-400" />
              <p className="text-sm font-bold">3D Graphics Context Unavailable</p>
            </div>
          )}

          {/* Top-Left Camera Angle Switcher */}
          <div className="pointer-events-auto absolute top-2.5 left-2.5 z-10 flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-950/90 border border-slate-800">
            <Camera className="w-3.5 h-3.5 text-cyan-400 ml-1 mr-0.5" />
            {(Object.keys(CAMERA_PRESETS) as BenchCameraPreset[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => handleSelectPreset(key)}
                className={`px-2 py-1 rounded text-[10px] font-mono font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  activePreset === key
                    ? 'bg-sky-700 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {CAMERA_PRESETS[key].label}
              </button>
            ))}
          </div>

          {/* Top-Right Hint */}
          <div className="pointer-events-none absolute top-2.5 right-2.5 z-10 px-2.5 py-1 rounded-lg bg-slate-950/90 border border-slate-800 text-[10px] font-mono text-slate-300 hidden sm:block">
            Click Pipe/Strip to Drip · Drag to Rotate
          </div>

          {/* Bottom Event Banner */}
          <div className="pointer-events-none absolute bottom-2.5 left-2.5 right-2.5 z-10 flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-950/92 border border-slate-800 text-[11px] font-mono">
            <span className="text-cyan-300 font-semibold truncate">{telemetry.eventLabel}</span>
            <span
              className={`px-2 py-0.5 rounded font-bold shrink-0 ${
                telemetry.alarm ? 'bg-rose-700 text-white' : 'bg-emerald-950 text-emerald-300 border border-emerald-700'
              }`}
            >
              {telemetry.alarm ? 'ALARM: 85dB ON' : 'BUZZER: STANDBY'}
            </span>
          </div>
        </div>

        {/* Right Telemetry Panel: Water Conductivity + Live Oscilloscope + Hardware Readouts */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-3">
          {/* Water Conductivity Type Selector */}
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-slate-400 uppercase font-bold">Test Fluid Conductivity</span>
              <span className="text-cyan-400 font-bold">
                {CONDUCTIVITY_PROFILES[conductivity].microSiemens} µS/cm
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(Object.keys(CONDUCTIVITY_PROFILES) as WaterConductivity[]).map((key) => {
                const prof = CONDUCTIVITY_PROFILES[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setConductivity(key)}
                    className={`px-2 py-1.5 rounded-lg border text-[10px] font-mono font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                      conductivity === key
                        ? 'bg-sky-700 border-sky-400 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {key === 'tap' ? 'Tap Water' : key === 'borewell' ? 'Borewell' : 'RO Water'}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Real-Time Oscilloscope Canvas */}
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-slate-300 font-bold flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                <span>LIVE VOLTAGE SCOPE (A0 PIN)</span>
              </span>
              <span className="text-amber-400 text-[10px]">-- Threshold: 1.65V</span>
            </div>
            <canvas
              ref={scopeCanvasRef}
              width={360}
              height={92}
              className="w-full h-[92px] rounded-lg border border-slate-800 bg-[#050c18] block"
            />
          </div>

          {/* 4-Channel Bench Instrument Readouts */}
          <div className="grid grid-cols-2 gap-2.5 text-xs font-mono">
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
              <div className="text-slate-400 text-[10px]">ESP8266 ADC (10-BIT)</div>
              <div className="text-xl font-bold text-cyan-400 tabular-nums">
                {telemetry.adc} <span className="text-xs text-slate-500">/ 1023</span>
              </div>
              <div className="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden mt-1.5">
                <div
                  className={`h-full transition-all duration-75 ${telemetry.alarm ? 'bg-rose-500' : 'bg-cyan-500'}`}
                  style={{ width: `${(telemetry.adc / 1023) * 100}%` }}
                />
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
              <div className="text-slate-400 text-[10px]">SENSE VOLTAGE / IMPEDANCE</div>
              <div className="text-xl font-bold text-cyan-400 tabular-nums">
                {telemetry.voltage.toFixed(2)}V
                <span className="text-xs text-slate-400 ml-1.5">
                  · {telemetry.resistance > 100 ? `>${telemetry.resistance}` : telemetry.resistance} kΩ
                </span>
              </div>
              <div className="text-[10px] text-slate-500 mt-1">
                Wet Surface: {telemetry.wetPct}% · Drops: {telemetry.droplets}
              </div>
            </div>
          </div>

          {/* LM393 Comparator & Detection Status Card */}
          <div
            className={`p-3 rounded-xl border text-xs font-mono ${
              telemetry.alarm
                ? 'bg-rose-950/60 border-rose-700 text-rose-200'
                : 'bg-emerald-950/40 border-emerald-800 text-emerald-200'
            }`}
          >
            <div className="font-bold flex items-center justify-between">
              <span>LM393 D0: {telemetry.alarm ? 'LOW (TRIGGERED)' : 'HIGH (NOMINAL DRY)'}</span>
              <span>{telemetry.alarm ? `~${CONDUCTIVITY_PROFILES[conductivity].latencySec}s` : 'READY'}</span>
            </div>
            <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
              {telemetry.alarm
                ? 'Water bridged the 1.2 mm nickel-gold fingers, pulling A0 voltage below 1.65V and firing the 85dB piezo alarm.'
                : 'Air gap holds high impedance (>485 kΩ). Click "Drop Water" or tap the pipe to watch droplet contact physics.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
