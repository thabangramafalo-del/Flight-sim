import * as THREE from 'three';
import { AfricanBiome } from '../../utils/airports';

export interface BiomePalette {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  fogHex: string;
  fogDensity: number;
  groundColor: string;
  groundAccent: string;
  hillFar: string;
  hillNear: string;
  dirtPatch: string;
  treeType: 'acacia' | 'palm' | 'scrub';
  treeCanopy: string;
  treeCanopyAlt: string;
  treeTrunk: string;
  hemiSky: string;
  hemiGround: string;
  sunTint: string;
  clearAir?: boolean;
}

export const BIOME_PALETTES: Record<AfricanBiome, BiomePalette> = {
  highveld: {
    skyTop: '#0d3f7a',
    skyMid: '#3782c4',
    skyHorizon: '#e4eff7',
    fogHex: '#dbe7f0',
    fogDensity: 0.00012,
    groundColor: '#767b40',
    groundAccent: '#8e9254',
    hillFar: '#6b7d7c',
    hillNear: '#5e6b4f',
    dirtPatch: '#9c5233',
    treeType: 'acacia',
    treeCanopy: '#4a5f32',
    treeCanopyAlt: '#5f723c',
    treeTrunk: '#5b3f29',
    hemiSky: '#a7d2f5',
    hemiGround: '#6f6538',
    sunTint: '#fff5e0',
  },
  fynbos: {
    skyTop: '#093973',
    skyMid: '#2a75bc',
    skyHorizon: '#d6ebf7',
    fogHex: '#cde4f2',
    fogDensity: 0.00011,
    groundColor: '#4c6143',
    groundAccent: '#637857',
    hillFar: '#4f6478',
    hillNear: '#41534a',
    dirtPatch: '#8d7b60',
    treeType: 'scrub',
    treeCanopy: '#466147',
    treeCanopyAlt: '#587454',
    treeTrunk: '#4d4133',
    hemiSky: '#9ed0f5',
    hemiGround: '#4e5842',
    sunTint: '#fff8ea',
  },
  subtropical: {
    skyTop: '#0c4375',
    skyMid: '#3584bd',
    skyHorizon: '#d9ecf5',
    fogHex: '#d0e4ed',
    fogDensity: 0.00014,
    groundColor: '#366535',
    groundAccent: '#487944',
    hillFar: '#4b7369',
    hillNear: '#355c3c',
    dirtPatch: '#7d5336',
    treeType: 'palm',
    treeCanopy: '#2e6b30',
    treeCanopyAlt: '#3e7f3a',
    treeTrunk: '#6b4c35',
    hemiSky: '#a8d8f0',
    hemiGround: '#3d5c34',
    sunTint: '#fff6e3',
  },
  desert: {
    skyTop: '#164d80',
    skyMid: '#649ac4',
    skyHorizon: '#f5dfc0',
    fogHex: '#ebd2b0',
    fogDensity: 0.00017,
    groundColor: '#cfa564',
    groundAccent: '#dfbd82',
    hillFar: '#b89a70',
    hillNear: '#9f7d50',
    dirtPatch: '#b58449',
    treeType: 'scrub',
    treeCanopy: '#7a7846',
    treeCanopyAlt: '#8c8652',
    treeTrunk: '#665037',
    hemiSky: '#f5d9b8',
    hemiGround: '#a8834d',
    sunTint: '#ffe8bd',
  },
  plateau: {
    skyTop: '#0a3d7a',
    skyMid: '#2e76ba',
    skyHorizon: '#dce9f2',
    fogHex: '#d4e2eb',
    fogDensity: 0.00011,
    groundColor: '#69613a',
    groundAccent: '#7d7548',
    hillFar: '#596b75',
    hillNear: '#53583c',
    dirtPatch: '#8c563a',
    treeType: 'acacia',
    treeCanopy: '#4b5c34',
    treeCanopyAlt: '#5d6e3f',
    treeTrunk: '#523b26',
    hemiSky: '#a5ccf0',
    hemiGround: '#605836',
    sunTint: '#fff7e6',
  },
  savanna: {
    skyTop: '#0e4280',
    skyMid: '#3784c6',
    skyHorizon: '#e8efd9',
    fogHex: '#e1e8d3',
    fogDensity: 0.00012,
    groundColor: '#867e3e',
    groundAccent: '#9e9550',
    hillFar: '#6e7e7a',
    hillNear: '#626341',
    dirtPatch: '#9c5a35',
    treeType: 'acacia',
    treeCanopy: '#3e542a',
    treeCanopyAlt: '#526b36',
    treeTrunk: '#4d3522',
    hemiSky: '#b0d4ed',
    hemiGround: '#756a36',
    sunTint: '#fff2d6',
  },
  tropical: {
    skyTop: '#15466e',
    skyMid: '#4888b0',
    skyHorizon: '#cfe0df',
    fogHex: '#c6d9d6',
    fogDensity: 0.00018,
    groundColor: '#3a5e2e',
    groundAccent: '#4a703a',
    hillFar: '#4c6663',
    hillNear: '#3b5635',
    dirtPatch: '#993d28',
    treeType: 'palm',
    treeCanopy: '#295d26',
    treeCanopyAlt: '#3b7334',
    treeTrunk: '#61412b',
    hemiSky: '#a9ced1',
    hemiGround: '#3d522c',
    sunTint: '#ffefd4',
  },
  mediterranean: {
    skyTop: '#0a4482',
    skyMid: '#3b85c6',
    skyHorizon: '#e5edf2',
    fogHex: '#dce6ec',
    fogDensity: 0.00012,
    groundColor: '#967e51',
    groundAccent: '#ad9466',
    hillFar: '#7b8082',
    hillNear: '#7d6e50',
    dirtPatch: '#a86b3e',
    treeType: 'scrub',
    treeCanopy: '#57683e',
    treeCanopyAlt: '#6b7b4d',
    treeTrunk: '#543f2b',
    hemiSky: '#b3d4f0',
    hemiGround: '#7f6944',
    sunTint: '#fff4de',
  },
  kalahari: {
    skyTop: '#063370',
    skyMid: '#1f6eba',
    skyHorizon: '#dcebf9',
    fogHex: '#d5e6f5',
    fogDensity: 0.000075,
    groundColor: '#a86942',
    groundAccent: '#bf7c52',
    hillFar: '#946f61',
    hillNear: '#8a5940',
    dirtPatch: '#b85b35',
    treeType: 'acacia',
    treeCanopy: '#666b38',
    treeCanopyAlt: '#787b44',
    treeTrunk: '#543522',
    hemiSky: '#98c7f5',
    hemiGround: '#8e5737',
    sunTint: '#fff8ec',
    clearAir: true,
  },
  miombo: {
    skyTop: '#0d417a',
    skyMid: '#337ebc',
    skyHorizon: '#e0ecd9',
    fogHex: '#d8e6d2',
    fogDensity: 0.00012,
    groundColor: '#667035',
    groundAccent: '#7d8746',
    hillFar: '#5d736a',
    hillNear: '#4d5c37',
    dirtPatch: '#8c4c2f',
    treeType: 'acacia',
    treeCanopy: '#445a2b',
    treeCanopyAlt: '#566d36',
    treeTrunk: '#4d3724',
    hemiSky: '#abd1eb',
    hemiGround: '#596130',
    sunTint: '#fff5e0',
  },
};

