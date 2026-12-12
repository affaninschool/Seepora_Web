import * as THREE from 'three';

export interface ProceduralTextureSet {
  concreteAlbedo: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  curtainGlassMap: THREE.CanvasTexture;
  plazaTileMap: THREE.CanvasTexture;
  pvcPipeMap: THREE.CanvasTexture;
  sensorDryMap: THREE.CanvasTexture;
  sensorWetMap: THREE.CanvasTexture;
  sensorAlertMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  skyDomeMap: THREE.CanvasTexture;
  allTextures: THREE.Texture[];
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createProceduralTextureSet(maxAniso: number): ProceduralTextureSet {
  const allTextures: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(tex: T): T => {
    allTextures.push(tex);
    return tex;
  };

  // 1. High-resolution architectural concrete albedo + bump (Nabanna off-white / warm stone concrete)
  const concreteCanvas = document.createElement('canvas');
  concreteCanvas.width = 512;
  concreteCanvas.height = 512;
  const cCtx = concreteCanvas.getContext('2d');
  const concreteBumpCanvas = document.createElement('canvas');
  concreteBumpCanvas.width = 512;
  concreteBumpCanvas.height = 512;
  const bCtx = concreteBumpCanvas.getContext('2d');

  if (cCtx && bCtx) {
    const rand = seededRand(4049);
    cCtx.fillStyle = '#e8eaee';
    cCtx.fillRect(0, 0, 512, 512);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, 512, 512);

    // Subtle aggregate grain
    for (let i = 0; i < 4500; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const s = 1 + rand() * 2.4;
      const shade = Math.floor(215 + rand() * 30);
      cCtx.fillStyle = `rgba(${shade}, ${shade + 2}, ${shade + 5}, 0.28)`;
      cCtx.fillRect(x, y, s, s);

      const bVal = Math.floor(105 + rand() * 48);
      bCtx.fillStyle = `rgba(${bVal}, ${bVal}, ${bVal}, 0.35)`;
      bCtx.fillRect(x, y, s, s);
    }

    // Architectural formwork panel seams & tie-rod dots
    cCtx.strokeStyle = 'rgba(148, 163, 184, 0.36)';
    cCtx.lineWidth = 2;
    bCtx.strokeStyle = '#585858';
    bCtx.lineWidth = 2;
    for (let y = 0; y <= 512; y += 128) {
      cCtx.beginPath();
      cCtx.moveTo(0, y);
      cCtx.lineTo(512, y);
      cCtx.stroke();
      bCtx.beginPath();
      bCtx.moveTo(0, y);
      bCtx.lineTo(512, y);
      bCtx.stroke();
    }
    for (let x = 0; x <= 512; x += 256) {
      cCtx.beginPath();
      cCtx.moveTo(x, 0);
      cCtx.lineTo(x, 512);
      cCtx.stroke();
      bCtx.beginPath();
      bCtx.moveTo(x, 0);
      bCtx.lineTo(x, 512);
      bCtx.stroke();
    }
  }
  const concreteAlbedo = track(new THREE.CanvasTexture(concreteCanvas));
  concreteAlbedo.colorSpace = THREE.SRGBColorSpace;
  concreteAlbedo.wrapS = THREE.RepeatWrapping;
  concreteAlbedo.wrapT = THREE.RepeatWrapping;
  concreteAlbedo.repeat.set(3, 3);
  concreteAlbedo.anisotropy = maxAniso;

  const concreteBump = track(new THREE.CanvasTexture(concreteBumpCanvas));
  concreteBump.wrapS = THREE.RepeatWrapping;
  concreteBump.wrapT = THREE.RepeatWrapping;
  concreteBump.repeat.set(3, 3);

  // 2. Nabanna Curtain Wall Blue-Teal Glazed Facade Texture
  const glassCanvas = document.createElement('canvas');
  glassCanvas.width = 512;
  glassCanvas.height = 512;
  const gCtx = glassCanvas.getContext('2d');
  if (gCtx) {
    const grad = gCtx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, '#0c4a6e');
    grad.addColorStop(0.5, '#0369a1');
    grad.addColorStop(1, '#0f3d5e');
    gCtx.fillStyle = grad;
    gCtx.fillRect(0, 0, 512, 512);

