import * as THREE from 'three';
import { BUILDING_FLOORS, FLOOR_HEIGHT, PODIUM_TOP_Y } from './types';
import { ProceduralTextureSet } from './textures';

export interface RoadVehicle {
  group: THREE.Group;
  speed: number;
  laneZ: number;
  baseY: number;
  dir: 1 | -1;
  phase: number;
}

export interface NabannaBuildingHandle {
  group: THREE.Group;
  exteriorGlassMat: THREE.MeshPhysicalMaterial;
  exteriorSpandrelMat: THREE.MeshStandardMaterial;
  nabannaFacadeMat: THREE.MeshStandardMaterial;
  nabannaSkyBlueMat: THREE.MeshStandardMaterial;
  nabannaRoyalBlueMat: THREE.MeshStandardMaterial;
  sideGlassMat: THREE.MeshPhysicalMaterial;
  slabMat: THREE.MeshStandardMaterial;
  utilityWallMat: THREE.MeshStandardMaterial;
  interiorPartitionMat: THREE.MeshStandardMaterial;
  pierXrayMat: THREE.MeshStandardMaterial;
  xrayEdgeMat: THREE.LineBasicMaterial;
  floorHighlightMats: THREE.MeshStandardMaterial[];
  floorCeilingLights: THREE.MeshStandardMaterial[];
  updateEnvironment: (elapsed: number) => void;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
}