export function createSkyTexture(
  palette: BiomePalette,
  isNight: boolean,
  isRaining: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  if (isNight) {
    grad.addColorStop(0.0, '#020612');
    grad.addColorStop(0.32, '#071124');
    grad.addColorStop(0.49, '#17253a');
    grad.addColorStop(0.54, '#0c1626');
    grad.addColorStop(1.0, '#040812');
  } else if (isRaining) {
    grad.addColorStop(0.0, '#2a3748');
    grad.addColorStop(0.3, '#4c5d72');
    grad.addColorStop(0.495, '#99a8b8');
    grad.addColorStop(0.54, '#6b7568');
    grad.addColorStop(1.0, '#3a423a');
  } else {
    grad.addColorStop(0.0, palette.skyTop);
    grad.addColorStop(0.32, palette.skyMid);
    grad.addColorStop(0.495, palette.skyHorizon);
    grad.addColorStop(0.525, palette.groundAccent);
    grad.addColorStop(1.0, palette.groundColor);
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 512);

  // Subtle sun disc halo in upper sky on clear/partly cloudy day
  if (!isNight && !isRaining) {
    const sunGrad = ctx.createRadialGradient(32, 168, 2, 32, 168, 36);
    sunGrad.addColorStop(0, 'rgba(255,248,220,0.45)');
    sunGrad.addColorStop(1, 'rgba(255,235,190,0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 128, 64, 80);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createGroundTexture(palette: BiomePalette): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = palette.groundColor;
  ctx.fillRect(0, 0, size, size);

  // Deterministic pseudo-random mottling for rich natural African terrain
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 38;
    ctx.fillStyle = i % 5 === 0 ? palette.dirtPatch : palette.groundAccent;
    ctx.globalAlpha = i % 5 === 0 ? 0.14 : 0.18;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.55 + rand() * 0.5), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine grass/sand grain speckles
  for (let i = 0; i < 3600; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(48, 48);
  tex.needsUpdate = true;
  return tex;
}