    // Subtle sky diagonal specular sheen
    const sheen = gCtx.createLinearGradient(0, 0, 512, 220);
    sheen.addColorStop(0, 'rgba(186, 230, 253, 0.24)');
    sheen.addColorStop(0.6, 'rgba(125, 211, 252, 0.08)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    gCtx.fillStyle = sheen;
    gCtx.fillRect(0, 0, 512, 512);

    // Mullions & transoms grid
    gCtx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
    gCtx.lineWidth = 4;
    for (let x = 0; x <= 512; x += 64) {
      gCtx.beginPath();
      gCtx.moveTo(x, 0);
      gCtx.lineTo(x, 512);
      gCtx.stroke();
    }
    gCtx.strokeStyle = 'rgba(148, 163, 184, 0.52)';
    gCtx.lineWidth = 5;
    for (let y = 0; y <= 512; y += 128) {
      gCtx.beginPath();
      gCtx.moveTo(0, y);
      gCtx.lineTo(512, y);
      gCtx.stroke();
    }
  }
  const curtainGlassMap = track(new THREE.CanvasTexture(glassCanvas));
  curtainGlassMap.colorSpace = THREE.SRGBColorSpace;
  curtainGlassMap.wrapS = THREE.RepeatWrapping;
  curtainGlassMap.wrapT = THREE.RepeatWrapping;
  curtainGlassMap.anisotropy = maxAniso;

