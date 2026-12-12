import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Droplet,
  ShieldCheck,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Building2,
  Activity,
  ScanLine
} from 'lucide-react';
import {
  BUILDING_FLOORS,
  CINEMATIC_STAGES,
  HeroViewMode,
  PipelineSectionId
} from './hero3d/types';
import { createProceduralTextureSet } from './hero3d/textures';
import { buildNabannaBuilding } from './hero3d/NabannaBuildingBuilder';
import { buildPipeNetwork } from './hero3d/PipeNetworkBuilder';

// Module-scoped scratch vectors & colors (zero per-frame allocations)
const _desiredCamPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _dayBgColor = new THREE.Color(0xd7e7f5);
const _xrayBgColor = new THREE.Color(0x0b1628);
const _daySkyTint = new THREE.Color(0xffffff);
const _xraySkyTint = new THREE.Color(0x132642);

interface SimLiveRefs {
  autoTourPlaying: boolean;
  cinematicOrbit: boolean;
  stageIndex: number;
  stageElapsed: number;
  viewMode: HeroViewMode;
  selectedFloor: number | null;
  activeSection: PipelineSectionId;
  leakActive: boolean;
  sensorContacted: boolean;
  signalTravelling: boolean;
  showSensors: boolean;
  cameraTransitionActive: boolean;
}

