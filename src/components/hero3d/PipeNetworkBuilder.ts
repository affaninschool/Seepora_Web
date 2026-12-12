import * as THREE from 'three';
import {
  BUILDING_FLOORS,
  PODIUM_TOP_Y,
  FLOOR_HEIGHT,
  TARGET_LEAK_POS,
  TARGET_SLAB_Y,
  PipelineSectionId
} from './types';
import { ProceduralTextureSet } from './textures';

export interface FlowParticleTrack {
  axis: 'x' | 'y' | 'z';
  start: THREE.Vector3;
  end: THREE.Vector3;
  speed: number;
  floorIndex: number; // 0 = riser/roof, 1..6 = floor
  phaseOffset: number;
}

export interface SensorStripUnit {
  id: string;
  floor: number;
  isLeakTarget: boolean;
  stripMesh: THREE.Mesh;
  stripMaterial: THREE.MeshStandardMaterial;
  haloMesh: THREE.Mesh;
  haloMaterial: THREE.MeshBasicMaterial;
  wireCurve: THREE.CatmullRomCurve3;
  pulseOrb: THREE.Mesh;
  pulseOrbMat: THREE.MeshBasicMaterial;
  nodeLedMat: THREE.MeshStandardMaterial;
}

export interface PipeNetworkHandle {
  group: THREE.Group;
  riserGroup: THREE.Group;
  branchGroupsByFloor: Map<number, THREE.Group>;
  sensorsGroup: THREE.Group;
  sensorUnits: SensorStripUnit[];
  waterFlowInstanced: THREE.InstancedMesh;
  flowTracks: FlowParticleTrack[];
  waterStreamMaterials: THREE.MeshPhysicalMaterial[];
  floorPipeMaterials: Map<number, THREE.MeshStandardMaterial>;
  leakEffectsGroup: THREE.Group;
  dropletInstanced: THREE.InstancedMesh;
  puddleMesh: THREE.Mesh;
  puddleMat: THREE.MeshPhysicalMaterial;
  rippleA: THREE.Mesh;
  rippleAMat: THREE.MeshBasicMaterial;
  rippleB: THREE.Mesh;
  rippleBMat: THREE.MeshBasicMaterial;
  seepFilmMesh: THREE.Mesh;
  alertBeaconMesh: THREE.Mesh;
  alertBeaconMat: THREE.MeshBasicMaterial;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  updateSimulation: (
    elapsed: number,
    delta: number,
    options: {
      leakActive: boolean;
      sensorContacted: boolean;
      signalTravelling: boolean;
      showSensors: boolean;
      selectedFloor: number | null;
      activeSection: PipelineSectionId;
    }
  ) => void;
}

// Module-scoped scratch math objects for zero GC allocations in render loop
const _dummy = new THREE.Object3D();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();

function createTeardropGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = (t - 0.35) * 0.085;
    const r = Math.sin(t * Math.PI) * (1 - t * 0.5) * 0.032;
    pts.push(new THREE.Vector2(Math.max(0.0005, r), y));
  }
  const geo = new THREE.LatheGeometry(pts, 12);
  geo.computeVertexNormals();
  return geo;
}