  // 3. Granite & Paved Plaza Ground Tile Map
  const plazaCanvas = document.createElement('canvas');
  plazaCanvas.width = 512;
  plazaCanvas.height = 512;
  const pCtx = plazaCanvas.getContext('2d');
  if (pCtx) {
    const rand = seededRand(9012);
    pCtx.fillStyle = '#dde3ea';
    pCtx.fillRect(0, 0, 512, 512);

    // Alternating subtle granite slabs
    for (let gx = 0; gx < 8; gx++) {
      for (let gy = 0; gy < 8; gy++) {
        const delta = Math.floor((rand() - 0.5) * 14);
        const base = 220 + delta;
        pCtx.fillStyle = `rgb(${base}, ${base + 4}, ${base + 9})`;
        pCtx.fillRect(gx * 64 + 1, gy * 64 + 1, 62, 62);
      }
    }

    pCtx.strokeStyle = '#cbd5e1';
    pCtx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 64) {
      pCtx.beginPath();
      pCtx.moveTo(i, 0);
      pCtx.lineTo(i, 512);
      pCtx.stroke();
      pCtx.beginPath();
      pCtx.moveTo(0, i);
      pCtx.lineTo(512, i);
      pCtx.stroke();
    }
  }
  const plazaTileMap = track(new THREE.CanvasTexture(plazaCanvas));
  plazaTileMap.colorSpace = THREE.SRGBColorSpace;
  plazaTileMap.wrapS = THREE.RepeatWrapping;
  plazaTileMap.wrapT = THREE.RepeatWrapping;
  plazaTileMap.repeat.set(14, 14);
  plazaTileMap.anisotropy = maxAniso;

  // 4. Schedule-80 Brushed CPVC / Engineering Pipe Map
  const pipeCanvas = document.createElement('canvas');
  pipeCanvas.width = 512;
  pipeCanvas.height = 256;
  const piCtx = pipeCanvas.getContext('2d');
  if (piCtx) {
    piCtx.fillStyle = '#cbd5e1';
    piCtx.fillRect(0, 0, 512, 256);
    const rand = seededRand(7721);
    for (let i = 0; i < 400; i++) {
      const y = rand() * 256;
      piCtx.strokeStyle = rand() > 0.5 ? 'rgba(255,255,255,0.2)' : 'rgba(71,85,105,0.12)';
      piCtx.lineWidth = 1;
      piCtx.beginPath();
      piCtx.moveTo(0, y);
      piCtx.lineTo(512, y);
      piCtx.stroke();
    }
    // Subtle potable water blue stripe label along pipe
    piCtx.fillStyle = 'rgba(2, 132, 199, 0.35)';
    piCtx.fillRect(0, 120, 512, 10);
  }
  const pvcPipeMap = track(new THREE.CanvasTexture(pipeCanvas));
  pvcPipeMap.colorSpace = THREE.SRGBColorSpace;
  pvcPipeMap.wrapS = THREE.RepeatWrapping;
  pvcPipeMap.wrapT = THREE.RepeatWrapping;
  pvcPipeMap.anisotropy = maxAniso;

  // 5. SEEPORA Surface-Mounted Flexible Interdigitated Sensor Strip Maps (Dry / Wet / Alert)
  const makeSensorTexture = (mode: 'dry' | 'wet' | 'alert'): THREE.CanvasTexture => {
    const sCanvas = document.createElement('canvas');
    sCanvas.width = 512;
    sCanvas.height = 256;
    const sCtx = sCanvas.getContext('2d');
    if (sCtx) {
      // Thin flexible polyimide carrier film backing
      if (mode === 'dry') {
        sCtx.fillStyle = '#fef3c7'; // Warm Kapton polyimide cream-amber
      } else if (mode === 'wet') {
        sCtx.fillStyle = '#bae6fd'; // Electrified cyan-blue moisture bridge
      } else {
        sCtx.fillStyle = '#fecaca'; // Alert coral-amber film tint
      }
      sCtx.fillRect(0, 0, 512, 256);

      // Dark border rim to distinguish strip clearly from the pipe exterior
      sCtx.strokeStyle = mode === 'alert' ? '#dc2626' : mode === 'wet' ? '#0284c7' : '#92400e';
      sCtx.lineWidth = 8;
      sCtx.strokeRect(4, 4, 504, 248);

      const traceA = mode === 'alert' ? '#ea580c' : mode === 'wet' ? '#0284c7' : '#b45309';
      const traceB = mode === 'alert' ? '#dc2626' : mode === 'wet' ? '#0369a1' : '#d97706';

      // Two main outer longitudinal collector buses
      sCtx.fillStyle = traceA;
      sCtx.fillRect(16, 20, 480, 14);
      sCtx.fillStyle = traceB;
      sCtx.fillRect(16, 222, 480, 14);

      // Dense interdigitated FC-37 style sensing fingers
      const count = 24;
      const step = 468 / count;
      for (let i = 0; i < count; i++) {
        const x = 22 + i * step;
        if (i % 2 === 0) {
          sCtx.fillStyle = traceA;
          sCtx.fillRect(x, 34, 7, 166);
        } else {
          sCtx.fillStyle = traceB;
          sCtx.fillRect(x, 56, 7, 166);
        }
      }

      // Wet / Alert electrolytic bridge droplet glow across fingers
      if (mode !== 'dry') {
        const bridgeGrad = sCtx.createRadialGradient(256, 128, 12, 256, 128, 150);
        if (mode === 'wet') {
          bridgeGrad.addColorStop(0, 'rgba(14, 165, 233, 0.72)');
          bridgeGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
        } else {
          bridgeGrad.addColorStop(0, 'rgba(239, 68, 68, 0.76)');
          bridgeGrad.addColorStop(0.55, 'rgba(249, 115, 22, 0.45)');
          bridgeGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        }
        sCtx.fillStyle = bridgeGrad;
        sCtx.fillRect(0, 0, 512, 256);
      }
    }
    const tex = track(new THREE.CanvasTexture(sCanvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  };

  const sensorDryMap = makeSensorTexture('dry');
  const sensorWetMap = makeSensorTexture('wet');
  const sensorAlertMap = makeSensorTexture('alert');

  // 6. Soft Contact Shadow Radial Map
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const shCtx = shadowCanvas.getContext('2d');
  if (shCtx) {
    const grad = shCtx.createRadialGradient(128, 128, 16, 128, 128, 124);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.36)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.14)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    shCtx.fillStyle = grad;
    shCtx.fillRect(0, 0, 256, 256);
  }
  const contactShadowMap = track(new THREE.CanvasTexture(shadowCanvas));
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;

  // 7. Atmospheric Sky Dome Gradient
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 32;
  skyCanvas.height = 512;
  const skyCtx = skyCanvas.getContext('2d');
  if (skyCtx) {
    const grad = skyCtx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#1e3a5f'); // Zenith crisp slate sky
    grad.addColorStop(0.32, '#5b9bd5');
    grad.addColorStop(0.50, '#cbe5f7'); // Horizon daylight glow
    grad.addColorStop(0.62, '#e2e8f0');
    grad.addColorStop(1.0, '#cbd5e1');
    skyCtx.fillStyle = grad;
    skyCtx.fillRect(0, 0, 32, 512);
  }
  const skyDomeMap = track(new THREE.CanvasTexture(skyCanvas));
  skyDomeMap.colorSpace = THREE.SRGBColorSpace;

  return {
    concreteAlbedo,
    concreteBump,
    curtainGlassMap,
    plazaTileMap,
    pvcPipeMap,
    sensorDryMap,
    sensorWetMap,
    sensorAlertMap,
    contactShadowMap,
    skyDomeMap,
    allTextures
  };
}