export const HeroPipe3DScene: React.FC = () => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Interactive Digital Twin State
  const [sceneReady, setSceneReady] = useState<boolean>(false);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [cinematicOrbit, setCinematicOrbit] = useState<boolean>(false);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [hudExpanded, setHudExpanded] = useState<boolean>(true);

  const [autoTourPlaying, setAutoTourPlaying] = useState<boolean>(true);
  const [stageIndex, setStageIndex] = useState<number>(0);
  const [stageProgressPct, setStageProgressPct] = useState<number>(0);
  const [viewMode, setViewMode] = useState<HeroViewMode>('building');
  const [selectedFloor, setSelectedFloor] = useState<number | null>(null);
  const [activeSection, setActiveSection] = useState<PipelineSectionId>('all');
  const [leakActive, setLeakActive] = useState<boolean>(false);
  const [sensorContacted, setSensorContacted] = useState<boolean>(false);
  const [signalTravelling, setSignalTravelling] = useState<boolean>(false);
  const [showSensors, setShowSensors] = useState<boolean>(true);

  // Mutable live refs consumed synchronously inside the Three.js tick loop
  const liveRef = useRef<SimLiveRefs>({
    autoTourPlaying: true,
    cinematicOrbit: false,
    stageIndex: 0,
    stageElapsed: 0,
    viewMode: 'building',
    selectedFloor: null,
    activeSection: 'all',
    leakActive: false,
    sensorContacted: false,
    signalTravelling: false,
    showSensors: true,
    cameraTransitionActive: true
  });

  // Sync manual UI state changes into liveRef
  useEffect(() => {
    liveRef.current.autoTourPlaying = autoTourPlaying;
    liveRef.current.cinematicOrbit = cinematicOrbit;
    liveRef.current.viewMode = viewMode;
    liveRef.current.selectedFloor = selectedFloor;
    liveRef.current.activeSection = activeSection;
    liveRef.current.leakActive = leakActive;
    liveRef.current.sensorContacted = sensorContacted;
    liveRef.current.signalTravelling = signalTravelling;
    liveRef.current.showSensors = showSensors;
  }, [
    autoTourPlaying,
    cinematicOrbit,
    viewMode,
    selectedFloor,
    activeSection,
    leakActive,
    sensorContacted,
    signalTravelling,
    showSensors
  ]);

  // Apply a specific cinematic stage (1..9) cleanly
  const applyStage = (idx: number, keepPlaying: boolean) => {
    const safeIdx = ((idx % CINEMATIC_STAGES.length) + CINEMATIC_STAGES.length) % CINEMATIC_STAGES.length;
    const st = CINEMATIC_STAGES[safeIdx];
    liveRef.current.stageIndex = safeIdx;
    liveRef.current.stageElapsed = 0;
    liveRef.current.cameraTransitionActive = true;
    liveRef.current.autoTourPlaying = keepPlaying;
    liveRef.current.cinematicOrbit = false;
    _desiredCamPos.set(...st.cameraPos);
    _desiredTarget.set(...st.targetPos);

    setStageIndex(safeIdx);
    setAutoTourPlaying(keepPlaying);
    setCinematicOrbit(false);
    setViewMode(st.recommendedView);
    setSelectedFloor(st.recommendedFloor);
    setLeakActive(st.leakTriggered);
    setSensorContacted(st.sensorActive);
    setSignalTravelling(st.signalTravelling);
    setStageProgressPct(Math.round(((safeIdx + 1) / CINEMATIC_STAGES.length) * 100));
  };

  // Switch cleanly to Cinematic Building View (solid Nabanna Bhavan + smooth architectural orbit)
  const handleSelectCinematicBuilding = () => {
    clearLeakTimers();
    setAutoTourPlaying(false);
    setCinematicOrbit(true);
    setViewMode('building');
    setSelectedFloor(null);
    liveRef.current.autoTourPlaying = false;
    liveRef.current.cinematicOrbit = true;
    liveRef.current.viewMode = 'building';
    liveRef.current.selectedFloor = null;
    liveRef.current.cameraTransitionActive = true;
    _desiredCamPos.set(13.8, 8.8, 15.6);
    _desiredTarget.set(0, 5.2, 0.2);
  };

  // Switch cleanly to Pipe X-Ray View (translucent blueprint building shell exposing full 6F pipes)
  const handleSelectPipeXray = () => {
    setAutoTourPlaying(false);
    setCinematicOrbit(false);
    setViewMode('plumbing');
    liveRef.current.autoTourPlaying = false;
    liveRef.current.cinematicOrbit = false;
    liveRef.current.viewMode = 'plumbing';
    liveRef.current.cameraTransitionActive = true;
    if (selectedFloor === null) {
      _desiredCamPos.set(6.4, 6.2, 10.4);
      _desiredTarget.set(0.2, 5.2, 1.1);
    } else {
      const fl = BUILDING_FLOORS.find((f) => f.floor === selectedFloor) ?? BUILDING_FLOORS[2];
      _desiredCamPos.set(2.4, fl.pipeCenterY + 0.45, 5.2);
      _desiredTarget.set(0.2, fl.pipeCenterY - 0.1, 1.35);
    }
  };

  // Focus camera smoothly on a chosen building floor
  const handleSelectFloor = (floorNum: number | null) => {
    setAutoTourPlaying(false);
    setCinematicOrbit(false);
    liveRef.current.autoTourPlaying = false;
    liveRef.current.cinematicOrbit = false;
    setSelectedFloor(floorNum);
    liveRef.current.selectedFloor = floorNum;
    liveRef.current.cameraTransitionActive = true;

    if (floorNum === null) {
      _desiredCamPos.set(11.8, 7.8, 13.8);
      _desiredTarget.set(0, 5.2, 0.4);
    } else {
      const fl = BUILDING_FLOORS.find((f) => f.floor === floorNum) ?? BUILDING_FLOORS[2];
      setViewMode('plumbing');
      liveRef.current.viewMode = 'plumbing';
      _desiredCamPos.set(2.4, fl.pipeCenterY + 0.45, 5.2);
      _desiredTarget.set(0.2, fl.pipeCenterY - 0.1, 1.35);
    }
  };

  // Toggle manual simulated leakage sequence (Leak -> Sensor Contact -> Signal Alert)
  const leakTimersRef = useRef<number[]>([]);
  const clearLeakTimers = () => {
    leakTimersRef.current.forEach((id) => window.clearTimeout(id));
    leakTimersRef.current = [];
  };

  const handleToggleManualLeak = () => {
    clearLeakTimers();
    setAutoTourPlaying(false);
    setCinematicOrbit(false);
    liveRef.current.autoTourPlaying = false;
    liveRef.current.cinematicOrbit = false;

    if (leakActive) {
      setLeakActive(false);
      setSensorContacted(false);
      setSignalTravelling(false);
      liveRef.current.leakActive = false;
      liveRef.current.sensorContacted = false;
      liveRef.current.signalTravelling = false;
    } else {
      setViewMode('plumbing');
      setSelectedFloor(3);
      setShowSensors(true);
      setLeakActive(true);
      setSensorContacted(false);
      setSignalTravelling(false);
      liveRef.current.viewMode = 'plumbing';
      liveRef.current.selectedFloor = 3;
      liveRef.current.showSensors = true;
      liveRef.current.leakActive = true;
      liveRef.current.cameraTransitionActive = true;
      _desiredCamPos.set(2.35, 5.22, 3.35);
      _desiredTarget.set(1.25, 4.92, 1.35);

      const t1 = window.setTimeout(() => {
        setSensorContacted(true);
        liveRef.current.sensorContacted = true;
      }, 950);
      const t2 = window.setTimeout(() => {
        setSignalTravelling(true);
        liveRef.current.signalTravelling = true;
      }, 1750);
      leakTimersRef.current.push(t1, t2);
    }
  };

  const handleResetView = () => {
    clearLeakTimers();
    applyStage(0, true);
  };

  // Toggle Fullscreen (uses browser Fullscreen API when permitted, seamlessly falling back to full-viewport CSS mode)
  const toggleFullscreen = () => {
    const next = !isExpanded;
    setIsExpanded(next);
    if (next) {
      try {
        rootRef.current?.requestFullscreen?.()?.catch?.(() => {
          // Graceful CSS full-viewport fallback when embedded iframe restricts native fullscreen
        });
      } catch {
        // Fallback handled via isExpanded CSS fixed inset-0
      }
    } else if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  // Keep CSS fullscreen state synced with native browser fullscreen exit (e.g., Esc key)
  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsExpanded((prev) => (prev ? false : prev));
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isExpanded) {
        setIsExpanded(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKey);
    };
  }, [isExpanded]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Software-WebGL detection (GPU renderer string)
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
    scene.background = new THREE.Color(0xd7e7f5);
    scene.fog = new THREE.FogExp2(0xd7e7f5, 0.0155);

    const initStage = CINEMATIC_STAGES[0];
    _desiredCamPos.set(...initStage.cameraPos);
    _desiredTarget.set(...initStage.targetPos);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.15, 160);
    camera.position.set(...initStage.cameraPos);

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

    const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.75);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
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

    // Procedural Studio / Architectural IBL Environment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initStage.targetPos);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.minDistance = 0.9;
    controls.maxDistance = 32;
    controls.maxPolarAngle = Math.PI * 0.49;

    // Cancel scripted camera transition or cinematic turntable immediately when user interacts
    const onControlStart = () => {
      liveRef.current.cameraTransitionActive = false;
      if (liveRef.current.autoTourPlaying) {
        liveRef.current.autoTourPlaying = false;
        setAutoTourPlaying(false);
      }
      if (liveRef.current.cinematicOrbit) {
        liveRef.current.cinematicOrbit = false;
        setCinematicOrbit(false);
      }
    };
    controls.addEventListener('start', onControlStart);

    // Three-Point Architectural Daylight Rig
    const hemiLight = new THREE.HemisphereLight(0xcbe8ff, 0x64748b, 0.85);
    scene.add(hemiLight);

    const sunKey = new THREE.DirectionalLight(0xfff4e0, 2.35);
    sunKey.position.set(16, 24, 15);
    sunKey.target.position.set(0, 4, 0);
    scene.add(sunKey.target);
    sunKey.castShadow = !isSoftwareGl;
    sunKey.shadow.mapSize.set(2048, 2048);
    sunKey.shadow.camera.near = 2;
    sunKey.shadow.camera.far = 64;
    sunKey.shadow.camera.left = -15;
    sunKey.shadow.camera.right = 15;
    sunKey.shadow.camera.top = 18;
    sunKey.shadow.camera.bottom = -6;
    sunKey.shadow.bias = -0.0004;
    sunKey.shadow.normalBias = 0.02;
    scene.add(sunKey);

    const coolRim = new THREE.DirectionalLight(0x7dd3fc, 0.85);
    coolRim.position.set(-14, 12, -14);
    scene.add(coolRim);

    // Procedural Textures & Builders
    const textures = createProceduralTextureSet(maxAniso);

    // Sky Dome
    const skyGeo = new THREE.SphereGeometry(75, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      map: textures.skyDomeMap,
      side: THREE.BackSide,
      fog: false
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    const building = buildNabannaBuilding(textures, isSoftwareGl);
    scene.add(building.group);

    const pipeNetwork = buildPipeNetwork(textures, isSoftwareGl);
    scene.add(pipeNetwork.group);

    // Subtle GPU Post-Processing (RenderPass + High-Threshold UnrealBloom + OutputPass)
    let composer: EffectComposer | null = null;
    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.setPixelRatio(pixelRatio);
      composer.setSize(width, height);
      composer.addPass(new RenderPass(scene, camera));
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.18,
        0.32,
        1.15
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
      renderer.compile(scene, camera);
    }

    // Smooth rAF-deferred ResizeObserver (prevents ResizeObserver loop errors)
    let lastWidth = width;
    let lastHeight = height;
    let resizeRafId = 0;
    let isDisposed = false;

    const handleResize = () => {
      if (resizeRafId) cancelAnimationFrame(resizeRafId);
      resizeRafId = requestAnimationFrame(() => {
        resizeRafId = 0;
        if (!container || isDisposed) return;
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (w <= 0 || h <= 0 || (w === lastWidth && h === lastHeight)) return;
        lastWidth = w;
        lastHeight = h;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        composer?.setSize(w, h);
      });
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
    let hudSyncCounter = 0;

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

    setSceneReady(true);

    const tick = () => {
      if (isDisposed) return;

      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.elapsedTime;
      const live = liveRef.current;

      // 1. Advance Cinematic 9-Stage Choreography if Auto-Tour Playing
      if (live.autoTourPlaying) {
        const currentStage = CINEMATIC_STAGES[live.stageIndex];
        live.stageElapsed += delta;

        if (live.stageElapsed >= currentStage.durationSec) {
          const nextIdx = (live.stageIndex + 1) % CINEMATIC_STAGES.length;
          const nextStage = CINEMATIC_STAGES[nextIdx];
          live.stageIndex = nextIdx;
          live.stageElapsed = 0;
          live.cameraTransitionActive = true;
          live.viewMode = nextStage.recommendedView;
          live.selectedFloor = nextStage.recommendedFloor;
          live.leakActive = nextStage.leakTriggered;
          live.sensorContacted = nextStage.sensorActive;
          live.signalTravelling = nextStage.signalTravelling;

          _desiredCamPos.set(...nextStage.cameraPos);
          _desiredTarget.set(...nextStage.targetPos);

          setStageIndex(nextIdx);
          setViewMode(nextStage.recommendedView);
          setSelectedFloor(nextStage.recommendedFloor);
          setLeakActive(nextStage.leakTriggered);
          setSensorContacted(nextStage.sensorActive);
          setSignalTravelling(nextStage.signalTravelling);
          setStageProgressPct(Math.round(((nextIdx + 1) / CINEMATIC_STAGES.length) * 100));
        } else {
          hudSyncCounter++;
          if (hudSyncCounter % 15 === 0) {
            const totalDuration = CINEMATIC_STAGES.reduce((acc, s) => acc + s.durationSec, 0);
            const pastDuration = CINEMATIC_STAGES.slice(0, live.stageIndex).reduce(
              (acc, s) => acc + s.durationSec,
              0
            );
            const pct = Math.round(((pastDuration + live.stageElapsed) / totalDuration) * 100);
            setStageProgressPct(Math.min(100, Math.max(1, pct)));
          }
        }
      }

      // 2. Smooth Damped Camera Transition & Gentle Cinematic Turntable
      if (live.cameraTransitionActive) {
        const camLambda = live.autoTourPlaying ? 2.8 : 4.8;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredCamPos.x, camLambda, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredCamPos.y, camLambda, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredCamPos.z, camLambda, delta);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, camLambda, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, camLambda, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, camLambda, delta);

        const dist = camera.position.distanceTo(_desiredCamPos) + controls.target.distanceTo(_desiredTarget);
        if (!live.autoTourPlaying && dist < 0.04) {
          live.cameraTransitionActive = false;
        }
      }

      controls.autoRotate = !isSoftwareGl && live.cinematicOrbit && !live.cameraTransitionActive;
      controls.autoRotateSpeed = 0.75;
      controls.update();

      // 3. Smooth Cutaway & Full Architectural X-Ray Cross-Fade
      const isXray = live.viewMode === 'plumbing';
      const xrayBlendSpeed = 6.2;

      const bgTarget = isXray ? _xrayBgColor : _dayBgColor;
      (scene.background as THREE.Color).lerp(bgTarget, 1 - Math.exp(-xrayBlendSpeed * delta));
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(scene.background as THREE.Color);
      }
      skyMat.color.lerp(isXray ? _xraySkyTint : _daySkyTint, 1 - Math.exp(-xrayBlendSpeed * delta));

      building.exteriorGlassMat.opacity = THREE.MathUtils.damp(
        building.exteriorGlassMat.opacity,
        isXray ? 0.05 : 0.84,
        xrayBlendSpeed,
        delta
      );
      building.exteriorGlassMat.depthWrite = building.exteriorGlassMat.opacity > 0.45;

      building.exteriorSpandrelMat.opacity = THREE.MathUtils.damp(
        building.exteriorSpandrelMat.opacity,
        isXray ? 0.07 : 1.0,
        xrayBlendSpeed,
        delta
      );
      building.exteriorSpandrelMat.depthWrite = building.exteriorSpandrelMat.opacity > 0.45;

      building.sideGlassMat.opacity = THREE.MathUtils.damp(
        building.sideGlassMat.opacity,
        isXray ? 0.08 : 0.88,
        xrayBlendSpeed,
        delta
      );
      building.sideGlassMat.depthWrite = building.sideGlassMat.opacity > 0.45;

      building.pierXrayMat.opacity = THREE.MathUtils.damp(
        building.pierXrayMat.opacity,
        isXray ? 0.16 : 1.0,
        xrayBlendSpeed,
        delta
      );
      building.pierXrayMat.depthWrite = building.pierXrayMat.opacity > 0.55;

      building.slabMat.opacity = THREE.MathUtils.damp(
        building.slabMat.opacity,
        isXray ? 0.19 : 1.0,
        xrayBlendSpeed,
        delta
      );
      building.slabMat.depthWrite = building.slabMat.opacity > 0.55;

      building.utilityWallMat.opacity = THREE.MathUtils.damp(
        building.utilityWallMat.opacity,
        isXray ? 0.14 : 1.0,
        xrayBlendSpeed,
        delta
      );
      building.utilityWallMat.depthWrite = building.utilityWallMat.opacity > 0.55;

      building.interiorPartitionMat.opacity = THREE.MathUtils.damp(
        building.interiorPartitionMat.opacity,
        isXray ? 0.1 : 0.55,
        xrayBlendSpeed,
        delta
      );
      building.interiorPartitionMat.depthWrite = false;

      building.xrayEdgeMat.opacity = THREE.MathUtils.damp(
        building.xrayEdgeMat.opacity,
        isXray ? 0.42 : 0.0,
        xrayBlendSpeed,
        delta
      );

      // 4. Floor Selection Slab Highlight Damping
      building.floorHighlightMats.forEach((hlMat, i) => {
        const flNum = i + 1;
        const isCurrent = live.selectedFloor === flNum;
        const isLeakFloor = live.leakActive && live.sensorContacted && flNum === 3;
        const targetOp = isLeakFloor ? 0.85 : isCurrent ? 0.72 : 0.0;
        hlMat.opacity = THREE.MathUtils.damp(hlMat.opacity, targetOp, 7, delta);
        if (isLeakFloor) {
          hlMat.color.setHex(0xf97316);
          hlMat.emissive.setHex(0xea580c);
          hlMat.emissiveIntensity = 0.8;
        } else {
          hlMat.color.setHex(0x0284c7);
          hlMat.emissive.setHex(0x0284c7);
          hlMat.emissiveIntensity = isCurrent ? 0.65 : 0.0;
        }
      });

      // 5. Update Plumbing Flow, Sensor Strips & Leakage Physics
      pipeNetwork.updateSimulation(elapsed, delta, {
        leakActive: live.leakActive,
        sensorContacted: live.sensorContacted,
        signalTravelling: live.signalTravelling,
        showSensors: live.showSensors,
        selectedFloor: live.selectedFloor,
        activeSection: live.activeSection
      });

      if (composer && !isSoftwareGl) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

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
      clearLeakTimers();
      cancelAnimationFrame(frameId);
      cancelAnimationFrame(resizeRafId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      skyGeo.dispose();
      skyMat.dispose();
      building.geometries.forEach((g) => g.dispose());
      building.materials.forEach((m) => m.dispose());
      pipeNetwork.geometries.forEach((g) => g.dispose());
      pipeNetwork.materials.forEach((m) => m.dispose());
      textures.allTextures.forEach((t) => t.dispose());
      envTex.dispose();
      composer?.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Derive clear technical HUD strings
  const activeStage = CINEMATIC_STAGES[stageIndex];
  const systemStatusText =
    leakActive && signalTravelling
      ? 'ALERT DISPATCHED (SIMULATED)'
      : leakActive
      ? 'SEEPAGE IN PROGRESS'
      : 'MONITORING NORMAL';

  const currentFloorText =
    selectedFloor === null
      ? 'ALL FLOORS (1F–6F + ROOF)'
      : `FLOOR ${selectedFloor} · ${BUILDING_FLOORS[selectedFloor - 1]?.wingName.toUpperCase()}`;

  const waterFlowText = leakActive
    ? 'ACTIVE FLOW + F3 JOINT SEEPAGE'
    : 'NORMAL PRESSURIZED FLOW';

  const sensorStripText = !showSensors
    ? 'HIDDEN (LAYER OFF)'
    : leakActive && signalTravelling
    ? 'ELECTROLYTIC BRIDGE DETECTED'
    : leakActive && sensorContacted
    ? 'MOISTURE CONTACT ON INVERT'
    : 'DRY BASELINE (ALL NODES)';

  const alertLevelText =
    leakActive && signalTravelling
      ? 'LEAK DETECTED · ACTION ADVISORY'
      : leakActive
      ? 'LOCALIZED MOISTURE RISING'
      : 'NONE · ALL CLEAR';

  const detectionLocationText =
    leakActive && (sensorContacted || signalTravelling)
      ? 'FLOOR 3 · EAST CORRIDOR JOINT B'
      : 'NO ACTIVE LEAK LOCATION';

  return (
    <div
      ref={rootRef}
      className={
        isExpanded
          ? 'fixed inset-0 z-50 bg-slate-950 flex flex-col overflow-hidden'
          : 'relative w-full h-[470px] sm:h-[540px] lg:h-[600px] rounded-2xl overflow-hidden border border-slate-300 bg-slate-950 shadow-xl'
      }
    >
      {/* Dedicated WebGL Mount Container */}
      <div
        ref={mountRef}
        className="absolute inset-0 cursor-grab active:cursor-grabbing"
        aria-label="Interactive Nabanna-inspired 3D architectural and pipeline digital twin for SEEPORA leak detection"
      />

      {/* Progressive Loading Backdrop */}
      {!sceneReady && !contextLost && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950 text-slate-200 p-6 text-center space-y-2">
          <Building2 className="w-8 h-8 text-cyan-400" />
          <p className="text-sm font-semibold">Initializing 3D Architectural Digital Twin...</p>
          <p className="text-xs text-slate-400 font-mono">Nabanna Structural Shell & 6-Floor Pipe Network</p>
        </div>
      )}

      {/* WebGL Unavailable Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-900 text-slate-100 p-6 text-center space-y-2.5">
          <Droplet className="w-8 h-8 text-cyan-400" />
          <p className="text-sm font-bold">WebGL 3D Viewport Unavailable</p>
          <p className="text-xs text-slate-300 max-w-sm leading-relaxed">
            Your browser graphics context is disabled or suspended. Please use the interactive 2D Pipeline Lab tab to inspect SEEPORA sensor physics.
          </p>
        </div>
      )}

      {/* Top Cinematic Inspection HUD (No backdrop-blur over WebGL, no pulsating dots) */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 z-10 flex flex-col gap-1.5">
        {/* Primary Compact Bar */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-950/90 border border-slate-700/90 text-white shadow-md">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums">
            <div className="flex items-center gap-1.5 font-bold text-cyan-300">
              <Activity className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="whitespace-nowrap">SEEPORA DIGITAL TWIN</span>
            </div>
            <span className="text-slate-600 hidden sm:inline">|</span>
            <span
              className={`px-2 py-0.5 rounded font-bold whitespace-nowrap ${
                leakActive && signalTravelling
                  ? 'bg-red-600/90 text-white border border-red-400'
                  : leakActive
                  ? 'bg-amber-600/90 text-white border border-amber-400'
                  : 'bg-sky-900/90 text-sky-200 border border-sky-600/60'
              }`}
            >
              {alertLevelText}
            </span>
            <span className="text-slate-300 hidden md:inline whitespace-nowrap">
              {activeStage.code} · {activeStage.title}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setHudExpanded((v) => !v)}
              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-mono text-slate-200 flex items-center gap-1 cursor-pointer whitespace-nowrap"
              title="Toggle inspection telemetry grid"
            >
              <span>{hudExpanded ? 'Compact HUD' : 'Full HUD'}</span>
              {hudExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-mono text-slate-200 flex items-center gap-1 cursor-pointer whitespace-nowrap"
              title={isExpanded ? 'Exit Fullscreen (Esc)' : 'Open Fullscreen 3D Simulation'}
              aria-label={isExpanded ? 'Exit fullscreen' : 'Enter fullscreen'}
            >
              {isExpanded ? <Minimize2 className="w-3 h-3 text-cyan-400" /> : <Maximize2 className="w-3 h-3 text-cyan-400" />}
              <span>{isExpanded ? 'Exit Full' : 'Fullscreen'}</span>
            </button>
          </div>
        </div>

        {/* 8-Parameter Engineering Inspection Grid */}
        {hudExpanded && (
          <div className="pointer-events-auto grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-2 rounded-xl bg-slate-950/88 border border-slate-800 text-[10px] font-mono tabular-nums shadow-sm">
            <div className="px-2 py-1 rounded bg-slate-900/90 border border-slate-800">
              <div className="text-slate-400 truncate">SEEPORA SYSTEM STATUS</div>
              <div className={`font-bold truncate ${leakActive ? 'text-amber-300' : 'text-sky-300'}`}>
                {systemStatusText}
              </div>
            </div>

            <div className="px-2 py-1 rounded bg-slate-900/90 border border-slate-800">
              <div className="text-slate-400 truncate">BUILDING PIPELINE NETWORK</div>
              <div className="font-semibold text-white truncate">NABANNA-STYLE 6F RISER</div>
            </div>

            <div className="px-2 py-1 rounded bg-slate-900/90 border border-slate-800">
              <div className="text-slate-400 truncate">CURRENT FLOOR</div>
              <div className="font-semibold text-cyan-200 truncate">{currentFloorText}</div>
            </div>

            <div className="px-2 py-1 rounded bg-slate-900/90 border border-slate-800">
              <div className="text-slate-400 truncate">WATER FLOW STATUS</div>
              <div className={`font-semibold truncate ${leakActive ? 'text-amber-300' : 'text-sky-300'}`}>
                {waterFlowText}
              </div>
            </div>

            <div className="px-2 py-1 rounded bg-slate-900/90 border border-slate-800">
              <div className="text-slate-400 truncate">SENSOR STRIP STATUS</div>
              <div
                className={`font-bold truncate ${
                  leakActive && signalTravelling
                    ? 'text-red-400'
                    : leakActive && sensorContacted
                    ? 'text-amber-300'
                    : 'text-slate-200'
                }`}
              >
                {sensorStripText}
              </div>
            </div>

            <div className="px-2 py-1 rounded bg-slate-900/90 border border-slate-800">
              <div className="text-slate-400 truncate">LEAK DETECTION ALERT</div>
              <div
                className={`font-bold truncate flex items-center gap-1 ${
                  leakActive && signalTravelling
                    ? 'text-red-400'
                    : leakActive
                    ? 'text-amber-300'
                    : 'text-sky-300'
                }`}
              >
                {leakActive && <AlertTriangle className="w-3 h-3 shrink-0" />}
                <span className="truncate">{alertLevelText}</span>
              </div>
            </div>

            <div className="px-2 py-1 rounded bg-slate-900/90 border border-slate-800">
              <div className="text-slate-400 truncate">DETECTION LOCATION</div>
              <div
                className={`font-semibold truncate ${
                  leakActive && sensorContacted ? 'text-orange-300' : 'text-slate-300'
                }`}
              >
                {detectionLocationText}
              </div>
            </div>

            <div className="px-2 py-1 rounded bg-slate-900/90 border border-slate-800">
              <div className="flex items-center justify-between text-slate-400">
                <span>SIMULATION PROGRESS</span>
                <span className="text-cyan-300 font-bold">{stageProgressPct}%</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-1">
                <div
                  className={`h-full transition-all duration-300 ${
                    leakActive ? 'bg-orange-500' : 'bg-sky-400'
                  }`}
                  style={{ width: `${stageProgressPct}%` }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Collapsible Bottom Control Dock (Zero Mid-Viewport Obstruction) */}
      <div className="pointer-events-none absolute bottom-2.5 left-2.5 right-2.5 z-10 flex flex-col items-center">
        {/* Collapse Toggle Pill */}
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="pointer-events-auto mb-1 px-3 py-1 rounded-t-lg bg-slate-950/92 border border-b-0 border-slate-700 text-[10px] font-mono text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3 h-3 text-cyan-400" />
              <span>Show Twin Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3 h-3 text-cyan-400" />
              <span>Hide Controls · {activeStage.phaseLabel}</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full max-w-[920px] rounded-xl bg-slate-950/92 border border-slate-700/90 p-2.5 text-white shadow-xl space-y-2">
            {/* Row 1: Cinematic Step Caption + Primary Interactive Toggles */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Stage Transport */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => applyStage(stageIndex - 1, false)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer"
                  title="Previous sequence stage"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const nextPlay = !autoTourPlaying;
                    setAutoTourPlaying(nextPlay);
                    liveRef.current.autoTourPlaying = nextPlay;
                    if (nextPlay) {
                      liveRef.current.cameraTransitionActive = true;
                      const st = CINEMATIC_STAGES[liveRef.current.stageIndex];
                      _desiredCamPos.set(...st.cameraPos);
                      _desiredTarget.set(...st.targetPos);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-mono font-bold cursor-pointer whitespace-nowrap"
                >
                  {autoTourPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{autoTourPlaying ? 'Pause Tour' : 'Play Tour'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => applyStage(stageIndex + 1, false)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer"
                  title="Next sequence stage"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={handleResetView}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                  title="Restart full aerial sequence"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Core Mode Controls: Cinematic Building, Pipe X-Ray, Sensors, Leak, Fullscreen */}
              <div className="flex flex-wrap items-center gap-1.5">
                {/* Segmented Architectural Mode Switch: Cinematic Building vs Pipe X-Ray */}
                <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-900 border border-slate-700">
                  <button
                    type="button"
                    onClick={handleSelectCinematicBuilding}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      viewMode === 'building'
                        ? 'bg-sky-600 text-white shadow-xs'
                        : 'text-slate-300 hover:text-white'
                    }`}
                    title="Cinematic architectural view of Nabanna Building"
                  >
                    <Building2 className="w-3 h-3" />
                    <span>Cinematic View</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectPipeXray}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      viewMode === 'plumbing'
                        ? 'bg-cyan-600 text-white shadow-xs'
                        : 'text-slate-300 hover:text-white'
                    }`}
                    title="Translucent X-Ray view revealing internal 6-floor water pipe network"
                  >
                    <ScanLine className="w-3 h-3" />
                    <span>Pipe X-Ray</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const next = !showSensors;
                    setShowSensors(next);
                    liveRef.current.showSensors = next;
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-mono font-semibold border cursor-pointer whitespace-nowrap ${
                    showSensors
                      ? 'bg-amber-950/80 border-amber-500/70 text-amber-200'
                      : 'bg-slate-800 border-slate-700 text-slate-400'
                  }`}
                >
                  {showSensors ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>Strips</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleManualLeak}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-bold border cursor-pointer whitespace-nowrap ${
                    leakActive
                      ? 'bg-red-600 hover:bg-red-500 border-red-400 text-white'
                      : 'bg-orange-600 hover:bg-orange-500 border-orange-400 text-white'
                  }`}
                >
                  {leakActive ? (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Reset Normal</span>
                    </>
                  ) : (
                    <>
                      <Droplet className="w-3.5 h-3.5" />
                      <span>Trigger Leak</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-semibold border cursor-pointer whitespace-nowrap ${
                    isExpanded
                      ? 'bg-indigo-600 hover:bg-indigo-500 border-indigo-400 text-white'
                      : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-100'
                  }`}
                  title={isExpanded ? 'Exit Fullscreen View (Esc)' : 'Expand 3D Simulation to Fullscreen'}
                >
                  {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  <span>{isExpanded ? 'Exit Full' : 'Fullscreen'}</span>
                </button>
              </div>
            </div>

            {/* Row 2: Floor Selector + Pipeline Section Filter + Narrative Caption */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800 text-[10px] font-mono">
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-slate-400 mr-1">Floor:</span>
                <button
                  type="button"
                  onClick={() => handleSelectFloor(null)}
                  className={`px-2 py-0.5 rounded border cursor-pointer ${
                    selectedFloor === null
                      ? 'bg-sky-600 border-sky-400 text-white font-bold'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                >
                  All
                </button>
                {BUILDING_FLOORS.map((fl) => (
                  <button
                    key={fl.floor}
                    type="button"
                    onClick={() => handleSelectFloor(fl.floor)}
                    className={`px-2 py-0.5 rounded border cursor-pointer ${
                      selectedFloor === fl.floor
                        ? 'bg-sky-600 border-sky-400 text-white font-bold'
                        : fl.floor === 3 && leakActive
                        ? 'bg-red-950 border-red-500 text-red-300 font-bold'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                    }`}
                  >
                    F{fl.floor}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <span className="text-slate-400 mr-1">Layer:</span>
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'riser', label: 'Riser' },
                    { id: 'branches', label: 'Branches' },
                    { id: 'sensors', label: 'Sensors' }
                  ] as { id: PipelineSectionId; label: string }[]
                ).map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(sec.id);
                      liveRef.current.activeSection = sec.id;
                    }}
                    className={`px-2 py-0.5 rounded border cursor-pointer ${
                      activeSection === sec.id
                        ? 'bg-cyan-700 border-cyan-400 text-white font-bold'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                    }`}
                  >
                    {sec.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Subtle Narrative Caption & Simulation Accuracy Disclaimer */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[10px] text-slate-300 border-t border-slate-800/80 pt-1">
              <span className="truncate">{activeStage.subtitle}</span>
              <span className="text-slate-400 font-mono shrink-0">
                Simulated Digital Twin · Drag to Orbit · Scroll to Zoom
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
