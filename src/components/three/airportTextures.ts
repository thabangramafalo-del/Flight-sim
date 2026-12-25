import * as THREE from 'three';

export interface RunwayTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Generates crisp procedural asphalt runway markings with exact runway designator
 * numbers (e.g. 03L, 01), threshold piano keys, edge stripes, centerline dashes,
 * touchdown aiming blocks, and dark rubber tire skid marks.
 *
 * Orientation convention on PlaneGeometry after rotateX(-PI/2) + rotateY(PI):
 *   canvas x: 0 -> left edge of runway (pilot view looking down +Z)
 *   canvas y: H -> threshold (z=0), y: 0 -> far end (z=runwayLengthM)
 */
export function createRunwayTextures(
  runwayLabel: string,
  reciprocalLabel: string,
  runwayLengthM: number,
  isBushStrip: boolean,
  maxAnisotropy: number
): RunwayTextureSet {
  const W = 512;
  const H = 2048;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = W;
  colorCanvas.height = H;
  const ctx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = W;
  roughCanvas.height = H;
  const rctx = roughCanvas.getContext('2d')!;

  // Base asphalt
  ctx.fillStyle = isBushStrip ? '#2e2b27' : '#22262c';
  ctx.fillRect(0, 0, W, H);
  rctx.fillStyle = '#cfcfcf';
  rctx.fillRect(0, 0, W, H);

  // Subtle longitudinal paving wear + asphalt aggregate grain
  let seed = runwayLabel.charCodeAt(0) * 97 + runwayLengthM;
  const rand = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 18; i++) {
    const x = (i / 18) * W;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.035)';
    ctx.fillRect(x, 0, W / 18, H);
  }
  for (let i = 0; i < 9000; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const v = rand() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${0.02 + rand() * 0.04})`;
    ctx.fillRect(x, y, 2, 3);
  }

  // Shoulders (slightly lighter asphalt / compacted dirt on bush strips)
  const shoulderPx = 18;
  ctx.fillStyle = isBushStrip ? '#5a4e3e' : '#353c46';
  ctx.fillRect(0, 0, shoulderPx, H);
  ctx.fillRect(W - shoulderPx, 0, shoulderPx, H);

  // White side edge stripes
  const edgeMargin = 28;
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(edgeMargin, 0, 10, H);
  ctx.fillRect(W - edgeMargin - 10, 0, 10, H);

  const zToPx = (zM: number) => H - (zM / Math.max(400, runwayLengthM)) * H;
  const lenToPx = (lenM: number) => (lenM / Math.max(400, runwayLengthM)) * H;

  // Dark rubber tire skid marks in main touchdown zones (both ends)
  const drawSkidMarks = (fromM: number, toM: number) => {
    const yStart = zToPx(toM);
    const heightPx = Math.max(40, lenToPx(toM - fromM));
    const grad = ctx.createLinearGradient(0, yStart, 0, yStart + heightPx);
    grad.addColorStop(0, 'rgba(6,7,9,0.02)');
    grad.addColorStop(0.28, 'rgba(6,7,9,0.58)');
    grad.addColorStop(0.75, 'rgba(6,7,9,0.52)');
    grad.addColorStop(1, 'rgba(6,7,9,0.04)');
    ctx.fillStyle = grad;

    const lanes = [-108, -74, -48, 48, 74, 108];
    lanes.forEach((off, idx) => {
      const lw = 16 + (idx % 2) * 8;
      ctx.fillRect(W / 2 + off - lw / 2, yStart, lw, heightPx);
    });

    // Rubber is slightly shinier/smoother than raw asphalt
    rctx.fillStyle = 'rgba(135,135,135,0.55)';
    lanes.forEach((off) => {
      rctx.fillRect(W / 2 + off - 12, yStart, 24, heightPx);
    });
  };
  drawSkidMarks(155, Math.min(runwayLengthM * 0.34, 620));
  drawSkidMarks(runwayLengthM - Math.min(runwayLengthM * 0.34, 620), runwayLengthM - 155);

  // Threshold bars (piano keys)
  const drawPianoKeys = (nearThreshold: boolean) => {
    const keyCount = isBushStrip ? 6 : 8;
    const keyH = Math.max(30, Math.min(68, lenToPx(44)));
    const yTop = nearThreshold ? H - 10 - keyH : 10;
    ctx.fillStyle = '#f8fafc';
    const usableW = W - (edgeMargin + 26) * 2;
    const gap = 22;
    const halfCount = keyCount / 2;
    const keyW = (usableW / 2 - gap * 1.15 - (halfCount - 1) * 14) / halfCount;

    for (let i = 0; i < halfCount; i++) {
      const leftX = edgeMargin + 26 + i * (keyW + 14);
      const rightX = W - edgeMargin - 26 - keyW - i * (keyW + 14);
      ctx.fillRect(leftX, yTop, keyW, keyH);
      ctx.fillRect(rightX, yTop, keyW, keyH);
    }
  };
  drawPianoKeys(true);
  drawPianoKeys(false);

  // Exact painted runway designators at both ends
  const drawRunwayDesignator = (label: string, flipped: boolean) => {
    ctx.save();
    const yCenter = flipped ? 132 : H - 132;
    ctx.translate(W / 2, yCenter);
    if (flipped) ctx.rotate(Math.PI);
    ctx.scale(1.0, 2.0); // Elongated ICAO runway lettering
    ctx.fillStyle = '#f8fafc';
    ctx.font = `900 ${label.length >= 3 ? 68 : 78}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 0);
    ctx.restore();
  };
  drawRunwayDesignator(runwayLabel, false);
  drawRunwayDesignator(reciprocalLabel, true);

  // Touchdown zone aiming blocks
  const drawAimBlocks = (zM: number) => {
    const hPx = Math.max(24, Math.min(58, lenToPx(55)));
    const yTop = zToPx(zM) - hPx / 2;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(W / 2 - 142, yTop, 42, hPx);
    ctx.fillRect(W / 2 + 100, yTop, 42, hPx);
  };
  drawAimBlocks(285);
  if (runwayLengthM > 1400) {
    drawAimBlocks(runwayLengthM - 285);
  }

  // Secondary touchdown bars for major airports
  if (!isBushStrip && runwayLengthM > 2000) {
    [420, 560, runwayLengthM - 420, runwayLengthM - 560].forEach((zM) => {
      const yTop = zToPx(zM);
      ctx.fillStyle = '#e2e8f0';
      [-115, -90, 74, 99].forEach((ox) => {
        ctx.fillRect(W / 2 + ox, yTop, 16, Math.max(12, lenToPx(24)));
      });
    });
  }

  // Crisp centerline dashes
  ctx.fillStyle = '#f8fafc';
  const startZ = Math.min(runwayLengthM * 0.14, 150);
  const endZ = runwayLengthM - startZ;
  const strideM = 62;
  const dashM = 34;
  for (let z = startZ; z < endZ; z += strideM) {
    const yTop = zToPx(Math.min(endZ, z + dashM));
    const hPx = Math.max(6, zToPx(z) - yTop);
    ctx.fillRect(W / 2 - 6, yTop, 12, hPx);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(8, maxAnisotropy);
  map.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = Math.min(4, maxAnisotropy);
  roughnessMap.needsUpdate = true;

  return { map, roughnessMap };
}

