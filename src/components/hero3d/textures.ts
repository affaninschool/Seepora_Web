import * as THREE from 'three';

export interface ProceduralTextureSet {
  concreteAlbedo: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  nabannaFacadeMap: THREE.CanvasTexture;
  nabannaSignMap: THREE.CanvasTexture;
  indianFlagMap: THREE.CanvasTexture;
  flyoverDiamondMap: THREE.CanvasTexture;
  asphaltRoadMap: THREE.CanvasTexture;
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

  // 1. Crisp Architectural White Concrete Albedo + Bump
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
    cCtx.fillStyle = '#f4f6f9';
    cCtx.fillRect(0, 0, 512, 512);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 4000; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const s = 1 + rand() * 2.2;
      const shade = Math.floor(230 + rand() * 22);
      cCtx.fillStyle = `rgba(${shade}, ${shade + 1}, ${shade + 3}, 0.24)`;
      cCtx.fillRect(x, y, s, s);

      const bVal = Math.floor(110 + rand() * 40);
      bCtx.fillStyle = `rgba(${bVal}, ${bVal}, ${bVal}, 0.3)`;
      bCtx.fillRect(x, y, s, s);
    }

    cCtx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    cCtx.lineWidth = 2;
    bCtx.strokeStyle = '#5f5f5f';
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

  // 2. Authentic Nabanna White Facade + Punched Dark Window Bands (matching reference photo!)
  const facadeCanvas = document.createElement('canvas');
  facadeCanvas.width = 1024;
  facadeCanvas.height = 256;
  const fCtx = facadeCanvas.getContext('2d');
  if (fCtx) {
    // Crisp bright white painted architectural facade
    fCtx.fillStyle = '#f8fafc';
    fCtx.fillRect(0, 0, 1024, 256);

    // Subtle double horizontal floor window bands (makes each structural bay look tall & detailed)
    const drawWindowBand = (x: number, y: number, w: number, h: number) => {
      fCtx.fillStyle = '#071526';
      fCtx.fillRect(x, y, w, h);
      // Subtle glass reflection highlight
      const wg = fCtx.createLinearGradient(x, y, x + w, y + h);
      wg.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
      wg.addColorStop(0.5, 'rgba(14, 165, 233, 0.14)');
      wg.addColorStop(1, 'rgba(255, 255, 255, 0.22)');
      fCtx.fillStyle = wg;
      fCtx.fillRect(x + 2, y + 2, w - 4, h - 4);
      // Mullion dividers
      fCtx.fillStyle = '#64748b';
      const divs = Math.max(2, Math.round(w / 46));
      for (let d = 1; d < divs; d++) {
        fCtx.fillRect(x + (w / divs) * d - 1.5, y, 3, h);
      }
    };

    // Asymmetric window openings just like Nabanna Bhavan photo
    [34, 206, 390, 574, 738, 882].forEach((wx, idx) => {
      const ww = idx === 2 || idx === 3 ? 132 : 114;
      drawWindowBand(wx, 34, ww, 58);
      drawWindowBand(wx, 134, ww, 58);
    });

    // Subtle concrete horizontal shadow joint line
    fCtx.fillStyle = 'rgba(148, 163, 184, 0.35)';
    fCtx.fillRect(0, 110, 1024, 3);
    fCtx.fillRect(0, 246, 1024, 4);
  }
  const nabannaFacadeMap = track(new THREE.CanvasTexture(facadeCanvas));
  nabannaFacadeMap.colorSpace = THREE.SRGBColorSpace;
  nabannaFacadeMap.anisotropy = maxAniso;

  // 3. Rooftop Bengali "নবান্ন" Signboard Texture
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 160;
  const sgCtx = signCanvas.getContext('2d');
  if (sgCtx) {
    sgCtx.clearRect(0, 0, 512, 160);
    sgCtx.fillStyle = 'rgba(30, 64, 175, 0.9)';
    sgCtx.fillRect(18, 22, 476, 116);
    sgCtx.strokeStyle = '#93c5fd';
    sgCtx.lineWidth = 6;
    sgCtx.strokeRect(22, 26, 468, 108);

    sgCtx.fillStyle = '#ffffff';
    sgCtx.font = 'bold 64px sans-serif';
    sgCtx.textAlign = 'center';
    sgCtx.textBaseline = 'middle';
    sgCtx.fillText('নবান্ন', 256, 72);

    sgCtx.fillStyle = '#bae6fd';
    sgCtx.font = 'bold 20px monospace';
    sgCtx.fillText('NABANNA · HOWRAH', 256, 118);
  }
  const nabannaSignMap = track(new THREE.CanvasTexture(signCanvas));
  nabannaSignMap.colorSpace = THREE.SRGBColorSpace;
  nabannaSignMap.anisotropy = maxAniso;

  // 4. Indian National Flag Texture
  const flagCanvas = document.createElement('canvas');
  flagCanvas.width = 256;
  flagCanvas.height = 160;
  const flCtx = flagCanvas.getContext('2d');
  if (flCtx) {
    flCtx.fillStyle = '#ff9933';
    flCtx.fillRect(0, 0, 256, 54);
    flCtx.fillStyle = '#ffffff';
    flCtx.fillRect(0, 54, 256, 52);
    flCtx.fillStyle = '#138808';
    flCtx.fillRect(0, 106, 256, 54);
    // Ashoka Chakra
    flCtx.strokeStyle = '#000080';
    flCtx.lineWidth = 3;
    flCtx.beginPath();
    flCtx.arc(128, 80, 18, 0, Math.PI * 2);
    flCtx.stroke();
  }
  const indianFlagMap = track(new THREE.CanvasTexture(flagCanvas));
  indianFlagMap.colorSpace = THREE.SRGBColorSpace;
  indianFlagMap.anisotropy = maxAniso;

  // 5. Signature Blue & White Diamond Flyover Barrier Pattern (from photo!)
  const flyCanvas = document.createElement('canvas');
  flyCanvas.width = 512;
  flyCanvas.height = 128;
  const fyCtx = flyCanvas.getContext('2d');
  if (fyCtx) {
    fyCtx.fillStyle = '#f8fafc';
    fyCtx.fillRect(0, 0, 512, 128);
    fyCtx.fillStyle = '#153fb3';
    const tileW = 128;
    for (let x = 0; x < 512; x += tileW) {
      fyCtx.beginPath();
      fyCtx.moveTo(x + tileW / 2, 4);
      fyCtx.lineTo(x + tileW, 64);
      fyCtx.lineTo(x + tileW / 2, 124);
      fyCtx.lineTo(x, 64);
      fyCtx.closePath();
      fyCtx.fill();
    }
    // Top & bottom concrete trim lines
    fyCtx.fillStyle = '#94a3b8';
    fyCtx.fillRect(0, 0, 512, 8);
    fyCtx.fillRect(0, 120, 512, 8);
  }
  const flyoverDiamondMap = track(new THREE.CanvasTexture(flyCanvas));
  flyoverDiamondMap.colorSpace = THREE.SRGBColorSpace;
  flyoverDiamondMap.wrapS = THREE.RepeatWrapping;
  flyoverDiamondMap.wrapT = THREE.ClampToEdgeWrapping;
  flyoverDiamondMap.repeat.set(16, 1);
  flyoverDiamondMap.anisotropy = maxAniso;

  // 6. Realistic Multi-Lane Deep Asphalt Road Texture
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 512;
  roadCanvas.height = 512;
  const rCtx = roadCanvas.getContext('2d');
  if (rCtx) {
    const rand = seededRand(8813);
    rCtx.fillStyle = '#1c232e';
    rCtx.fillRect(0, 0, 512, 512);

    // Asphalt mineral aggregate grain
    for (let i = 0; i < 7000; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const g = Math.floor(20 + rand() * 26);
      rCtx.fillStyle = `rgb(${g}, ${g + 4}, ${g + 10})`;
      rCtx.fillRect(x, y, 2, 2);
    }

    // Crisp outer shoulder edges
    rCtx.fillStyle = '#f8fafc';
    rCtx.fillRect(0, 18, 512, 8);
    rCtx.fillRect(0, 486, 512, 8);

    // Center double yellow median divider
    rCtx.fillStyle = '#facc15';
    rCtx.fillRect(0, 248, 512, 5);
    rCtx.fillRect(0, 259, 512, 5);

    // Dashed lane stripes on upper & lower lanes
    rCtx.fillStyle = '#f8fafc';
    for (let x = 20; x < 512; x += 96) {
      rCtx.fillRect(x, 128, 52, 6);
      rCtx.fillRect(x, 378, 52, 6);
    }
  }
  const asphaltRoadMap = track(new THREE.CanvasTexture(roadCanvas));
  asphaltRoadMap.colorSpace = THREE.SRGBColorSpace;
  asphaltRoadMap.wrapS = THREE.RepeatWrapping;
  asphaltRoadMap.wrapT = THREE.RepeatWrapping;
  asphaltRoadMap.repeat.set(14, 1);
  asphaltRoadMap.anisotropy = maxAniso;

  // 7. Curtain Glass (recessed central atrium & X-Ray shell)
  const glassCanvas = document.createElement('canvas');
  glassCanvas.width = 512;
  glassCanvas.height = 512;
  const gCtx = glassCanvas.getContext('2d');
  if (gCtx) {
    const grad = gCtx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, '#1e3a8a');
    grad.addColorStop(0.5, '#0284c7');
    grad.addColorStop(1, '#1e40af');
    gCtx.fillStyle = grad;
    gCtx.fillRect(0, 0, 512, 512);

    gCtx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
    gCtx.lineWidth = 4;
    for (let x = 0; x <= 512; x += 64) {
      gCtx.beginPath();
      gCtx.moveTo(x, 0);
      gCtx.lineTo(x, 512);
      gCtx.stroke();
    }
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

  // 8. Courtyard & Plaza Paving Map
  const plazaCanvas = document.createElement('canvas');
  plazaCanvas.width = 512;
  plazaCanvas.height = 512;
  const pCtx = plazaCanvas.getContext('2d');
  if (pCtx) {
    const rand = seededRand(9012);
    pCtx.fillStyle = '#9aa6b8';
    pCtx.fillRect(0, 0, 512, 512);
    for (let gx = 0; gx < 8; gx++) {
      for (let gy = 0; gy < 8; gy++) {
        const delta = Math.floor((rand() - 0.5) * 18);
        const base = 172 + delta;
        pCtx.fillStyle = `rgb(${base}, ${base + 6}, ${base + 14})`;
        pCtx.fillRect(gx * 64 + 1, gy * 64 + 1, 62, 62);
      }
    }
  }
  const plazaTileMap = track(new THREE.CanvasTexture(plazaCanvas));
  plazaTileMap.colorSpace = THREE.SRGBColorSpace;
  plazaTileMap.wrapS = THREE.RepeatWrapping;
  plazaTileMap.wrapT = THREE.RepeatWrapping;
  plazaTileMap.repeat.set(16, 16);
  plazaTileMap.anisotropy = maxAniso;

  // 9. Brushed CPVC Pipe Texture
  const pipeCanvas = document.createElement('canvas');
  pipeCanvas.width = 512;
  pipeCanvas.height = 256;
  const piCtx = pipeCanvas.getContext('2d');
  if (piCtx) {
    piCtx.fillStyle = '#cbd5e1';
    piCtx.fillRect(0, 0, 512, 256);
    piCtx.fillStyle = 'rgba(2, 132, 199, 0.35)';
    piCtx.fillRect(0, 120, 512, 10);
  }
  const pvcPipeMap = track(new THREE.CanvasTexture(pipeCanvas));
  pvcPipeMap.colorSpace = THREE.SRGBColorSpace;
  pvcPipeMap.wrapS = THREE.RepeatWrapping;
  pvcPipeMap.wrapT = THREE.RepeatWrapping;
  pvcPipeMap.anisotropy = maxAniso;

  // 10. SEEPORA Surface-Mounted Sensor Strip Maps (Dry / Wet / Alert)
  const makeSensorTexture = (mode: 'dry' | 'wet' | 'alert'): THREE.CanvasTexture => {
    const sCanvas = document.createElement('canvas');
    sCanvas.width = 512;
    sCanvas.height = 256;
    const sCtx = sCanvas.getContext('2d');
    if (sCtx) {
      sCtx.fillStyle =
        mode === 'dry' ? '#fef3c7' : mode === 'wet' ? '#bae6fd' : '#fecaca';
      sCtx.fillRect(0, 0, 512, 256);

      sCtx.strokeStyle =
        mode === 'alert' ? '#dc2626' : mode === 'wet' ? '#0284c7' : '#92400e';
      sCtx.lineWidth = 8;
      sCtx.strokeRect(4, 4, 504, 248);

      const traceA = mode === 'alert' ? '#ea580c' : mode === 'wet' ? '#0284c7' : '#b45309';
      const traceB = mode === 'alert' ? '#dc2626' : mode === 'wet' ? '#0369a1' : '#d97706';

      sCtx.fillStyle = traceA;
      sCtx.fillRect(16, 20, 480, 14);
      sCtx.fillStyle = traceB;
      sCtx.fillRect(16, 222, 480, 14);

      const count = 24;
      const step = 468 / count;
      for (let i = 0; i < count; i++) {
        const x = 22 + i * step;
        sCtx.fillStyle = i % 2 === 0 ? traceA : traceB;
        sCtx.fillRect(x, i % 2 === 0 ? 34 : 56, 7, 166);
      }

      if (mode !== 'dry') {
        const bridgeGrad = sCtx.createRadialGradient(256, 128, 12, 256, 128, 150);
        bridgeGrad.addColorStop(
          0,
          mode === 'wet' ? 'rgba(14, 165, 233, 0.72)' : 'rgba(239, 68, 68, 0.76)'
        );
        bridgeGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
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

  // 11. Contact Shadow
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

  // 12. Crystal-Clear Deep Azure Sky Dome (Zero Horizon Fog)
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 32;
  skyCanvas.height = 512;
  const skyCtx = skyCanvas.getContext('2d');
  if (skyCtx) {
    const grad = skyCtx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#0c3c78');
    grad.addColorStop(0.28, '#1a66b3');
    grad.addColorStop(0.49, '#53a5e3');
    grad.addColorStop(0.56, '#1e293b');
    grad.addColorStop(1.0, '#0f172a');
    skyCtx.fillStyle = grad;
    skyCtx.fillRect(0, 0, 32, 512);
  }
  const skyDomeMap = track(new THREE.CanvasTexture(skyCanvas));
  skyDomeMap.colorSpace = THREE.SRGBColorSpace;

  return {
    concreteAlbedo,
    concreteBump,
    nabannaFacadeMap,
    nabannaSignMap,
    indianFlagMap,
    flyoverDiamondMap,
    asphaltRoadMap,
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
