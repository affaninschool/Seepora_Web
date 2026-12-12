import * as THREE from 'three';
import { BUILDING_FLOORS, FLOOR_HEIGHT, PODIUM_TOP_Y } from './types';
import { ProceduralTextureSet } from './textures';

export interface NabannaBuildingHandle {
  group: THREE.Group;
  exteriorGlassMat: THREE.MeshPhysicalMaterial;
  exteriorSpandrelMat: THREE.MeshStandardMaterial;
  sideGlassMat: THREE.MeshPhysicalMaterial;
  slabMat: THREE.MeshStandardMaterial;
  utilityWallMat: THREE.MeshStandardMaterial;
  interiorPartitionMat: THREE.MeshStandardMaterial;
  pierXrayMat: THREE.MeshStandardMaterial;
  xrayEdgeMat: THREE.LineBasicMaterial;
  floorHighlightMats: THREE.MeshStandardMaterial[];
  floorCeilingLights: THREE.MeshStandardMaterial[];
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
      color: 0xdbe3ec,
      map: textures.plazaTileMap,
      roughness: 0.88,
      metalness: 0.04
    })
  );

  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.85,
      metalness: 0.06
    })
  );

  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf1f3f6,
      map: textures.concreteAlbedo,
      bumpMap: textures.concreteBump,
      bumpScale: 0.015,
      roughness: 0.78,
      metalness: 0.05
    })
  );

  // Exterior architectural piers & rear structural shells that become ghosted in X-Ray mode
  const pierXrayMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf1f3f6,
      map: textures.concreteAlbedo,
      bumpMap: textures.concreteBump,
      bumpScale: 0.015,
      roughness: 0.78,
      metalness: 0.05,
      transparent: true,
      opacity: 1.0
    })
  );

  const darkConcreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      map: textures.concreteAlbedo,
      bumpMap: textures.concreteBump,
      bumpScale: 0.02,
      roughness: 0.82,
      metalness: 0.08
    })
  );

  const slabMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdce2e8,
      map: textures.concreteAlbedo,
      roughness: 0.72,
      metalness: 0.06,
      transparent: true,
      opacity: 1.0
    })
  );

  const aluminumMullionMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.28,
      metalness: 0.78,
      transparent: true,
      opacity: 1.0
    })
  );

  // Exterior glazed curtain wall (cross-fades in Plumbing X-Ray mode)
  const exteriorGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      map: textures.curtainGlassMap,
      roughness: 0.08,
      metalness: 0.14,
      envMapIntensity: 1.55,
      clearcoat: isSoftwareGl ? 0 : 0.9,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 0.84,
      depthWrite: true
    })
  );

  // Exterior front parapet spandrels & portico overhang (cross-fades for cutaway & X-Ray)
  const exteriorSpandrelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      map: textures.concreteAlbedo,
      bumpMap: textures.concreteBump,
      bumpScale: 0.012,
      roughness: 0.72,
      metalness: 0.06,
      transparent: true,
      opacity: 1.0
    })
  );

  // Side & rear structural glass (also fades smoothly in X-Ray mode)
  const sideGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      map: textures.curtainGlassMap,
      roughness: 0.1,
      metalness: 0.18,
      envMapIntensity: 1.4,
      transparent: true,
      opacity: 0.88
    })
  );

  const interiorPartitionMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.45,
      metalness: 0.12,
      transparent: true,
      opacity: 0.55
    })
  );

  const utilityWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      map: textures.concreteAlbedo,
      bumpMap: textures.concreteBump,
      bumpScale: 0.018,
      roughness: 0.76,
      metalness: 0.06,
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

  // --- 1. Extended Grounds, Approach Avenue & Landscaped Plaza ---
  const groundPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(90, 90)), groundMat);
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.receiveShadow = true;
  group.add(groundPlane);

  const avenue = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(90, 6.2)), roadMat);
  avenue.rotation.x = -Math.PI / 2;
  avenue.position.set(0, 0.015, 9.8);
  avenue.receiveShadow = true;
  group.add(avenue);

  // Soft building contact shadow base
  const contactShadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(20, 14)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: textures.contactShadowMap,
        transparent: true,
        depthWrite: false,
        opacity: 0.55
      })
    )
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.025, 0.4);
  group.add(contactShadow);

  // Granite Podium Plinth (Nabanna elevated platform)
  const podiumGeo = trackGeo(new THREE.BoxGeometry(15.2, PODIUM_TOP_Y, 9.6));
  const podium = new THREE.Mesh(podiumGeo, darkConcreteMat);
  podium.position.set(0, PODIUM_TOP_Y / 2, 0.4);
  podium.castShadow = true;
  podium.receiveShadow = true;
  group.add(podium);

  // Ceremonial Front Entrance Steps (4 tiered treads)
  for (let s = 0; s < 4; s++) {
    const stepH = (PODIUM_TOP_Y / 4) * (4 - s);
    const stepDepth = 0.55;
    const stepMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.6 + s * 0.35, stepH, stepDepth)),
      concreteMat
    );
    stepMesh.position.set(0, stepH / 2, 5.2 + s * stepDepth);
    stepMesh.receiveShadow = true;
    stepMesh.castShadow = true;
    group.add(stepMesh);
  }

  // Landscaped Green Planter Beds flanking entrance
  const lawnMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3f7d4c,
      roughness: 0.92,
      metalness: 0.02
    })
  );
  [-5.2, 5.2].forEach((px) => {
    const planterBorder = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.8, 0.32, 2.2)),
      concreteMat
    );
    planterBorder.position.set(px, 0.16, 6.2);
    planterBorder.receiveShadow = true;
    planterBorder.castShadow = true;
    group.add(planterBorder);

    const lawn = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.5, 0.35, 1.9)),
      lawnMat
    );
    lawn.position.set(px, 0.18, 6.2);
    lawn.receiveShadow = true;
    group.add(lawn);
  });

  // Instanced Campus Trees & Plaza Bollards (with subtle scale & tint variation)
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.16, 1.35, 10));
  const canopyGeo = trackGeo(new THREE.DodecahedronGeometry(0.85, 1));
  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9, metalness: 0.02 })
  );
  const canopyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b7a4a, roughness: 0.85, metalness: 0.02 })
  );

  const treeCoords: [number, number][] = [
    [-9.5, 5.5], [-10.8, 1.5], [-9.8, -3.5], [-8.5, 7.6],
    [9.5, 5.5], [10.8, 1.5], [9.8, -3.5], [8.5, 7.6],
    [-12.2, 8.2], [12.2, 8.2], [-6.8, -6.2], [6.8, -6.2],
    [-11.5, -5.8], [11.5, -5.8], [-14.2, 3.2], [14.2, 3.2],
    [-14.8, -1.8], [14.8, -1.8], [-3.8, -6.8], [3.8, -6.8],
    [-16.2, 6.4], [16.2, 6.4]
  ];

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCoords.length);
  trunkInst.castShadow = !isSoftwareGl;
  canopyInst.castShadow = !isSoftwareGl;
  canopyInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();
  treeCoords.forEach(([tx, tz], i) => {
    const scaleVar = 0.85 + ((i * 37) % 30) / 100; // ±15% variation
    dummy.position.set(tx, 0.67 * scaleVar, tz);
    dummy.scale.set(scaleVar, scaleVar, scaleVar);
    dummy.rotation.y = (i * 1.1) % (Math.PI * 2);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 1.65 * scaleVar, tz);
    dummy.scale.set(scaleVar * 1.05, scaleVar * 0.92, scaleVar * 1.05);
    dummy.updateMatrix();
    canopyInst.setMatrixAt(i, dummy.matrix);

    tintColor.setHSL(0.36 + ((i % 5) - 2) * 0.014, 0.42, 0.34 + (i % 3) * 0.03);
    canopyInst.setColorAt(i, tintColor);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  canopyInst.computeBoundingSphere();
  group.add(trunkInst, canopyInst);

  // --- 2. Nabanna Multi-Storey Building Shell & Interior Floor Plates ---
  const bWidth = 11.6;
  const bDepth = 6.8;
  const totalHeight = BUILDING_FLOORS.length * FLOOR_HEIGHT; // 9.9
  const midY = PODIUM_TOP_Y + totalHeight / 2;

  // Monumental Vertical Concrete Corner & Wing Piers (iconic Nabanna silhouette)
  const pierGeo = trackGeo(new THREE.BoxGeometry(0.95, totalHeight + 0.95, 1.1));
  const pierCoords: [number, number][] = [
    [-5.55, 3.15],
    [5.55, 3.15],
    [-5.55, -3.15],
    [5.55, -3.15]
  ];
  pierCoords.forEach(([px, pz]) => {
    const pier = new THREE.Mesh(pierGeo, pierXrayMat);
    pier.position.set(px, midY + 0.45, pz);
    pier.castShadow = true;
    pier.receiveShadow = true;
    group.add(pier);
  });

  // Nabanna Iconic Twin Central Vertical Concrete Blades flanking entrance
  const bladeGeo = trackGeo(new THREE.BoxGeometry(0.45, totalHeight + 1.45, 0.85));
  [-2.15, 2.15].forEach((bx) => {
    const blade = new THREE.Mesh(bladeGeo, pierXrayMat);
    blade.position.set(bx, midY + 0.7, 3.55);
    blade.castShadow = true;
    blade.receiveShadow = true;
    group.add(blade);
  });

  // Grand Administrative Entrance Portico Canopy & Columns
  const porticoCanopy = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.1, 0.32, 2.2)),
    exteriorSpandrelMat
  );
  porticoCanopy.position.set(0, PODIUM_TOP_Y + FLOOR_HEIGHT * 1.45, 4.35);
  porticoCanopy.castShadow = true;
  group.add(porticoCanopy);

  const porticoColGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.2, FLOOR_HEIGHT * 1.45, 16));
  [-1.95, 1.95].forEach((cx) => {
    const col = new THREE.Mesh(porticoColGeo, pierXrayMat);
    col.position.set(cx, PODIUM_TOP_Y + (FLOOR_HEIGHT * 1.45) / 2, 5.05);
    col.castShadow = true;
    group.add(col);
  });

  // Rear Structural Concrete Wall & Side Curtain Glazing
  const rearWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(bWidth - 0.8, totalHeight, 0.3)),
    pierXrayMat
  );
  rearWall.position.set(0, midY, -bDepth / 2 + 0.15);
  rearWall.receiveShadow = true;
  rearWall.castShadow = true;
  group.add(rearWall);

  [-bWidth / 2 + 0.12, bWidth / 2 - 0.12].forEach((sx) => {
    const sideGlass = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.16, totalHeight, bDepth - 1.1)),
      sideGlassMat
    );
    sideGlass.position.set(sx, midY, 0);
    group.add(sideGlass);
  });

  // Central Interior Plumbing & Elevator Core Wall (at z = +1.12 so pipes at z = +1.35 sit cleanly in front!)
  const utilityWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(9.6, totalHeight, 0.24)),
    utilityWallMat
  );
  utilityWall.position.set(0, midY, 1.12);
  utilityWall.receiveShadow = true;
  group.add(utilityWall);

  // Structural Core Shaft behind utility wall (vertical elevator core)
  const coreShaft = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.3, totalHeight + 1.15, 2.1)),
    darkConcreteMat
  );
  coreShaft.position.set(-2.4, midY + 0.55, -0.35);
  coreShaft.receiveShadow = true;
  group.add(coreShaft);

  // --- 3. Floor-by-Floor Slabs, Columns, Lights, & Segmented Front Facade ---
  const floorHighlightMats: THREE.MeshStandardMaterial[] = [];
  const floorCeilingLights: THREE.MeshStandardMaterial[] = [];

  const slabGeo = trackGeo(new THREE.BoxGeometry(bWidth - 0.25, 0.18, bDepth - 0.15));
  const slabEdgesGeo = trackGeo(new THREE.EdgesGeometry(slabGeo));
  const frontSpandrelGeo = trackGeo(new THREE.BoxGeometry(bWidth - 0.9, 0.34, 0.24));
  const frontGlassBayGeo = trackGeo(
    new THREE.BoxGeometry(bWidth - 1.05, FLOOR_HEIGHT - 0.34, 0.08)
  );
  const colGeo = trackGeo(new THREE.BoxGeometry(0.26, FLOOR_HEIGHT - 0.18, 0.26));
  const ceilingLightGeo = trackGeo(new THREE.BoxGeometry(7.8, 0.04, 0.32));
  const floorBandGeo = trackGeo(new THREE.BoxGeometry(bWidth - 0.4, 0.07, 0.26));

  BUILDING_FLOORS.forEach((fl) => {
    // Structural floor slab
    const slab = new THREE.Mesh(slabGeo, slabMat);
    slab.position.set(0, fl.slabTopY - 0.09, 0);
    slab.receiveShadow = true;
    slab.castShadow = true;
    group.add(slab);

    // X-Ray architectural blueprint outline per floor slab
    const slabEdges = new THREE.LineSegments(slabEdgesGeo, xrayEdgeMat);
    slabEdges.position.copy(slab.position);
    group.add(slabEdges);

    // Subtle Floor Selection Highlight Band along front slab edge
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

    // Interior columns per floor
    [-4.3, -1.2, 1.85, 4.35].forEach((cx) => {
      const colFront = new THREE.Mesh(colGeo, concreteMat);
      colFront.position.set(cx, fl.slabTopY + (FLOOR_HEIGHT - 0.18) / 2, 2.75);
      colFront.castShadow = true;
      colFront.receiveShadow = true;
      group.add(colFront);
    });

    // Interior translucent office/corridor dividers
    [-2.75, 0.35, 3.15].forEach((px) => {
      const partition = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.06, FLOOR_HEIGHT - 0.24, 1.4)),
        interiorPartitionMat
      );
      partition.position.set(px, fl.slabTopY + (FLOOR_HEIGHT - 0.24) / 2, 0.15);
      group.add(partition);
    });

    // Recessed corridor warm ceiling light strip
    const ceilMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0xe0f2fe,
        emissiveIntensity: 0.45,
        roughness: 0.3
      })
    );
    floorCeilingLights.push(ceilMat);
    const lightStrip = new THREE.Mesh(ceilingLightGeo, ceilMat);
    lightStrip.position.set(0, fl.slabTopY + FLOOR_HEIGHT - 0.21, 2.0);
    group.add(lightStrip);

    // Front concrete architectural spandrel band
    const spandrel = new THREE.Mesh(frontSpandrelGeo, exteriorSpandrelMat);
    spandrel.position.set(0, fl.slabTopY + 0.08, bDepth / 2 - 0.08);
    spandrel.castShadow = true;
    group.add(spandrel);

    // Front blue-teal reflective glass curtain bay
    const glassBay = new THREE.Mesh(frontGlassBayGeo, exteriorGlassMat);
    glassBay.position.set(0, fl.slabTopY + 0.34 + (FLOOR_HEIGHT - 0.34) / 2, bDepth / 2 - 0.06);
    group.add(glassBay);
  });

  // Vertical Aluminum Facade Mullions on front glazing
  const mullionGeo = trackGeo(new THREE.BoxGeometry(0.06, totalHeight, 0.14));
  [-4.2, -3.1, -1.0, 0, 1.0, 3.1, 4.2].forEach((mx) => {
    const mullion = new THREE.Mesh(mullionGeo, aluminumMullionMat);
    mullion.position.set(mx, midY, bDepth / 2 - 0.01);
    group.add(mullion);
  });

  // --- 4. Roof Deck, Stepped Nabanna Crown & Mechanical Parapet ---
  const roofY = PODIUM_TOP_Y + totalHeight; // 10.45
  const roofSlabGeo = trackGeo(new THREE.BoxGeometry(bWidth, 0.24, bDepth + 0.2));
  const roofSlab = new THREE.Mesh(roofSlabGeo, slabMat);
  roofSlab.position.set(0, roofY + 0.12, 0);
  roofSlab.castShadow = true;
  roofSlab.receiveShadow = true;
  group.add(roofSlab);

  const roofEdges = new THREE.LineSegments(trackGeo(new THREE.EdgesGeometry(roofSlabGeo)), xrayEdgeMat);
  roofEdges.position.copy(roofSlab.position);
  group.add(roofEdges);

  // Rooftop stepped architectural crown / parapet walls
  const frontParapet = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(bWidth - 0.9, 0.65, 0.24)),
    exteriorSpandrelMat
  );
  frontParapet.position.set(0, roofY + 0.56, bDepth / 2 - 0.06);
  group.add(frontParapet);

  const rearParapet = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(bWidth - 0.2, 0.72, 0.24)),
    pierXrayMat
  );
  rearParapet.position.set(0, roofY + 0.6, -bDepth / 2 + 0.06);
  group.add(rearParapet);

  // Iconic Nabanna Blue Glass Crown Canopy over Central Core
  const crownRoof = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.8, 0.22, 3.6)),
    pierXrayMat
  );
  crownRoof.position.set(0, roofY + 1.55, 0.2);
  crownRoof.castShadow = true;
  group.add(crownRoof);

  const crownGlass = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.3, 1.25, 2.8)),
    sideGlassMat
  );
  crownGlass.position.set(0, roofY + 0.88, 0.2);
  group.add(crownGlass);

  return {
    group,
    exteriorGlassMat,
    exteriorSpandrelMat,
    sideGlassMat,
    slabMat,
    utilityWallMat,
    interiorPartitionMat,
    pierXrayMat,
    xrayEdgeMat,
    floorHighlightMats,
    floorCeilingLights,
    geometries,
    materials
  };
}