export function buildNabannaBuilding(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): NabannaBuildingHandle {
  const group = new THREE.Group();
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

  // --- Shared PBR Materials ---
  const groundMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.plazaTileMap,
      roughness: 0.9,
      metalness: 0.02
    })
  );

  const asphaltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.asphaltRoadMap,
      roughness: 0.9,
      metalness: 0.04
    })
  );

  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe7e4dc,
      map: textures.concreteAlbedo,
      bumpMap: textures.concreteBump,
      bumpScale: 0.014,
      roughness: 0.82,
      metalness: 0.03
    })
  );

  const darkConcreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b485c,
      map: textures.concreteAlbedo,
      roughness: 0.84,
      metalness: 0.06
    })
  );

  const metalPoleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.3,
      metalness: 0.78
    })
  );

  // Exterior structural materials that smoothly turn translucent in Pipe X-Ray mode
  const pierXrayMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xebe9e4,
      map: textures.concreteAlbedo,
      bumpMap: textures.concreteBump,
      bumpScale: 0.012,
      roughness: 0.8,
      metalness: 0.03,
      transparent: true,
      opacity: 1.0
    })
  );

  const nabannaFacadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.nabannaFacadeMap,
      roughness: 0.76,
      metalness: 0.05,
      transparent: true,
      opacity: 1.0
    })
  );

  const nabannaSkyBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2c8fd1,
      map: textures.concreteAlbedo,
      roughness: 0.56,
      metalness: 0.08,
      transparent: true,
      opacity: 1.0
    })
  );

  const nabannaRoyalBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2446a8,
      roughness: 0.48,
      metalness: 0.14,
      transparent: true,
      opacity: 1.0
    })
  );

  const slabMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc2d5e6,
      map: textures.concreteAlbedo,
      roughness: 0.74,
      metalness: 0.05,
      transparent: true,
      opacity: 1.0
    })
  );

  const aluminumMullionMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.3,
      metalness: 0.75,
      transparent: true,
      opacity: 1.0
    })
  );

  const exteriorGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x166d8e,
      map: textures.curtainGlassMap,
      roughness: 0.12,
      metalness: 0.12,
      envMapIntensity: 0.9,
      clearcoat: isSoftwareGl ? 0 : 0.6,
      clearcoatRoughness: 0.1,
      transparent: true,
      opacity: 0.78,
      depthWrite: true
    })
  );

  const exteriorSpandrelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeae7e0,
      map: textures.concreteAlbedo,
      roughness: 0.8,
      metalness: 0.03,
      transparent: true,
      opacity: 1.0
    })
  );

  const sideGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1b8ab0,
      map: textures.curtainGlassMap,
      roughness: 0.12,
      metalness: 0.12,
      envMapIntensity: 0.85,
      transparent: true,
      opacity: 0.62,
      depthWrite: false
    })
  );

  const interiorPartitionMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd6d2c7,
      roughness: 0.6,
      metalness: 0.08,
      transparent: true,
      opacity: 0.55
    })
  );

  const utilityWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb8c4d0,
      map: textures.concreteAlbedo,
      roughness: 0.78,
      metalness: 0.05,
      transparent: true,
      opacity: 1.0
    })
  );

  const xrayEdgeMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.0
    })
  );

  // --- 1. Grounds, Multi-Lane Asphalt Roads, Barriers & Nabanna Diamond Flyover ---
  const groundPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(110, 110)), groundMat);
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.receiveShadow = true;
  group.add(groundPlane);

  // Main Foreground Asphalt Highway (East-West corridor along z = +9.4)
  const mainRoad = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(110, 6.2)), asphaltMat);
  mainRoad.rotation.x = -Math.PI / 2;
  mainRoad.position.set(0, 0.018, 9.4);
  mainRoad.receiveShadow = true;
  group.add(mainRoad);

  // Secondary Campus Side Road (North-South at x = -12.6)
  const sideRoad = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.4, 90)), asphaltMat);
  sideRoad.rotation.x = -Math.PI / 2;
  sideRoad.position.set(-12.6, 0.014, 0);
  sideRoad.rotation.z = Math.PI / 2;
  // Wait: rotate plane along Z properly: use BoxGeometry thin slab or orient UVs
  sideRoad.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  sideRoad.position.set(-12.6, 0.015, 0);
  sideRoad.receiveShadow = true;
  group.add(sideRoad);

  // Concrete Kerbs & Roadside Median Guardrails along main highway
  const kerbGeo = trackGeo(new THREE.BoxGeometry(64, 0.18, 0.35));
  [6.25, 12.55].forEach((kz) => {
    const kerb = new THREE.Mesh(kerbGeo, concreteMat);
    kerb.position.set(0, 0.09, kz);
    kerb.receiveShadow = true;
    group.add(kerb);
  });

  // Metallic Crash Guardrail on outer highway divider
  const railPostGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.55, 0.08));
  const railBeamGeo = trackGeo(new THREE.BoxGeometry(56, 0.14, 0.06));
  const beam = new THREE.Mesh(railBeamGeo, metalPoleMat);
  beam.position.set(0, 0.42, 6.32);
  group.add(beam);
  for (let rx = -24; rx <= 24; rx += 3) {
    const post = new THREE.Mesh(railPostGeo, darkConcreteMat);
    post.position.set(rx, 0.27, 6.32);
    group.add(post);
  }

  // Signature Blue-and-White Diamond Flyover Ramp (sweeping across z = +6.9 in front of trees/building, matching photo!)
  const flyoverY = 1.85;
  const flyoverDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(68, 0.28, 3.1)),
    darkConcreteMat
  );
  flyoverDeck.position.set(0, flyoverY, 7.6);
  flyoverDeck.castShadow = true;
  flyoverDeck.receiveShadow = true;
  group.add(flyoverDeck);

  const flyoverRoadTop = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(68, 2.75)),
    asphaltMat
  );
  flyoverRoadTop.rotation.x = -Math.PI / 2;
  flyoverRoadTop.position.set(0, flyoverY + 0.145, 7.6);
  flyoverRoadTop.receiveShadow = true;
  group.add(flyoverRoadTop);

  // Blue & white diamond-patterned parapet walls on both edges of the flyover
  const diamondMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.flyoverDiamondMap,
      roughness: 0.62,
      metalness: 0.08
    })
  );
  const parapetGeo = trackGeo(new THREE.BoxGeometry(68, 0.68, 0.16));
  [7.6 + 1.48, 7.6 - 1.48].forEach((pz) => {
    const pWall = new THREE.Mesh(parapetGeo, diamondMat);
    pWall.position.set(0, flyoverY + 0.46, pz);
    pWall.castShadow = true;
    group.add(pWall);
  });

  // Concrete Flyover Support Piers
  const flyPierGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.44, flyoverY, 12));
  [-18, -11, -4, 4, 11, 18].forEach((px) => {
    const fPier = new THREE.Mesh(flyPierGeo, concreteMat);
    fPier.position.set(px, flyoverY / 2, 7.6);
    fPier.castShadow = true;
    fPier.receiveShadow = true;
    group.add(fPier);
  });

  // High-Mast Street Lamps along road & flyover
  const lampPoleGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.08, 4.6, 8));
  const lampHeadGeo = trackGeo(new THREE.BoxGeometry(0.45, 0.1, 0.22));
  const lampGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfef08a,
      emissiveIntensity: 0.8
    })
  );
  [-14, -6.5, 6.5, 14].forEach((lx) => {
    const pole = new THREE.Mesh(lampPoleGeo, metalPoleMat);
    pole.position.set(lx, 2.3, 6.05);
    group.add(pole);

    const head = new THREE.Mesh(lampHeadGeo, lampGlowMat);
    head.position.set(lx, 4.55, 6.35);
    group.add(head);
  });

  // --- 2. Animated Road & Flyover Vehicles (Low-Poly Realistic Silhouettes) ---
  const vehicles: RoadVehicle[] = [];
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 12));
  const wheelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 }));
  const windshieldMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.15, metalness: 0.4 })
  );

  const createVehicle = (
    type: 'bus' | 'sedan' | 'van',
    bodyHex: number,
    laneZ: number,
    baseY: number,
    speed: number,
    dir: 1 | -1,
    phase: number
  ) => {
    const vGroup = new THREE.Group();
    const bMat = trackMat(
      new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.36, metalness: 0.28 })
    );

    if (type === 'bus') {
      const hull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.35, 0.85, 0.82)), bMat);
      hull.position.y = 0.56;
      hull.castShadow = !isSoftwareGl;
      vGroup.add(hull);

      const stripe = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.37, 0.14, 0.83)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45 }))
      );
      stripe.position.y = 0.94;
      vGroup.add(stripe);

      const glassBand = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.2, 0.32, 0.84)),
        windshieldMat
      );
      glassBand.position.y = 0.68;
      vGroup.add(glassBand);
    } else if (type === 'van') {
      const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.38, 0.56, 0.68)), bMat);
      body.position.y = 0.42;
      body.castShadow = !isSoftwareGl;
      vGroup.add(body);

      const glass = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.22, 0.22, 0.7)),
        windshieldMat
      );
      glass.position.y = 0.52;
      vGroup.add(glass);
    } else {
      const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.35, 0.3, 0.66)), bMat);
      chassis.position.y = 0.28;
      chassis.castShadow = !isSoftwareGl;
      vGroup.add(chassis);

      const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.24, 0.6)), bMat);
      cabin.position.set(-0.06, 0.52, 0);
      vGroup.add(cabin);

      const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.78, 0.18, 0.61)), windshieldMat);
      win.position.set(-0.06, 0.52, 0);
      vGroup.add(win);
    }

    const wx = type === 'bus' ? 0.75 : 0.42;
    [
      [-wx, 0.18, 0.34],
      [wx, 0.18, 0.34],
      [-wx, 0.18, -0.34],
      [wx, 0.18, -0.34]
    ].forEach(([x, y, z]) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.x = Math.PI / 2;
      w.position.set(x, y, z);
      vGroup.add(w);
    });

    if (dir === -1) vGroup.rotation.y = Math.PI;
    vGroup.position.set(0, baseY, laneZ);
    group.add(vGroup);
    vehicles.push({ group: vGroup, speed, laneZ, baseY, dir, phase });
  };

  // Vehicles along main foreground road & elevated flyover
  createVehicle('bus', 0xea8c00, 10.6, 0.02, 2.2, 1, 0.1);
  createVehicle('van', 0x172554, 11.4, 0.02, 3.1, 1, 0.55);
  createVehicle('sedan', 0xb91c1c, 8.2, 0.02, 2.8, -1, 0.3);
  createVehicle('sedan', 0xcbd5e1, flyoverY + 0.14, flyoverY + 0.14, 3.4, 1, 0.72);
  // Fix laneZ on flyover sedan:
  vehicles[vehicles.length - 1].laneZ = 7.6;
  vehicles[vehicles.length - 1].group.position.z = 7.6;

  // --- 3. Crisp Low-Poly Lush Multi-Cluster Trees (Matching Target Render) ---
  const barkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x4f301e, roughness: 0.9, metalness: 0.02, flatShading: true })
  );
  const leafPalette = [
    trackMat(new THREE.MeshStandardMaterial({ color: 0x3b8622, roughness: 0.85, metalness: 0.02, flatShading: true })),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x52a32e, roughness: 0.84, metalness: 0.02, flatShading: true })),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x70b838, roughness: 0.84, metalness: 0.02, flatShading: true }))
  ];

  const trunkBaseGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.2, 1.5, 9));
  const branchGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.09, 1.05, 7));
  const foliageGeo = trackGeo(new THREE.IcosahedronGeometry(0.62, 1));

  const addRealisticTree = (tx: number, tz: number, scale: number, seed: number) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, 0, tz);
    tGroup.scale.setScalar(scale);

    // Tapered main trunk
    const trunk = new THREE.Mesh(trunkBaseGeo, barkMat);
    trunk.position.y = 0.72;
    trunk.castShadow = !isSoftwareGl;
    trunk.receiveShadow = true;
    tGroup.add(trunk);

    // 3 spreading organic limbs + layered multi-cluster leaf crown
    const branchAngles = [
      [0.45, 0.4, 0.25],
      [-0.4, 2.5, -0.3],
      [0.35, 4.4, 0.35]
    ];
    branchAngles.forEach(([rz, ry, rx], bIdx) => {
      const limb = new THREE.Mesh(branchGeo, barkMat);
      limb.position.set(Math.sin(ry) * 0.22, 1.48, Math.cos(ry) * 0.22);
      limb.rotation.set(rx, ry, rz);
      limb.castShadow = !isSoftwareGl;
      tGroup.add(limb);

      const leafCluster = new THREE.Mesh(
        foliageGeo,
        leafPalette[(seed + bIdx) % leafPalette.length]
      );
      leafCluster.position.set(Math.sin(ry) * 0.56, 2.02 + (bIdx % 2) * 0.16, Math.cos(ry) * 0.56);
      leafCluster.scale.set(1.05, 0.82, 0.96);
      leafCluster.castShadow = !isSoftwareGl;
      leafCluster.receiveShadow = true;
      tGroup.add(leafCluster);
    });

    // Upper & outer lush canopy puffs
    const canopyOffsets: [number, number, number, number][] = [
      [0, 2.48, 0, 1.12],
      [-0.42, 2.24, 0.28, 0.84],
      [0.44, 2.18, -0.25, 0.88],
      [0.12, 2.34, 0.42, 0.76]
    ];
    canopyOffsets.forEach(([ox, oy, oz, cs], cIdx) => {
      const puff = new THREE.Mesh(
        foliageGeo,
        leafPalette[(seed + cIdx + 1) % leafPalette.length]
      );
      puff.position.set(ox, oy, oz);
      puff.scale.set(cs, cs * 0.84, cs);
      puff.castShadow = !isSoftwareGl;
      puff.receiveShadow = true;
      tGroup.add(puff);
    });

    group.add(tGroup);
  };

  // Signature large spreading foreground tree on left-center plaza (just like Nabanna photo!) + campus perimeter trees
  addRealisticTree(-3.4, 5.15, 1.38, 1);
  addRealisticTree(-4.9, 4.95, 1.15, 2);
  addRealisticTree(-8.4, 4.8, 1.12, 0);
  addRealisticTree(8.2, 4.9, 1.18, 1);
  addRealisticTree(9.6, 2.2, 1.05, 2);
  addRealisticTree(-9.6, 1.2, 1.08, 0);
  addRealisticTree(-7.8, -5.4, 1.16, 1);
  addRealisticTree(7.8, -5.4, 1.1, 2);
  addRealisticTree(11.4, 5.2, 0.96, 0);
  addRealisticTree(-10.4, 5.4, 1.02, 2);

  // Soft building contact shadow base
  const contactShadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(20, 14)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: textures.contactShadowMap,
        transparent: true,
        depthWrite: false,
        opacity: 0.48
      })
    )
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.025, 0.4);
  group.add(contactShadow);

  // Granite Podium Plinth & Entrance Steps
  const podium = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(14.8, PODIUM_TOP_Y, 9.0)),
    darkConcreteMat
  );
  podium.position.set(0, PODIUM_TOP_Y / 2, 0.35);
  podium.castShadow = true;
  podium.receiveShadow = true;
  group.add(podium);

  for (let s = 0; s < 4; s++) {
    const stepH = (PODIUM_TOP_Y / 4) * (4 - s);
    const stepMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.2 + s * 0.32, stepH, 0.5)),
      concreteMat
    );
    stepMesh.position.set(0, stepH / 2, 4.85 + s * 0.5);
    stepMesh.receiveShadow = true;
    group.add(stepMesh);
  }

  // --- 4. Nabanna Multi-Storey Architectural Tower (Authentic Photo Silhouette!) ---
  const bWidth = 11.6;
  const bDepth = 6.8;
  const totalHeight = BUILDING_FLOORS.length * FLOOR_HEIGHT; // 9.9
  const midY = PODIUM_TOP_Y + totalHeight / 2;
  const roofY = PODIUM_TOP_Y + totalHeight; // 10.45

  // Crisp White Vertical Wing Towers & Corner Piers
  const pierGeo = trackGeo(new THREE.BoxGeometry(0.92, totalHeight + 0.95, 1.08));
  [
    [-5.55, 3.15],
    [5.55, 3.15],
    [-5.55, -3.15],
    [5.55, -3.15]
  ].forEach(([px, pz]) => {
    const pier = new THREE.Mesh(pierGeo, pierXrayMat);
    pier.position.set(px, midY + 0.45, pz);
    pier.castShadow = true;
    pier.receiveShadow = true;
    group.add(pier);
  });

  // Royal Blue Upper Corner Crown Accents (matching photo!)
  const cornerCrownGeo = trackGeo(new THREE.BoxGeometry(1.15, 1.35, 1.15));
  [-5.25, 5.25].forEach((cx) => {
    const crownBox = new THREE.Mesh(cornerCrownGeo, nabannaRoyalBlueMat);
    crownBox.position.set(cx, roofY - 0.15, 3.18);
    crownBox.castShadow = true;
    group.add(crownBox);
  });

  // Nabanna Signature Pale Sky-Blue Vertical Projecting Bays flanking center atrium (matching photo!)
  const skyTowerGeo = trackGeo(new THREE.BoxGeometry(0.95, totalHeight + 1.05, 0.65));
  [-2.15, 2.15].forEach((bx) => {
    const skyBay = new THREE.Mesh(skyTowerGeo, nabannaSkyBlueMat);
    skyBay.position.set(bx, midY + 0.52, 3.45);
    skyBay.castShadow = true;
    skyBay.receiveShadow = true;
    group.add(skyBay);
  });

  // Nabanna Central Deep Royal-Blue Vertical Spine & Recessed Glazing Core
  const centerRoyalSpine = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.45, totalHeight + 0.85, 0.35)),
    nabannaRoyalBlueMat
  );
  centerRoyalSpine.position.set(0, midY + 0.42, 3.12);
  group.add(centerRoyalSpine);

  const centerGlassSlot = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.05, totalHeight + 0.6, 0.12)),
    exteriorGlassMat
  );
  centerGlassSlot.position.set(0, midY + 0.32, 3.34);
  group.add(centerGlassSlot);

  // Projecting White Balcony Ledges on Central Bays (just like Nabanna photo!)
  [PODIUM_TOP_Y + FLOOR_HEIGHT * 3.1, PODIUM_TOP_Y + FLOOR_HEIGHT * 4.8].forEach((by) => {
    const balc = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.8, 0.14, 0.6)),
      pierXrayMat
    );
    balc.position.set(-1.1, by, 3.55);
    group.add(balc);
  });

  // Grand Administrative Entrance Portico Canopy & Columns
  const porticoCanopy = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.9, 0.3, 2.0)),
    exteriorSpandrelMat
  );
  porticoCanopy.position.set(0, PODIUM_TOP_Y + FLOOR_HEIGHT * 1.35, 4.15);
  porticoCanopy.castShadow = true;
  group.add(porticoCanopy);

  const porticoColGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.18, FLOOR_HEIGHT * 1.35, 14));
  [-1.85, 1.85].forEach((cx) => {
    const col = new THREE.Mesh(porticoColGeo, pierXrayMat);
    col.position.set(cx, PODIUM_TOP_Y + (FLOOR_HEIGHT * 1.35) / 2, 4.85);
    col.castShadow = true;
    group.add(col);
  });

  // Rear & Side Facade Envelopes (White Concrete + Punched Window Bands)
  const rearWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(bWidth - 0.8, totalHeight, 0.3)),
    pierXrayMat
  );
  rearWall.position.set(0, midY, -bDepth / 2 + 0.15);
  rearWall.receiveShadow = true;
  rearWall.castShadow = true;
  group.add(rearWall);

  [-bWidth / 2 + 0.12, bWidth / 2 - 0.12].forEach((sx) => {
    const sideWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.18, totalHeight, bDepth - 1.1)),
      sideGlassMat
    );
    sideWall.position.set(sx, midY, 0);
    group.add(sideWall);
  });

  // Central Interior Plumbing & Utility Wall (at z = +1.12 so pipes at z = +1.35 sit cleanly in front!)
  const utilityWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(9.6, totalHeight, 0.24)),
    utilityWallMat
  );
  utilityWall.position.set(0, midY, 1.12);
  utilityWall.receiveShadow = true;
  group.add(utilityWall);

  const coreShaft = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.3, totalHeight + 1.15, 2.1)),
    darkConcreteMat
  );
  coreShaft.position.set(-2.4, midY + 0.55, -0.35);
  coreShaft.receiveShadow = true;
  group.add(coreShaft);

  // --- 5. Floor Slabs, Columns, Lights & Authentic Nabanna Punched-Window Facade ---
  const floorHighlightMats: THREE.MeshStandardMaterial[] = [];
  const floorCeilingLights: THREE.MeshStandardMaterial[] = [];

  const slabGeo = trackGeo(new THREE.BoxGeometry(bWidth - 0.25, 0.18, bDepth - 0.15));
  const slabEdgesGeo = trackGeo(new THREE.EdgesGeometry(slabGeo));
  const frontFacadeBayGeo = trackGeo(
    new THREE.BoxGeometry(bWidth - 1.05, FLOOR_HEIGHT - 0.08, 0.1)
  );
  const colGeo = trackGeo(new THREE.BoxGeometry(0.26, FLOOR_HEIGHT - 0.18, 0.26));
  const ceilingLightGeo = trackGeo(new THREE.BoxGeometry(7.8, 0.04, 0.32));
  const floorBandGeo = trackGeo(new THREE.BoxGeometry(bWidth - 0.4, 0.07, 0.26));

  BUILDING_FLOORS.forEach((fl) => {
    const slab = new THREE.Mesh(slabGeo, slabMat);
    slab.position.set(0, fl.slabTopY - 0.09, 0);
    slab.receiveShadow = true;
    slab.castShadow = true;
    group.add(slab);

    const slabEdges = new THREE.LineSegments(slabEdgesGeo, xrayEdgeMat);
    slabEdges.position.copy(slab.position);
    group.add(slabEdges);

    const hlMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        emissive: 0x0284c7,
        emissiveIntensity: 0.0,
        roughness: 0.3,
        metalness: 0.2,
        transparent: true,
        opacity: 0.0
      })
    );
    floorHighlightMats.push(hlMat);
    const hlBand = new THREE.Mesh(floorBandGeo, hlMat);
    hlBand.position.set(0, fl.slabTopY - 0.08, bDepth / 2 + 0.04);
    group.add(hlBand);

    [-4.3, -1.2, 1.85, 4.35].forEach((cx) => {
      const colFront = new THREE.Mesh(colGeo, concreteMat);
      colFront.position.set(cx, fl.slabTopY + (FLOOR_HEIGHT - 0.18) / 2, 2.75);
      colFront.castShadow = true;
      colFront.receiveShadow = true;
      group.add(colFront);
    });

    [-2.75, 0.35, 3.15].forEach((px) => {
      const partition = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.06, FLOOR_HEIGHT - 0.24, 1.4)),
        interiorPartitionMat
      );
      partition.position.set(px, fl.slabTopY + (FLOOR_HEIGHT - 0.24) / 2, 0.15);
      group.add(partition);
    });

    const ceilMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        emissive: 0xbae6fd,
        emissiveIntensity: 0.14,
        roughness: 0.45
      })
    );
    floorCeilingLights.push(ceilMat);
    const lightStrip = new THREE.Mesh(ceilingLightGeo, ceilMat);
    lightStrip.position.set(0, fl.slabTopY + FLOOR_HEIGHT - 0.21, 2.0);
    group.add(lightStrip);

    // Authentic Nabanna White Facade Bay with horizontal dark ribbon windows
    const facadeBay = new THREE.Mesh(frontFacadeBayGeo, nabannaFacadeMat);
    facadeBay.position.set(0, fl.slabTopY + FLOOR_HEIGHT / 2, bDepth / 2 - 0.06);
    facadeBay.castShadow = true;
    group.add(facadeBay);
  });

  // Vertical dark architectural corner strips (matching photo edges)
  const sideAccentGeo = trackGeo(new THREE.BoxGeometry(0.14, totalHeight + 0.4, 0.22));
  [-4.95, 4.95].forEach((mx) => {
    const accent = new THREE.Mesh(sideAccentGeo, nabannaRoyalBlueMat);
    accent.position.set(mx, midY + 0.15, bDepth / 2 - 0.01);
    group.add(accent);
  });

  // --- 6. Rooftop Parapet Portals, "নবান্ন" Signboard & Indian Flag ---
  const roofSlabGeo = trackGeo(new THREE.BoxGeometry(bWidth, 0.24, bDepth + 0.2));
  const roofSlab = new THREE.Mesh(roofSlabGeo, slabMat);
  roofSlab.position.set(0, roofY + 0.12, 0);
  roofSlab.castShadow = true;
  roofSlab.receiveShadow = true;
  group.add(roofSlab);

  const roofEdges = new THREE.LineSegments(trackGeo(new THREE.EdgesGeometry(roofSlabGeo)), xrayEdgeMat);
  roofEdges.position.copy(roofSlab.position);
  group.add(roofEdges);

  // Left & Right White Rooftop Open Portal Frames (matching photo corners!)
  [-4.4, 4.4].forEach((rx) => {
    const portalTop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.1, 0.22, 1.4)),
      pierXrayMat
    );
    portalTop.position.set(rx, roofY + 1.35, 2.55);
    group.add(portalTop);
    [-0.9, 0.9].forEach((ox) => {
      const pLeg = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.24, 1.15, 0.28)),
        pierXrayMat
      );
      pLeg.position.set(rx + ox, roofY + 0.72, 3.05);
      group.add(pLeg);
    });
  });

  // Bengali "নবান্ন" Crown Signboard at Center Roof
  const signMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.nabannaSignMap,
      roughness: 0.45,
      metalness: 0.12,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.06,
      transparent: true,
      opacity: 1.0
    })
  );
  const signMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.45, 0.78, 0.14)),
    signMat
  );
  signMesh.position.set(0, roofY + 0.92, 3.25);
  group.add(signMesh);

  // Flagpole & Waving Indian National Flag on Roof Center
  const flagpole = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.03, 0.04, 1.75, 8)),
    metalPoleMat
  );
  flagpole.position.set(0, roofY + 2.05, 2.6);
  group.add(flagpole);

  const flagGeo = trackGeo(new THREE.PlaneGeometry(0.85, 0.54, 8, 4));
  const flagMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.indianFlagMap,
      side: THREE.DoubleSide,
      roughness: 0.6
    })
  );
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.position.set(0.44, roofY + 2.62, 2.6);
  group.add(flagMesh);

  const flagBasePos = flagGeo.attributes.position.array.slice() as Float32Array;

  // --- 7. Animate Road Vehicles & Rooftop Flag ---
  const updateEnvironment = (elapsed: number) => {
    const span = 52;
    vehicles.forEach((v) => {
      const progress = (elapsed * (v.speed / span) + v.phase) % 1;
      const x =
        v.dir === 1 ? -span / 2 + progress * span : span / 2 - progress * span;
      v.group.position.x = x;
    });

    // Subtle sinusoidal cloth wave on rooftop flag
    const posAttr = flagGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const bx = flagBasePos[i * 3];
      const by = flagBasePos[i * 3 + 1];
      const factor = (bx + 0.425) / 0.85; // anchored on left edge at flagpole
      const waveZ = Math.sin(elapsed * 5.2 - bx * 6.5 + by * 2.0) * 0.065 * factor;
      posAttr.setZ(i, waveZ);
    }
    posAttr.needsUpdate = true;
    flagGeo.computeVertexNormals();
  };

  return {
    group,
    exteriorGlassMat,
    exteriorSpandrelMat,
    nabannaFacadeMat,
    nabannaSkyBlueMat,
    nabannaRoyalBlueMat,
    sideGlassMat,
    slabMat,
    utilityWallMat,
    interiorPartitionMat,
    pierXrayMat,
    xrayEdgeMat,
    floorHighlightMats,
    floorCeilingLights,
    updateEnvironment,
    geometries,
    materials
  };
}