export function createConcreteApronTexture(
  isBushStrip: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isBushStrip ? '#6c5f4c' : '#535c66';
  ctx.fillRect(0, 0, size, size);

  // Slab grid seams
  ctx.strokeStyle = isBushStrip ? 'rgba(42,35,24,0.28)' : 'rgba(20,26,34,0.34)';
  ctx.lineWidth = 2;
  const step = 64;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Slight tonal weathering
  let seed = 4201;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(rand() * size, rand() * size, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 12);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createTerminalFacadeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 192;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3f4b5b';
  ctx.fillRect(0, 0, W, H);

  // Lower concrete band
  ctx.fillStyle = '#5c6979';
  ctx.fillRect(0, H * 0.62, W, H * 0.38);

  // Glass curtain wall band
  const glassGrad = ctx.createLinearGradient(0, H * 0.14, 0, H * 0.62);
  glassGrad.addColorStop(0, '#9bd0f0');
  glassGrad.addColorStop(0.55, '#598bad');
  glassGrad.addColorStop(1, '#263a4c');
  ctx.fillStyle = glassGrad;
  ctx.fillRect(0, H * 0.14, W, H * 0.48);

  // Vertical aluminum mullions
  ctx.fillStyle = '#cbd5e1';
  for (let x = 0; x < W; x += 24) {
    ctx.fillRect(x, H * 0.14, 3, H * 0.48);
  }
  // Horizontal transom
  ctx.fillRect(0, H * 0.38, W, 3);

  // Warm interior boarding-gate bays
  ctx.fillStyle = 'rgba(255, 232, 178, 0.35)';
  for (let x = 36; x < W; x += 96) {
    ctx.fillRect(x, H * 0.42, 42, H * 0.16);
  }

  // Lower arrival doors
  ctx.fillStyle = '#1e293b';
  for (let x = 26; x < W; x += 84) {
    ctx.fillRect(x, H * 0.72, 34, H * 0.28);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}