export function buildPipeNetwork(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): PipeNetworkHandle {
  const group = new THREE.Group();
  const riserGroup = new THREE.Group();
  const sensorsGroup = new THREE.Group();
  const leakEffectsGroup = new THREE.Group();
  group.add(riserGroup, sensorsGroup, leakEffectsGroup);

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

  // --- Shared Engineering Materials ---
  const riserPipeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      map: textures.pvcPipeMap,
      roughness: 0.34,
      metalness: 0.52
    })
  );

  const fittingMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.32,
      metalness: 0.72
    })
  );

  const brassValveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.28,
      metalness: 0.82
    })
  );

  const redWheelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.42,
      metalness: 0.18
    })
  );

  const tankBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e3a5f,
      roughness: 0.44,
      metalness: 0.14
    })
  );

  const glassSleeveMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.06,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.78,
      ior: 1.49,
      thickness: 0.08,
      transparent: true,
      opacity: isSoftwareGl ? 0.34 : 0.9,
      depthWrite: false
    })
  );

  const clampMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.36,
      metalness: 0.68
    })
  );

  const espBoxMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.42,
      metalness: 0.25
    })
  );

  const espCoverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.38,
      metalness: 0.1
    })
  );

  const wireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.55,
      metalness: 0.15
    })
  );

  const waterStreamMaterials: THREE.MeshPhysicalMaterial[] = [];
  const createWaterStreamMat = () => {
    const mat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.22,
        roughness: 0.12,
        metalness: 0.05,
        transparent: true,
        opacity: 0.68
      })
    );
    waterStreamMaterials.push(mat);
    return mat;
  };

  // Helper: straight pipe run between two 3D points
  const addPipeRun = (
    parent: THREE.Object3D,
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    radius: number,
    mat: THREE.Material
  ) => {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    if (len < 0.001) return;
    const cyl = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(radius, radius, len, 16)),
      mat
    );
    cyl.position.copy(p1).add(p2).multiplyScalar(0.5);
    cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    cyl.castShadow = !isSoftwareGl;
    parent.add(cyl);
  };

  // Helper: curved 90-degree elbow using TubeGeometry
  const addElbow = (
    parent: THREE.Object3D,
    corner: THREE.Vector3,
    fromDir: THREE.Vector3,
    toDir: THREE.Vector3,
    bendRadius: number,
    pipeRadius: number,
    mat: THREE.Material
  ) => {
    const pStart = corner.clone().addScaledVector(fromDir, -bendRadius);
    const pEnd = corner.clone().addScaledVector(toDir, bendRadius);
    const curve = new THREE.QuadraticBezierCurve3(pStart, corner.clone(), pEnd);
    const elbowMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(curve, 12, pipeRadius * 1.15, 14, false)),
      mat
    );
    parent.add(elbowMesh);
  };

  // Helper: bolted pipe collar / flange
  const addFlange = (
    parent: THREE.Object3D,
    pos: THREE.Vector3,
    axis: 'x' | 'y' | 'z',
    outerR: number,
    mat: THREE.Material = fittingMetalMat
  ) => {
    const flange = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(outerR, outerR, 0.065, 18)),
      mat
    );
    flange.position.copy(pos);
    if (axis === 'x') flange.rotation.z = Math.PI / 2;
    if (axis === 'z') flange.rotation.x = Math.PI / 2;
    parent.add(flange);
  };

  // Helper: wall-mount clamp bracket anchoring pipe to utilityWall (z = 1.24)
  const addWallClamp = (parent: THREE.Object3D, x: number, y: number, z: number) => {
    const collar = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.068, 0.015, 8, 16)),
      clampMat
    );
    collar.position.set(x, y, z);
    collar.rotation.y = Math.PI / 2;
    parent.add(collar);

    const stem = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.04, 0.05, 0.14)),
      clampMat
    );
    stem.position.set(x, y, z - 0.08);
    parent.add(stem);
  };

  const flowTracks: FlowParticleTrack[] = [];

  // --- 1. Rooftop Gravity Tanks & Main Vertical Supply Riser ---
  const roofY = PODIUM_TOP_Y + BUILDING_FLOORS.length * FLOOR_HEIGHT; // 10.45
  const riserX = -1.65;
  const riserZ = 1.35;

  // Twin rooftop cylindrical water storage tanks on raised concrete saddles
  [-2.5, -0.8].forEach((tx) => {
    const saddle = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.25, 0.28, 1.25)),
      fittingMetalMat
    );
    saddle.position.set(tx, roofY + 0.36, 0.25);
    riserGroup.add(saddle);

    const tank = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.62, 0.62, 1.35, 24)),
      tankBodyMat
    );
    tank.position.set(tx, roofY + 1.15, 0.25);
    tank.castShadow = true;
    riserGroup.add(tank);

    const tankCap = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 16)),
      brassValveMat
    );
    tankCap.position.set(tx, roofY + 1.86, 0.25);
    riserGroup.add(tankCap);

    // Tank outlet drop into header manifold
    addPipeRun(
      riserGroup,
      new THREE.Vector3(tx, roofY + 0.55, 0.85),
      new THREE.Vector3(tx, roofY + 0.55, riserZ),
      0.065,
      riserPipeMat
    );
    addFlange(riserGroup, new THREE.Vector3(tx, roofY + 0.55, 1.12), 'z', 0.1, brassValveMat);
  });

  // Roof header connecting both tanks to vertical riser
  addPipeRun(
    riserGroup,
    new THREE.Vector3(-2.5, roofY + 0.55, riserZ),
    new THREE.Vector3(-0.8, roofY + 0.55, riserZ),
    0.075,
    riserPipeMat
  );

  // Red handwheel isolation valve at top of main riser
  const valveWheel = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.14, 0.024, 10, 20)),
    redWheelMat
  );
  valveWheel.position.set(riserX, roofY + 0.55, riserZ + 0.18);
  riserGroup.add(valveWheel);

  // Main Vertical Riser Pipe (y = roofY + 0.55 down to Floor 1)
  const riserBottomY = BUILDING_FLOORS[0].pipeCenterY - 0.15;
  addPipeRun(
    riserGroup,
    new THREE.Vector3(riserX, roofY + 0.55, riserZ),
    new THREE.Vector3(riserX, riserBottomY, riserZ),
    0.095,
    riserPipeMat
  );

  // Secondary Return/Washroom Stack on East Wing (x = 4.45)
  addPipeRun(
    riserGroup,
    new THREE.Vector3(4.45, BUILDING_FLOORS[5].pipeCenterY, -1.65),
    new THREE.Vector3(4.45, BUILDING_FLOORS[0].pipeCenterY - 0.35, -1.65),
    0.065,
    riserPipeMat
  );

  // Flow tracks down the main vertical riser
  flowTracks.push({
    axis: 'y',
    start: new THREE.Vector3(riserX, roofY + 0.45, riserZ),
    end: new THREE.Vector3(riserX, riserBottomY + 0.1, riserZ),
    speed: 0.42,
    floorIndex: 0,
    phaseOffset: 0.0
  });

  // --- 2. Floor-by-Floor Distribution Loops, Fittings, & Sensor Strips ---
  const branchGroupsByFloor = new Map<number, THREE.Group>();
  const floorPipeMaterials = new Map<number, THREE.MeshStandardMaterial>();
  const sensorUnits: SensorStripUnit[] = [];

  BUILDING_FLOORS.forEach((fl) => {
    const flGroup = new THREE.Group();
    group.add(flGroup);
    branchGroupsByFloor.set(fl.floor, flGroup);

    const branchMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        map: textures.pvcPipeMap,
        roughness: 0.32,
        metalness: 0.36
      })
    );
    floorPipeMaterials.set(fl.floor, branchMat);

    const py = fl.pipeCenterY;
    const isFloor3 = fl.floor === 3;

    // T-Junction connecting main vertical riser to floor branch
    addFlange(flGroup, new THREE.Vector3(riserX, py, riserZ), 'y', 0.145, fittingMetalMat);
    addFlange(flGroup, new THREE.Vector3(riserX + 0.12, py, riserZ), 'x', 0.11, fittingMetalMat);
    addFlange(flGroup, new THREE.Vector3(riserX - 0.12, py, riserZ), 'x', 0.11, fittingMetalMat);

    // West Wing Branch (x = -1.65 to -4.35 -> 90° elbow toward rear washrooms z = -1.65)
    addPipeRun(
      flGroup,
      new THREE.Vector3(riserX, py, riserZ),
      new THREE.Vector3(-4.15, py, riserZ),
      0.052,
      branchMat
    );
    addElbow(
      flGroup,
      new THREE.Vector3(-4.35, py, riserZ),
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 0, -1),
      0.2,
      0.052,
      fittingMetalMat
    );
    addPipeRun(
      flGroup,
      new THREE.Vector3(-4.35, py, riserZ - 0.2),
      new THREE.Vector3(-4.35, py, -1.65),
      0.05,
      branchMat
    );
    addWallClamp(flGroup, -2.95, py, riserZ);

    // East Corridor Branch (x = -1.65 to +4.45) with Transparent Cutaway Inspection Sleeve!
    const cutawayStartX = 0.05;
    const cutawayEndX = isFloor3 ? 1.55 : 1.05;

    // Pipe before transparent cutaway
    addPipeRun(
      flGroup,
      new THREE.Vector3(riserX, py, riserZ),
      new THREE.Vector3(cutawayStartX, py, riserZ),
      0.058,
      branchMat
    );
    // Transparent inspection window sleeve showing internal flowing water!
    addPipeRun(
      flGroup,
      new THREE.Vector3(cutawayStartX, py, riserZ),
      new THREE.Vector3(cutawayEndX, py, riserZ),
      0.062,
      glassSleeveMat
    );
    // Internal illuminated water stream inside cutaway
    const innerWaterMat = createWaterStreamMat();
    addPipeRun(
      flGroup,
      new THREE.Vector3(cutawayStartX, py, riserZ),
      new THREE.Vector3(cutawayEndX, py, riserZ),
      0.044,
      innerWaterMat
    );

    // Pipe after transparent cutaway
    addPipeRun(
      flGroup,
      new THREE.Vector3(cutawayEndX, py, riserZ),
      new THREE.Vector3(4.25, py, riserZ),
      0.058,
      branchMat
    );

    // Bolted flanges around cutaway & vulnerable Joint B (x = 1.15 on Floor 3)
    addFlange(flGroup, new THREE.Vector3(cutawayStartX, py, riserZ), 'x', 0.088);
    addFlange(flGroup, new THREE.Vector3(cutawayEndX, py, riserZ), 'x', 0.088);
    if (isFloor3) {
      // Primary Leak Target T-Junction B at x = 1.15 with vertical drinking cooler drop
      addFlange(flGroup, new THREE.Vector3(TARGET_LEAK_POS[0], py, riserZ), 'x', 0.095, fittingMetalMat);
      addPipeRun(
        flGroup,
        new THREE.Vector3(TARGET_LEAK_POS[0], py, riserZ),
        new THREE.Vector3(TARGET_LEAK_POS[0], py - 0.58, riserZ),
        0.036,
        branchMat
      );
    }

    // 90-degree East Elbow turning into East Washroom Core
    addElbow(
      flGroup,
      new THREE.Vector3(4.45, py, riserZ),
      new THREE.Vector3(-1, 0, 0),
      new THREE.Vector3(0, 0, -1),
      0.2,
      0.056,
      fittingMetalMat
    );
    addPipeRun(
      flGroup,
      new THREE.Vector3(4.45, py, riserZ - 0.2),
      new THREE.Vector3(4.45, py, -1.65),
      0.055,
      branchMat
    );

    addWallClamp(flGroup, -0.55, py, riserZ);
    addWallClamp(flGroup, 2.75, py, riserZ);

    // Flow tracks for East & West branches
    flowTracks.push({
      axis: 'x',
      start: new THREE.Vector3(riserX + 0.15, py, riserZ),
      end: new THREE.Vector3(4.3, py, riserZ),
      speed: isFloor3 ? 0.55 : 0.45,
      floorIndex: fl.floor,
      phaseOffset: fl.floor * 0.17
    });
    flowTracks.push({
      axis: 'x',
      start: new THREE.Vector3(riserX - 0.15, py, riserZ),
      end: new THREE.Vector3(-4.2, py, riserZ),
      speed: 0.4,
      floorIndex: fl.floor,
      phaseOffset: fl.floor * 0.23
    });

    // --- 3. Surface-Mounted SEEPORA Sensor Strips (Floors 2, 3, 4, 5) ---
    if (fl.floor >= 2 && fl.floor <= 5) {
      const stripX = isFloor3 ? TARGET_LEAK_POS[0] : 0.72;
      const stripLen = isFloor3 ? 0.48 : 0.36;
      const stripMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: textures.sensorDryMap,
          roughness: 0.35,
          metalness: 0.28,
          emissive: 0x000000,
          emissiveIntensity: 0.0,
          side: THREE.DoubleSide
        })
      );

      // Thin flexible external arc hugging the lower 6 o'clock pipe invert (thetaStart spans underside)
      const stripGeo = trackGeo(
        new THREE.CylinderGeometry(
          0.072,
          0.072,
          stripLen,
          20,
          1,
          true,
          Math.PI * 0.62,
          Math.PI * 0.76
        )
      );
      const stripMesh = new THREE.Mesh(stripGeo, stripMat);
      stripMesh.rotation.z = Math.PI / 2;
      stripMesh.position.set(stripX, py, riserZ);
      sensorsGroup.add(stripMesh);

      // Highlight halo ring around detected joint
      const haloMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xf97316,
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      const haloMesh = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.14, 0.015, 10, 28)),
        haloMat
      );
      haloMesh.position.set(stripX, py, riserZ);
      haloMesh.rotation.y = Math.PI / 2;
      sensorsGroup.add(haloMesh);

      // ESP8266 NodeMCU Junction Box mounted on corridor wall beside sensor
      const nodeX = stripX + 0.85;
      const nodeY = py + 0.18;
      const nodeZ = riserZ - 0.07;

      const espBox = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.24, 0.16, 0.08)),
        espBoxMat
      );
      espBox.position.set(nodeX, nodeY, nodeZ);
      sensorsGroup.add(espBox);

      const espFace = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.2, 0.12, 0.015)),
        espCoverMat
      );
      espFace.position.set(nodeX, nodeY, nodeZ + 0.042);
      sensorsGroup.add(espFace);

      const nodeLedMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x10b981,
          emissive: 0x10b981,
          emissiveIntensity: 0.6,
          roughness: 0.2
        })
      );
      const nodeLed = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.02, 10, 10)),
        nodeLedMat
      );
      nodeLed.position.set(nodeX + 0.06, nodeY + 0.03, nodeZ + 0.052);
      sensorsGroup.add(nodeLed);

      // Signal micro-wire from underside SEEPORA strip -> ESP8266 node
      const wireCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(stripX + stripLen * 0.42, py - 0.065, riserZ + 0.03),
        new THREE.Vector3(stripX + 0.45, py - 0.11, riserZ + 0.04),
        new THREE.Vector3(nodeX - 0.11, nodeY - 0.02, nodeZ + 0.04)
      ]);
      const wireMesh = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(wireCurve, 16, 0.008, 6, false)),
        wireMat
      );
      sensorsGroup.add(wireMesh);

      // Traveling signal pulse orb along micro-wire
      const pulseOrbMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0
        })
      );
      const pulseOrb = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.028, 12, 12)),
        pulseOrbMat
      );
      sensorsGroup.add(pulseOrb);

      sensorUnits.push({
        id: `SEEPORA-F${fl.floor}`,
        floor: fl.floor,
        isLeakTarget: isFloor3,
        stripMesh,
        stripMaterial: stripMat,
        haloMesh,
        haloMaterial: haloMat,
        wireCurve,
        pulseOrb,
        pulseOrbMat,
        nodeLedMat
      });
    }
  });

  // --- 4. Instanced Internal Water Flow Micro-Particles (Zero-Allocation 60fps Loop) ---
  const particlesPerTrack = 8;
  const totalParticles = flowTracks.length * particlesPerTrack;
  const flowSphereGeo = trackGeo(new THREE.SphereGeometry(0.022, 8, 8));
  const flowParticleMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.92
    })
  );
  const waterFlowInstanced = new THREE.InstancedMesh(
    flowSphereGeo,
    flowParticleMat,
    totalParticles
  );
  waterFlowInstanced.frustumCulled = false;
  group.add(waterFlowInstanced);

  // --- 5. Realistic Floor 3 Localized Leakage Visualization ---
  const leakX = TARGET_LEAK_POS[0];
  const leakY = TARGET_LEAK_POS[1];
  const leakZ = TARGET_LEAK_POS[2];

  // Wet seepage collar film around leaking flange
  const seepMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.25,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.72
    })
  );
  const seepFilmMesh = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.068, 0.018, 10, 20)),
    seepMat
  );
  seepFilmMesh.position.set(leakX, leakY, leakZ);
  seepFilmMesh.rotation.y = Math.PI / 2;
  leakEffectsGroup.add(seepFilmMesh);

  // Physics-inspired falling droplets (`InstancedMesh`)
  const dropletCount = 12;
  const dropGeo = trackGeo(createTeardropGeometry());
  const dropMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.18,
      roughness: 0.05,
      metalness: 0.02,
      transparent: true,
      opacity: 0.88
    })
  );
  const dropletInstanced = new THREE.InstancedMesh(dropGeo, dropMat, dropletCount);
  dropletInstanced.frustumCulled = false;
  leakEffectsGroup.add(dropletInstanced);

  // Water accumulation puddle on Floor 3 slab (y = TARGET_SLAB_Y + 0.015)
  const puddleMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      roughness: 0.04,
      metalness: 0.12,
      envMapIntensity: 1.5,
      transparent: true,
      opacity: 0.56
    })
  );
  const puddleMesh = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.42, 32)),
    puddleMat
  );
  puddleMesh.rotation.x = -Math.PI / 2;
  puddleMesh.position.set(leakX, TARGET_SLAB_Y + 0.016, leakZ);
  leakEffectsGroup.add(puddleMesh);

  // Expanding concentric splash ripple rings
  const rippleGeo = trackGeo(new THREE.RingGeometry(0.08, 0.11, 28));
  const rippleAMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  const rippleA = new THREE.Mesh(rippleGeo, rippleAMat);
  rippleA.rotation.x = -Math.PI / 2;
  rippleA.position.set(leakX, TARGET_SLAB_Y + 0.022, leakZ);
  leakEffectsGroup.add(rippleA);

  const rippleBMat = trackMat(rippleAMat.clone());
  const rippleB = new THREE.Mesh(rippleGeo, rippleBMat);
  rippleB.rotation.x = -Math.PI / 2;
  rippleB.position.set(leakX, TARGET_SLAB_Y + 0.024, leakZ);
  leakEffectsGroup.add(rippleB);

  // Subtle vertical detection location indicator beacon above Floor 3 Joint B
  const alertBeaconMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  const alertBeaconMesh = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.22, 0.25, 32)),
    alertBeaconMat
  );
  alertBeaconMesh.position.set(leakX, leakY, leakZ + 0.12);
  leakEffectsGroup.add(alertBeaconMesh);

  let puddleGrowth = 0;

  // --- 6. Continuous Simulation Tick ---
  const updateSimulation: PipeNetworkHandle['updateSimulation'] = (
    elapsed,
    delta,
    { leakActive, sensorContacted, signalTravelling, showSensors, selectedFloor, activeSection }
  ) => {
    // Visibility filtering by active section
    riserGroup.visible = activeSection === 'all' || activeSection === 'riser';
    sensorsGroup.visible =
      showSensors && (activeSection === 'all' || activeSection === 'sensors');

    branchGroupsByFloor.forEach((bGroup, flNum) => {
      bGroup.visible =
        activeSection === 'all' ||
        activeSection === 'branches' ||
        (selectedFloor !== null && selectedFloor === flNum);
    });

    // Floor & Leak branch material highlighting
    floorPipeMaterials.forEach((mat, flNum) => {
      const isSelected = selectedFloor === flNum;
      const isLeakingBranch = leakActive && flNum === 3;
      if (isLeakingBranch && sensorContacted) {
        mat.emissive.setHex(0xea580c);
        mat.emissiveIntensity = 0.26 + Math.sin(elapsed * 4.5) * 0.1;
      } else if (isSelected) {
        mat.emissive.setHex(0x0284c7);
        mat.emissiveIntensity = 0.32;
      } else {
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
    });

    // Update internal flowing water particles
    let idx = 0;
    for (let tIdx = 0; tIdx < flowTracks.length; tIdx++) {
      const tr = flowTracks[tIdx];
      const floorVisible =
        tr.floorIndex === 0
          ? riserGroup.visible
          : (branchGroupsByFloor.get(tr.floorIndex)?.visible ?? true);

      for (let p = 0; p < particlesPerTrack; p++) {
        if (!floorVisible) {
          _dummy.scale.setScalar(0.0001);
          _dummy.updateMatrix();
          waterFlowInstanced.setMatrixAt(idx++, _dummy.matrix);
          continue;
        }
        const prog = (elapsed * tr.speed + tr.phaseOffset + p / particlesPerTrack) % 1;
        _vecA.lerpVectors(tr.start, tr.end, prog);
        _dummy.position.copy(_vecA);
        const s = selectedFloor === null || selectedFloor === tr.floorIndex || tr.floorIndex === 0 ? 1.0 : 0.65;
        _dummy.scale.setScalar(s);
        _dummy.updateMatrix();
        waterFlowInstanced.setMatrixAt(idx++, _dummy.matrix);
      }
    }
    waterFlowInstanced.instanceMatrix.needsUpdate = true;

    // Update Sensor Strips & ESP8266 Telemetry Pulse
    sensorUnits.forEach((unit) => {
      if (unit.isLeakTarget && leakActive) {
        if (sensorContacted && signalTravelling) {
          unit.stripMaterial.map = textures.sensorAlertMap;
          unit.stripMaterial.emissive.setHex(0xef4444);
          unit.stripMaterial.emissiveIntensity = 0.45 + Math.sin(elapsed * 6) * 0.2;
          unit.haloMaterial.opacity = 0.65 + Math.sin(elapsed * 5) * 0.25;
          unit.haloMaterial.color.setHex(0xef4444);
          unit.haloMesh.scale.setScalar(1.0 + Math.sin(elapsed * 4.5) * 0.14);
          unit.nodeLedMat.color.setHex(0xef4444);
          unit.nodeLedMat.emissive.setHex(0xef4444);
          unit.nodeLedMat.emissiveIntensity = 1.4;

          // Signal packet traveling from sensor strip to ESP8266 box
          const pulseT = (elapsed * 1.4) % 1;
          unit.wireCurve.getPoint(pulseT, _vecB);
          unit.pulseOrb.position.copy(_vecB);
          unit.pulseOrbMat.color.setHex(0xf97316);
          unit.pulseOrbMat.opacity = 0.95;
        } else if (sensorContacted) {
          unit.stripMaterial.map = textures.sensorWetMap;
          unit.stripMaterial.emissive.setHex(0x0ea5e9);
          unit.stripMaterial.emissiveIntensity = 0.38;
          unit.haloMaterial.opacity = 0.45;
          unit.haloMaterial.color.setHex(0x0ea5e9);
          unit.haloMesh.scale.setScalar(1.0);
          unit.nodeLedMat.color.setHex(0xf59e0b);
          unit.nodeLedMat.emissive.setHex(0xf59e0b);
          unit.nodeLedMat.emissiveIntensity = 1.0;
          unit.pulseOrbMat.opacity = 0;
        } else {
          unit.stripMaterial.map = textures.sensorDryMap;
          unit.stripMaterial.emissive.setHex(0x000000);
          unit.stripMaterial.emissiveIntensity = 0;
          unit.haloMaterial.opacity = 0;
          unit.nodeLedMat.color.setHex(0x10b981);
          unit.nodeLedMat.emissive.setHex(0x10b981);
          unit.nodeLedMat.emissiveIntensity = 0.6;
          unit.pulseOrbMat.opacity = 0;
        }
      } else {
        unit.stripMaterial.map = textures.sensorDryMap;
        unit.stripMaterial.emissive.setHex(0x000000);
        unit.stripMaterial.emissiveIntensity = 0;
        unit.haloMaterial.opacity = 0;
        unit.nodeLedMat.color.setHex(0x10b981);
        unit.nodeLedMat.emissive.setHex(0x10b981);
        unit.nodeLedMat.emissiveIntensity = 0.55;
        unit.pulseOrbMat.opacity = 0;
      }
    });

    // Update Leak Droplets, Slab Puddle, Ripples & Alert Beacon
    leakEffectsGroup.visible = leakActive;
    if (leakActive) {
      puddleGrowth = Math.min(1, puddleGrowth + delta * 0.45);
      puddleMesh.scale.setScalar(0.35 + puddleGrowth * 0.85);
      puddleMat.opacity = 0.2 + puddleGrowth * 0.44;

      const fallSpan = leakY - 0.08 - (TARGET_SLAB_Y + 0.02); // ~1.10m drop
      for (let d = 0; d < dropletCount; d++) {
        const t = (elapsed * 1.15 + d / dropletCount) % 1;
        // Brief surface cling on bottom of pipe (t < 0.2), then gravity acceleration (t >= 0.2)
        if (t < 0.2) {
          const cling = t / 0.2;
          _dummy.position.set(
            leakX + Math.sin(d * 2.1) * 0.04,
            leakY - 0.055 - cling * 0.035,
            leakZ + Math.cos(d * 1.7) * 0.02
          );
          _dummy.scale.setScalar(0.6 + cling * 0.55);
        } else {
          const fallT = (t - 0.2) / 0.8;
          const yPos = leakY - 0.09 - fallT * fallT * fallSpan;
          _dummy.position.set(
            leakX + Math.sin(d * 2.1) * 0.035,
            yPos,
            leakZ + Math.cos(d * 1.7) * 0.018
          );
          _dummy.scale.set(0.85, 1.15, 0.85);
        }
        _dummy.updateMatrix();
        dropletInstanced.setMatrixAt(d, _dummy.matrix);
      }
      dropletInstanced.instanceMatrix.needsUpdate = true;

      // Concentric splash ripples
      const rA = (elapsed * 0.9) % 1;
      rippleA.scale.setScalar(0.6 + rA * 3.4);
      rippleAMat.opacity = (1 - rA) * 0.72 * puddleGrowth;

      const rB = (elapsed * 0.9 + 0.5) % 1;
      rippleB.scale.setScalar(0.6 + rB * 3.4);
      rippleBMat.opacity = (1 - rB) * 0.72 * puddleGrowth;

      if (sensorContacted && signalTravelling) {
        const pulse = (elapsed * 1.5) % 1;
        alertBeaconMesh.scale.setScalar(0.85 + pulse * 1.45);
        alertBeaconMat.opacity = (1 - pulse) * 0.85;
      } else {
        alertBeaconMat.opacity = 0;
      }
    } else {
      puddleGrowth = Math.max(0, puddleGrowth - delta * 1.2);
      alertBeaconMat.opacity = 0;
    }
  };

  return {
    group,
    riserGroup,
    branchGroupsByFloor,
    sensorsGroup,
    sensorUnits,
    waterFlowInstanced,
    flowTracks,
    waterStreamMaterials,
    floorPipeMaterials,
    leakEffectsGroup,
    dropletInstanced,
    puddleMesh,
    puddleMat,
    rippleA,
    rippleAMat,
    rippleB,
    rippleBMat,
    seepFilmMesh,
    alertBeaconMesh,
    alertBeaconMat,
    geometries,
    materials,
    updateSimulation
  };
}
