import { useMemo } from 'react';
import { CircuitId } from '../../types/game';

interface CircuitPreviewPreset {
  sky: [string, string, string];
  sun: { x: number; y: number; r: number; color: string; glow: string };
  night?: boolean;
  clouds: 'clear' | 'puffy' | 'overcast' | 'dusk' | 'none';
  biome: 'forest' | 'desert' | 'urban' | 'harbor' | 'dunes' | 'alps' | 'lake' | 'plains';
  terrain: [string, string];
  runoff: string;
  kerbs: [string, string] | [string, string, string];
  curve: 'straight' | 'leftSweep' | 'rightSweep' | 'sCurve' | 'climbingS';
  landmark:
    | 'ferrisWheel'
    | 'cotaTower'
    | 'flameTowers'
    | 'yasHotel'
    | 'lotusRoof'
    | 'alpinePeaks'
    | 'harborYachts'
    | 'citySkyline'
    | 'forestArch'
    | 'stadiumBowl'
    | 'desertArch'
    | 'none';
  accent: string;
  water?: string;
  paulRicardStripes?: boolean;
  gantry?: boolean;
  trees?: 'pine' | 'palm' | 'deciduous' | 'none';
  seed: number;
}

const CIRCUIT_PRESETS: Record<CircuitId, CircuitPreviewPreset> = {
  melbourne: {
    sky: ['#1e6091', '#4aa3df', '#b8e0f5'],
    sun: { x: 0.78, y: 0.24, r: 16, color: '#fff9e6', glow: 'rgba(255, 240, 190, 0.35)' },
    clouds: 'puffy',
    biome: 'lake',
    terrain: ['#2b5f3c', '#1f492d'],
    runoff: '#37473e',
    kerbs: ['#0b875b', '#facc15'],
    curve: 'leftSweep',
    landmark: 'citySkyline',
    accent: '#0284c7',
    water: '#1e6e8c',
    gantry: true,
    trees: 'deciduous',
    seed: 11,
  },
  shanghai: {
    sky: ['#3b5e85', '#7ea1c4', '#cfdbe6'],
    sun: { x: 0.25, y: 0.26, r: 15, color: '#fff4e0', glow: 'rgba(255, 224, 178, 0.26)' },
    clouds: 'overcast',
    biome: 'plains',
    terrain: ['#32593b', '#26442d'],
    runoff: '#4a5568',
    kerbs: ['#dc2626', '#f8fafc'],
    curve: 'rightSweep',
    landmark: 'lotusRoof',
    accent: '#e2231a',
    gantry: true,
    trees: 'deciduous',
    seed: 22,
  },
  suzuka: {
    sky: ['#2563a8', '#5fa4db', '#cbe6f7'],
    sun: { x: 0.22, y: 0.25, r: 15, color: '#fffbe8', glow: 'rgba(255, 240, 185, 0.32)' },
    clouds: 'puffy',
    biome: 'forest',
    terrain: ['#295a35', '#1d4327'],
    runoff: '#9a8c72',
    kerbs: ['#dc2626', '#f8fafc'],
    curve: 'sCurve',
    landmark: 'ferrisWheel',
    accent: '#ef4444',
    trees: 'pine',
    seed: 33,
  },
  bahrain: {
    sky: ['#070b18', '#111b36', '#2a223b'],
    sun: { x: 0.72, y: 0.2, r: 10, color: '#fef3c7', glow: 'rgba(251, 191, 36, 0.22)' },
    night: true,
    clouds: 'none',
    biome: 'desert',
    terrain: ['#7d5f41', '#5a422b'],
    runoff: '#3a342e',
    kerbs: ['#dc2626', '#f8fafc'],
    curve: 'straight',
    landmark: 'desertArch',
    accent: '#dc2626',
    gantry: true,
    trees: 'palm',
    seed: 44,
  },
  canada: {
    sky: ['#24629c', '#5ca2db', '#c5e3f6'],
    sun: { x: 0.74, y: 0.24, r: 16, color: '#fffdf2', glow: 'rgba(255, 247, 210, 0.32)' },
    clouds: 'puffy',
    biome: 'lake',
    terrain: ['#2d6139', '#21472a'],
    runoff: '#475569',
    kerbs: ['#dc2626', '#f8fafc'],
    curve: 'straight',
    landmark: 'citySkyline',
    accent: '#ef4444',
    water: '#1e5b82',
    gantry: true,
    trees: 'deciduous',
    seed: 55,
  },
  monaco: {
    sky: ['#0e5a9e', '#3898db', '#bde4fb'],
    sun: { x: 0.82, y: 0.22, r: 17, color: '#fffce8', glow: 'rgba(255, 244, 196, 0.4)' },
    clouds: 'clear',
    biome: 'harbor',
    terrain: ['#5a6270', '#3f4652'],
    runoff: '#334155',
    kerbs: ['#dc2626', '#f8fafc'],
    curve: 'rightSweep',
    landmark: 'harborYachts',
    accent: '#ef4444',
    water: '#0c7fb0',
    trees: 'palm',
    seed: 66,
  },
  barcelona: {
    sky: ['#2264a3', '#60a6de', '#f2dec0'],
    sun: { x: 0.76, y: 0.26, r: 18, color: '#fff6d6', glow: 'rgba(255, 219, 130, 0.38)' },
    clouds: 'clear',
    biome: 'plains',
    terrain: ['#7a7846', '#565934'],
    runoff: '#8e7f63',
    kerbs: ['#dc2626', '#facc15'],
    curve: 'leftSweep',
    landmark: 'forestArch',
    accent: '#eab308',
    gantry: true,
    trees: 'pine',
    seed: 77,
  },
  austria: {
    sky: ['#1e5791', '#5ca0d6', '#d2e8f6'],
    sun: { x: 0.26, y: 0.24, r: 15, color: '#fffce8', glow: 'rgba(255, 245, 200, 0.32)' },
    clouds: 'puffy',
    biome: 'alps',
    terrain: ['#2f6b36', '#214d27'],
    runoff: '#486043',
    kerbs: ['#dc2626', '#f8fafc'],
    curve: 'climbingS',
    landmark: 'alpinePeaks',
    accent: '#dc2626',
    trees: 'pine',
    seed: 88,
  },
  silverstone: {
    sky: ['#3e536e', '#6f859e', '#c6d1dc'],
    sun: { x: 0.68, y: 0.28, r: 14, color: '#f8fafc', glow: 'rgba(226, 232, 240, 0.24)' },
    clouds: 'overcast',
    biome: 'plains',
    terrain: ['#325937', '#254229'],
    runoff: '#4d5b54',
    kerbs: ['#18181b', '#f8fafc'],
    curve: 'sCurve',
    landmark: 'forestArch',
    accent: '#2563eb',
    gantry: true,
    trees: 'deciduous',
    seed: 99,
  },
  spa: {
    sky: ['#2e4c6b', '#5d7c99', '#b8cad8'],
    sun: { x: 0.24, y: 0.28, r: 13, color: '#f1f5f9', glow: 'rgba(203, 213, 225, 0.25)' },
    clouds: 'overcast',
    biome: 'forest',
    terrain: ['#214b2d', '#16351f'],
    runoff: '#3a4a40',
    kerbs: ['#eab308', '#dc2626'],
    curve: 'climbingS',
    landmark: 'alpinePeaks',
    accent: '#eab308',
    trees: 'pine',
    seed: 111,
  },
  portimao: {
    sky: ['#1e5fa0', '#589cd6', '#f0cf9e'],
    sun: { x: 0.78, y: 0.27, r: 18, color: '#fff3cc', glow: 'rgba(255, 200, 110, 0.36)' },
    clouds: 'clear',
    biome: 'dunes',
    terrain: ['#7d7049', '#5a5035'],
    runoff: '#948364',
    kerbs: ['#dc2626', '#f8fafc'],
    curve: 'climbingS',
    landmark: 'forestArch',
    accent: '#dc2626',
    trees: 'pine',
    seed: 122,
  },
  zandvoort: {
    sky: ['#2b6da3', '#6ca8d4', '#d8e3ec'],
    sun: { x: 0.72, y: 0.25, r: 15, color: '#fff7e0', glow: 'rgba(255, 222, 160, 0.34)' },
    clouds: 'puffy',
    biome: 'dunes',
    terrain: ['#b39a68', '#8a734a'],
    runoff: '#9e8a62',
    kerbs: ['#dc2626', '#f8fafc'],
    curve: 'rightSweep',
    landmark: 'stadiumBowl',
    accent: '#f97316',
    water: '#2b6f8f',
    trees: 'none',
    seed: 133,
  },
  hungaroring: {
    sky: ['#2566a6', '#61a5db', '#e6dec4'],
    sun: { x: 0.76, y: 0.25, r: 16, color: '#fff8de', glow: 'rgba(255, 232, 168, 0.36)' },
    clouds: 'clear',
    biome: 'plains',
    terrain: ['#4b6e3c', '#354f2a'],
    runoff: '#6b7556',
    kerbs: ['#dc2626', '#f8fafc', '#15803d'],
    curve: 'sCurve',
    landmark: 'stadiumBowl',
    accent: '#e11d48',
    trees: 'deciduous',
    seed: 144,
  },
  monza: {
    sky: ['#1e5fa1', '#5ca2dc', '#cce6f6'],
    sun: { x: 0.75, y: 0.24, r: 16, color: '#fff9e6', glow: 'rgba(255, 236, 179, 0.35)' },
    clouds: 'puffy',
    biome: 'forest',
    terrain: ['#245431', '#183c23'],
    runoff: '#425243',
    kerbs: ['#15803d', '#f8fafc', '#dc2626'],
    curve: 'straight',
    landmark: 'forestArch',
    accent: '#15803d',
    gantry: true,
    trees: 'pine',
    seed: 155,
  },
  paulRicard: {
    sky: ['#1565a8', '#4fa3e3', '#c8e7fb'],
    sun: { x: 0.8, y: 0.22, r: 16, color: '#fffde8', glow: 'rgba(255, 244, 195, 0.38)' },
    clouds: 'clear',
    biome: 'plains',
    terrain: ['#4e6e48', '#395235'],
    runoff: '#1d4ed8',
    kerbs: ['#dc2626', '#f8fafc'],
    curve: 'leftSweep',
    landmark: 'forestArch',
    accent: '#2563eb',
    paulRicardStripes: true,
    trees: 'pine',
    seed: 166,
  },
  hockenheim: {
    sky: ['#2c6294', '#6aa3cf', '#d4e6f2'],
    sun: { x: 0.28, y: 0.26, r: 15, color: '#fffce8', glow: 'rgba(255, 242, 200, 0.3)' },
    clouds: 'puffy',
    biome: 'forest',
    terrain: ['#285936', '#1c4026'],
    runoff: '#44504a',
    kerbs: ['#dc2626', '#f8fafc'],
    curve: 'rightSweep',
    landmark: 'stadiumBowl',
    accent: '#eab308',
    trees: 'pine',
    seed: 177,
  },
  baku: {
    sky: ['#285d94', '#6a9ec9', '#e8d0b5'],
    sun: { x: 0.78, y: 0.28, r: 17, color: '#fff3d1', glow: 'rgba(255, 208, 140, 0.35)' },
    clouds: 'dusk',
    biome: 'urban',
    terrain: ['#635e54', '#47433c'],
    runoff: '#3a3f4a',
    kerbs: ['#dc2626', '#f8fafc'],
    curve: 'straight',
    landmark: 'flameTowers',
    accent: '#0ea5e9',
    water: '#1e6485',
    gantry: true,
    trees: 'none',
    seed: 188,
  },
  istanbul: {
    sky: ['#2e5f96', '#6da1d1', '#ebd7bc'],
    sun: { x: 0.74, y: 0.26, r: 16, color: '#fff5d6', glow: 'rgba(255, 218, 150, 0.32)' },
    clouds: 'puffy',
    biome: 'plains',
    terrain: ['#666b43', '#494e30'],
    runoff: '#7d735c',
    kerbs: ['#dc2626', '#f8fafc'],
    curve: 'leftSweep',
    landmark: 'stadiumBowl',
    accent: '#e2231a',
    trees: 'pine',
    seed: 199,
  },
  sepang: {
    sky: ['#20558f', '#528cc2', '#c8d6e3'],
    sun: { x: 0.7, y: 0.25, r: 15, color: '#fffce8', glow: 'rgba(255, 240, 195, 0.3)' },
    clouds: 'overcast',
    biome: 'forest',
    terrain: ['#295c38', '#1d4429'],
    runoff: '#48524b',
    kerbs: ['#dc2626', '#f8fafc'],
    curve: 'straight',
    landmark: 'lotusRoof',
    accent: '#dc2626',
    gantry: true,
    trees: 'palm',
    seed: 211,
  },
  singapore: {
    sky: ['#050814', '#0f1833', '#231a3d'],
    sun: { x: 0.24, y: 0.2, r: 9, color: '#e0f2fe', glow: 'rgba(56, 189, 248, 0.2)' },
    night: true,
    clouds: 'none',
    biome: 'urban',
    terrain: ['#1d2433', '#131824'],
    runoff: '#262d3d',
    kerbs: ['#dc2626', '#f8fafc'],
    curve: 'rightSweep',
    landmark: 'ferrisWheel',
    accent: '#e11d48',
    water: '#0c2742',
    gantry: true,
    trees: 'palm',
    seed: 222,
  },
  austin: {
    sky: ['#2262a3', '#5f9ed6', '#e6dac5'],
    sun: { x: 0.24, y: 0.24, r: 16, color: '#fff7de', glow: 'rgba(255, 224, 150, 0.35)' },
    clouds: 'clear',
    biome: 'plains',
    terrain: ['#6e7045', '#4e5231'],
    runoff: '#2f5f9e',
    kerbs: ['#dc2626', '#f8fafc', '#1d4ed8'],
    curve: 'climbingS',
    landmark: 'cotaTower',
    accent: '#2563eb',
    trees: 'deciduous',
    seed: 233,
  },
  mexico: {
    sky: ['#1e5694', '#5694cf', '#ead5ba'],
    sun: { x: 0.78, y: 0.26, r: 17, color: '#fff3cc', glow: 'rgba(255, 214, 130, 0.34)' },
    clouds: 'dusk',
    biome: 'urban',
    terrain: ['#3c5c39', '#2b4229'],
    runoff: '#4a5568',
    kerbs: ['#15803d', '#f8fafc', '#dc2626'],
    curve: 'straight',
    landmark: 'stadiumBowl',
    accent: '#15803d',
    gantry: true,
    trees: 'deciduous',
    seed: 244,
  },
  interlagos: {
    sky: ['#1f5e9e', '#56a0d9', '#d2e5f5'],
    sun: { x: 0.26, y: 0.24, r: 16, color: '#fff8de', glow: 'rgba(255, 232, 165, 0.34)' },
    clouds: 'puffy',
    biome: 'urban',
    terrain: ['#2d6338', '#204828'],
    runoff: '#455449',
    kerbs: ['#16a34a', '#facc15', '#f8fafc'],
    curve: 'sCurve',
    landmark: 'citySkyline',
    accent: '#16a34a',
    trees: 'palm',
    seed: 255,
  },
  abuDhabi: {
    sky: ['#09122a', '#16284d', '#3e2d4a'],
    sun: { x: 0.74, y: 0.24, r: 12, color: '#bae6fd', glow: 'rgba(14, 165, 233, 0.26)' },
    night: true,
    clouds: 'dusk',
    biome: 'desert',
    terrain: ['#6e5742', '#4c3b2c'],
    runoff: '#0c7fb0',
    kerbs: ['#dc2626', '#f8fafc'],
    curve: 'leftSweep',
    landmark: 'yasHotel',
    accent: '#0ea5e9',
    water: '#0c4f75',
    gantry: true,
    trees: 'palm',
    seed: 266,
  },
};

const W = 384;
const H = 216;
const previewCache = new Map<CircuitId, string>();

function makeRng(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getRoadCenterX(curve: CircuitPreviewPreset['curve'], u: number): number {
  // u = 0 at horizon, u = 1 at bottom foreground
  const p = 1 - u;
  switch (curve) {
    case 'straight':
      return W * 0.5 + Math.sin(p * Math.PI) * 14;
    case 'leftSweep':
      return W * 0.56 - p * p * 102 + u * 8;
    case 'rightSweep':
      return W * 0.44 + p * p * 102 - u * 8;
    case 'sCurve':
      return W * 0.5 + Math.sin(p * Math.PI * 1.65) * 62 * (0.35 + p * 0.65);
    case 'climbingS':
      return W * 0.49 - Math.sin(p * Math.PI * 1.35) * 66 * (0.4 + p * 0.6);
  }
}

function getRoadHalfWidth(u: number): number {
  return 7 + Math.pow(u, 1.55) * 138;
}

function getRoadY(curve: CircuitPreviewPreset['curve'], u: number, horizonY: number): number {
  const baseY = horizonY + u * (H - horizonY + 8);
  if (curve === 'climbingS') {
    return baseY - Math.sin(u * Math.PI) * 14;
  }
  return baseY;
}

function drawCircuitCanvas(preset: CircuitPreviewPreset): string {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const rng = makeRng(preset.seed);
  const horizonY = preset.curve === 'climbingS' ? H * 0.42 : H * 0.46;

  // 1. Sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 10);
  skyGrad.addColorStop(0, preset.sky[0]);
  skyGrad.addColorStop(0.55, preset.sky[1]);
  skyGrad.addColorStop(1, preset.sky[2]);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, horizonY + 14);

  // 2. Stars (night circuits) or sun/moon glow + clouds
  if (preset.night) {
    for (let i = 0; i < 48; i++) {
      const sx = rng() * W;
      const sy = rng() * (horizonY * 0.78);
      const sr = 0.5 + rng() * 1.1;
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.25 + rng() * 0.6).toFixed(2)})`;
      ctx.fillRect(sx, sy, sr, sr);
    }
  }

  const sunX = preset.sun.x * W;
  const sunY = preset.sun.y * H;
  const halo = ctx.createRadialGradient(sunX, sunY, preset.sun.r * 0.2, sunX, sunY, preset.sun.r * 5.2);
  halo.addColorStop(0, preset.sun.glow);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - preset.sun.r * 5.2, sunY - preset.sun.r * 5.2, preset.sun.r * 10.4, preset.sun.r * 10.4);

  ctx.beginPath();
  ctx.arc(sunX, sunY, preset.sun.r * (preset.night ? 0.68 : 0.9), 0, Math.PI * 2);
  ctx.fillStyle = preset.sun.color;
  ctx.fill();

  if (preset.clouds !== 'none') {
    const cloudCount = preset.clouds === 'overcast' ? 7 : 4;
    for (let i = 0; i < cloudCount; i++) {
      const cx = (i / cloudCount) * W + (rng() - 0.5) * 60;
      const cy = 18 + rng() * (horizonY - 38);
      const cw = 48 + rng() * 68;
      const ch = 10 + rng() * 10;
      ctx.fillStyle =
        preset.clouds === 'overcast'
          ? 'rgba(226, 232, 240, 0.28)'
          : preset.clouds === 'dusk'
            ? 'rgba(251, 191, 130, 0.2)'
            : 'rgba(255, 255, 255, 0.24)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - cw * 0.35, cy + 4, cw * 0.55, ch * 0.72, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + cw * 0.38, cy + 3, cw * 0.5, ch * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 3. Distant horizon hills / mountains
  if (preset.landmark === 'alpinePeaks') {
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 4);
    for (let x = 0; x <= W; x += 24) {
      const h = 18 + Math.sin(x * 0.032 + preset.seed) * 14 + Math.cos(x * 0.075) * 8;
      ctx.lineTo(x, horizonY - h);
    }
    ctx.lineTo(W, horizonY + 4);
    ctx.closePath();
    ctx.fillStyle = preset.biome === 'alps' ? '#3d5873' : '#2a414d';
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 4);
    for (let x = 0; x <= W; x += 28) {
      const amp = preset.biome === 'desert' ? 12 : preset.biome === 'forest' ? 14 : 9;
      const h = 6 + Math.sin(x * 0.024 + preset.seed) * amp * 0.65 + amp * 0.45;
      ctx.lineTo(x, horizonY - h);
    }
    ctx.lineTo(W, horizonY + 4);
    ctx.closePath();
    ctx.fillStyle = preset.night
      ? '#161c2e'
      : preset.biome === 'desert'
        ? '#8c6e4e'
        : preset.biome === 'urban' || preset.biome === 'harbor'
          ? '#4b5c73'
          : '#2f5241';
    ctx.fill();
  }

  // 4. Signature Landmarks (city skyline, ferris wheel, tower, yas hotel, lotus roof, etc.)
  const drawCityBlock = (bx: number, bw: number, bh: number, col: string, litWindows: boolean) => {
    ctx.fillStyle = col;
    ctx.fillRect(bx, horizonY - bh, bw, bh + 2);
    if (litWindows) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.55)';
      for (let wy = horizonY - bh + 4; wy < horizonY - 4; wy += 6) {
        for (let wx = bx + 3; wx < bx + bw - 3; wx += 5) {
          if (rng() > 0.45) ctx.fillRect(wx, wy, 2, 2.5);
        }
      }
    }
  };

  if (preset.landmark === 'citySkyline' || preset.landmark === 'harborYachts') {
    const baseCol = preset.night ? '#111827' : '#334155';
    for (let i = 0; i < 14; i++) {
      const bw = 12 + rng() * 20;
      const bx = i * 28 + (rng() - 0.5) * 10;
      const bh = 16 + rng() * (preset.landmark === 'harborYachts' ? 28 : 42);
      drawCityBlock(bx, bw, bh, baseCol, Boolean(preset.night));
    }
  } else if (preset.landmark === 'flameTowers') {
    for (let i = 0; i < 12; i++) {
      drawCityBlock(i * 34, 16 + rng() * 14, 14 + rng() * 20, '#3b4352', false);
    }
    const drawFlame = (fx: number, h: number) => {
      ctx.beginPath();
      ctx.moveTo(fx - 9, horizonY);
      ctx.quadraticCurveTo(fx - 12, horizonY - h * 0.55, fx + 2, horizonY - h);
      ctx.quadraticCurveTo(fx + 10, horizonY - h * 0.55, fx + 7, horizonY);
      ctx.closePath();
      const fg = ctx.createLinearGradient(fx, horizonY - h, fx, horizonY);
      fg.addColorStop(0, '#38bdf8');
      fg.addColorStop(1, '#1e3a5f');
      ctx.fillStyle = fg;
      ctx.fill();
    };
    drawFlame(W * 0.24, 52);
    drawFlame(W * 0.3, 62);
    drawFlame(W * 0.36, 46);
  } else if (preset.landmark === 'ferrisWheel') {
    if (preset.night) {
      for (let i = 0; i < 16; i++) {
        drawCityBlock(i * 25, 14 + rng() * 14, 18 + rng() * 44, '#0f172a', true);
      }
    }
    const wx = preset.night ? W * 0.78 : W * 0.22;
    const wy = horizonY - 34;
    const wr = 26;
    ctx.strokeStyle = preset.night ? 'rgba(56, 189, 248, 0.85)' : 'rgba(241, 245, 249, 0.88)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(wx, wy, wr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
    for (let s = 0; s < 10; s++) {
      const ang = (s / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + Math.cos(ang) * wr, wy + Math.sin(ang) * wr);
      ctx.stroke();
    }
    ctx.strokeStyle = preset.night ? '#334155' : '#64748b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(wx - 14, horizonY + 2);
    ctx.lineTo(wx, wy);
    ctx.lineTo(wx + 14, horizonY + 2);
    ctx.stroke();
  } else if (preset.landmark === 'cotaTower') {
    const tx = W * 0.76;
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(tx - 4, horizonY + 2);
    ctx.lineTo(tx - 2, horizonY - 68);
    ctx.lineTo(tx + 2, horizonY - 68);
    ctx.lineTo(tx + 4, horizonY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(tx, horizonY - 58, 12, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(tx, horizonY - 72);
    ctx.lineTo(tx - 10, horizonY - 58);
    ctx.lineTo(tx + 10, horizonY - 58);
    ctx.closePath();
    ctx.fill();
  } else if (preset.landmark === 'yasHotel') {
    const hx = W * 0.62;
    const hy = horizonY;
    const hg = ctx.createLinearGradient(hx - 60, hy - 34, hx + 60, hy);
    hg.addColorStop(0, '#0ea5e9');
    hg.addColorStop(0.5, '#6366f1');
    hg.addColorStop(1, '#ec4899');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(hx - 62, hy);
    ctx.quadraticCurveTo(hx - 20, hy - 36, hx, hy - 20);
    ctx.quadraticCurveTo(hx + 28, hy - 38, hx + 62, hy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
  } else if (preset.landmark === 'lotusRoof') {
    const gx = W * 0.28;
    ctx.fillStyle = '#e2e8f0';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + i * 28 - 18, horizonY - 12);
      ctx.quadraticCurveTo(gx + i * 28, horizonY - 34, gx + i * 28 + 18, horizonY - 12);
      ctx.lineTo(gx + i * 28 + 15, horizonY);
      ctx.lineTo(gx + i * 28 - 15, horizonY);
      ctx.closePath();
      ctx.fill();
    }
  } else if (preset.landmark === 'desertArch') {
    const bx = W * 0.26;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx - 16, horizonY - 46, 32, 48);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(bx - 12, horizonY - 40, 24, 4);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.6)';
    ctx.fillRect(bx - 11, horizonY - 30, 22, 16);
  }

  // 5. Optional water band (lake/harbor/sea)
  if (preset.water) {
    ctx.fillStyle = preset.water;
    ctx.fillRect(0, horizonY - 2, W, 24);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (let i = 0; i < 12; i++) {
      ctx.fillRect(rng() * W, horizonY + 2 + rng() * 14, 18 + rng() * 24, 1.2);
    }
  }

  // 6. Ground terrain gradient
  const terrainGrad = ctx.createLinearGradient(0, horizonY, 0, H);
  terrainGrad.addColorStop(0, preset.terrain[0]);
  terrainGrad.addColorStop(1, preset.terrain[1]);
  ctx.fillStyle = terrainGrad;
  ctx.fillRect(0, horizonY + (preset.water ? 14 : 0), W, H - horizonY);

  // 7. Runoff / outer shoulder band along track
  const steps = 64;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const cx = getRoadCenterX(preset.curve, u);
    const hw = getRoadHalfWidth(u) * 1.48;
    const y = getRoadY(preset.curve, u, horizonY);
    if (i === 0) ctx.moveTo(cx - hw, y);
    else ctx.lineTo(cx - hw, y);
  }
  for (let i = steps; i >= 0; i--) {
    const u = i / steps;
    const cx = getRoadCenterX(preset.curve, u);
    const hw = getRoadHalfWidth(u) * 1.48;
    const y = getRoadY(preset.curve, u, horizonY);
    ctx.lineTo(cx + hw, y);
  }
  ctx.closePath();
  ctx.fillStyle = preset.runoff;
  ctx.fill();

  // Paul Ricard signature red/blue painted stripes inside runoff
  if (preset.paulRicardStripes) {
    for (let i = 2; i < steps; i += 2) {
      const u0 = i / steps;
      const u1 = (i + 1) / steps;
      const y0 = getRoadY(preset.curve, u0, horizonY);
      const y1 = getRoadY(preset.curve, u1, horizonY);
      const c0 = getRoadCenterX(preset.curve, u0);
      const c1 = getRoadCenterX(preset.curve, u1);
      const rw0 = getRoadHalfWidth(u0);
      const rw1 = getRoadHalfWidth(u1);
      ctx.fillStyle = (i / 2) % 2 === 0 ? '#ef4444' : '#38bdf8';
      // Left stripe
      ctx.beginPath();
      ctx.moveTo(c0 - rw0 * 1.4, y0);
      ctx.lineTo(c0 - rw0 * 1.12, y0);
      ctx.lineTo(c1 - rw1 * 1.12, y1);
      ctx.lineTo(c1 - rw1 * 1.4, y1);
      ctx.closePath();
      ctx.fill();
      // Right stripe
      ctx.beginPath();
      ctx.moveTo(c0 + rw0 * 1.12, y0);
      ctx.lineTo(c0 + rw0 * 1.4, y0);
      ctx.lineTo(c1 + rw1 * 1.4, y1);
      ctx.lineTo(c1 + rw1 * 1.12, y1);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 8. Dark Formula GP asphalt ribbon
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const cx = getRoadCenterX(preset.curve, u);
    const hw = getRoadHalfWidth(u);
    const y = getRoadY(preset.curve, u, horizonY);
    if (i === 0) ctx.moveTo(cx - hw, y);
    else ctx.lineTo(cx - hw, y);
  }
  for (let i = steps; i >= 0; i--) {
    const u = i / steps;
    const cx = getRoadCenterX(preset.curve, u);
    const hw = getRoadHalfWidth(u);
    const y = getRoadY(preset.curve, u, horizonY);
    ctx.lineTo(cx + hw, y);
  }
  ctx.closePath();
  const roadGrad = ctx.createLinearGradient(0, horizonY, 0, H);
  roadGrad.addColorStop(0, preset.night ? '#1c2028' : '#262930');
  roadGrad.addColorStop(1, preset.night ? '#12151b' : '#181a1f');
  ctx.fillStyle = roadGrad;
  ctx.fill();

  // Subtle darker rubberized racing line
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const cx = getRoadCenterX(preset.curve, u);
    const hw = getRoadHalfWidth(u) * 0.42;
    const y = getRoadY(preset.curve, u, horizonY);
    if (i === 0) ctx.moveTo(cx - hw, y);
    else ctx.lineTo(cx - hw, y);
  }
  for (let i = steps; i >= 0; i--) {
    const u = i / steps;
    const cx = getRoadCenterX(preset.curve, u);
    const hw = getRoadHalfWidth(u) * 0.42;
    const y = getRoadY(preset.curve, u, horizonY);
    ctx.lineTo(cx + hw, y);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fill();

  // 9. Alternating country-specific kerbs
  const kerbColors = preset.kerbs;
  const kerbSegments = 22;
  for (let i = 0; i < kerbSegments; i++) {
    const u0 = Math.pow(i / kerbSegments, 1.35);
    const u1 = Math.pow((i + 1) / kerbSegments, 1.35);
    const y0 = getRoadY(preset.curve, u0, horizonY);
    const y1 = getRoadY(preset.curve, u1, horizonY);
    const c0 = getRoadCenterX(preset.curve, u0);
    const c1 = getRoadCenterX(preset.curve, u1);
    const rw0 = getRoadHalfWidth(u0);
    const rw1 = getRoadHalfWidth(u1);
    const kw0 = Math.max(1.2, rw0 * 0.095);
    const kw1 = Math.max(1.2, rw1 * 0.095);
    ctx.fillStyle = kerbColors[i % kerbColors.length];

    // Left kerb
    ctx.beginPath();
    ctx.moveTo(c0 - rw0 - kw0, y0);
    ctx.lineTo(c0 - rw0 + kw0 * 0.12, y0);
    ctx.lineTo(c1 - rw1 + kw1 * 0.12, y1);
    ctx.lineTo(c1 - rw1 - kw1, y1);
    ctx.closePath();
    ctx.fill();

    // Right kerb
    ctx.beginPath();
    ctx.moveTo(c0 + rw0 - kw0 * 0.12, y0);
    ctx.lineTo(c0 + rw0 + kw0, y0);
    ctx.lineTo(c1 + rw1 + kw1, y1);
    ctx.lineTo(c1 + rw1 - kw1 * 0.12, y1);
    ctx.closePath();
    ctx.fill();
  }

  // Crisp white track edge lines
  const drawEdgeLine = (side: -1 | 1) => {
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const cx = getRoadCenterX(preset.curve, u) + side * (getRoadHalfWidth(u) * 0.96);
      const y = getRoadY(preset.curve, u, horizonY);
      if (i === 0) ctx.moveTo(cx, y);
      else ctx.lineTo(cx, y);
    }
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  };
  drawEdgeLine(-1);
  drawEdgeLine(1);

  // Subtle checkered start/finish stripe & grid box hints on main-straight/gantry tracks
  if (preset.gantry) {
    const ug = 0.56;
    const yg = getRoadY(preset.curve, ug, horizonY);
    const cg = getRoadCenterX(preset.curve, ug);
    const hwg = getRoadHalfWidth(ug) * 0.93;
    const cols = 12;
    const cw = (hwg * 2) / cols;
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = c % 2 === 0 ? 'rgba(255,255,255,0.72)' : 'rgba(15,23,42,0.72)';
      ctx.fillRect(cg - hwg + c * cw, yg - 2, cw, 3.5);
    }
    // Foreground subtle starting grid boxes
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.lineWidth = 1.2;
    [
      { u: 0.72, side: -0.45 },
      { u: 0.82, side: 0.45 },
    ].forEach((b) => {
      const yb = getRoadY(preset.curve, b.u, horizonY);
      const cb = getRoadCenterX(preset.curve, b.u) + b.side * getRoadHalfWidth(b.u);
      const bw = 14 + b.u * 14;
      ctx.beginPath();
      ctx.moveTo(cb - bw * 0.5, yb + 7);
      ctx.lineTo(cb - bw * 0.5, yb - 4);
      ctx.lineTo(cb + bw * 0.5, yb - 4);
      ctx.lineTo(cb + bw * 0.5, yb + 7);
      ctx.stroke();
    });
  }

  // 10. Trackside grandstand on left/right side
  const drawGrandstand = (side: -1 | 1) => {
    const u0 = 0.24;
    const u1 = 0.52;
    const y0 = getRoadY(preset.curve, u0, horizonY);
    const y1 = getRoadY(preset.curve, u1, horizonY);
    const x0 = getRoadCenterX(preset.curve, u0) + side * (getRoadHalfWidth(u0) * 1.48);
    const x1 = getRoadCenterX(preset.curve, u1) + side * (getRoadHalfWidth(u1) * 1.48);
    const back0 = x0 + side * 34;
    const back1 = x1 + side * 56;
    ctx.fillStyle = preset.night ? '#1f2937' : '#334155';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(back0, y0 - 14);
    ctx.lineTo(back1, y1 - 24);
    ctx.lineTo(x1, y1);
    ctx.closePath();
    ctx.fill();
    // Canopy roof with circuit accent stripe
    ctx.fillStyle = preset.night ? '#334155' : '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(x0, y0 - 16);
    ctx.lineTo(back0, y0 - 20);
    ctx.lineTo(back1, y1 - 36);
    ctx.lineTo(x1, y1 - 28);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = preset.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, y0 - 15);
    ctx.lineTo(x1, y1 - 27);
    ctx.stroke();
  };
  drawGrandstand(preset.curve === 'rightSweep' ? -1 : 1);

  // 11. Trackside trees (pine / palm / deciduous)
  if (preset.trees && preset.trees !== 'none') {
    const treeSide: -1 | 1 = preset.curve === 'rightSweep' ? 1 : -1;
    for (let i = 0; i < 10; i++) {
      const u = 0.08 + (i / 10) * 0.56;
      const ty = getRoadY(preset.curve, u, horizonY);
      const tx =
        getRoadCenterX(preset.curve, u) +
        treeSide * (getRoadHalfWidth(u) * 1.56 + 10 + rng() * 34);
      const s = 0.55 + u * 1.2;
      if (preset.trees === 'pine') {
        ctx.fillStyle = preset.night ? '#12241c' : '#184228';
        ctx.beginPath();
        ctx.moveTo(tx, ty - 24 * s);
        ctx.lineTo(tx - 9 * s, ty + 2);
        ctx.lineTo(tx + 9 * s, ty + 2);
        ctx.closePath();
        ctx.fill();
      } else if (preset.trees === 'palm') {
        ctx.strokeStyle = preset.night ? '#261e1a' : '#574231';
        ctx.lineWidth = 2 * s;
        ctx.beginPath();
        ctx.moveTo(tx, ty + 2);
        ctx.quadraticCurveTo(tx + 3 * s, ty - 12 * s, tx, ty - 22 * s);
        ctx.stroke();
        ctx.strokeStyle = preset.night ? '#173828' : '#2f7044';
        ctx.lineWidth = 1.6 * s;
        for (let f = -2; f <= 2; f++) {
          ctx.beginPath();
          ctx.moveTo(tx, ty - 22 * s);
          ctx.quadraticCurveTo(tx + f * 7 * s, ty - 26 * s, tx + f * 10 * s, ty - 17 * s);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = preset.night ? '#1a2e22' : '#265c36';
        ctx.beginPath();
        ctx.arc(tx, ty - 12 * s, 9 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // 12. Start/Finish gantry arch (slim broadcast silhouette)
  if (preset.gantry) {
    const ug = 0.34;
    const yg = getRoadY(preset.curve, ug, horizonY);
    const cg = getRoadCenterX(preset.curve, ug);
    const hwg = getRoadHalfWidth(ug) * 1.15;
    const gh = 26;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cg - hwg, yg + 2);
    ctx.lineTo(cg - hwg, yg - gh);
    ctx.lineTo(cg + hwg, yg - gh);
    ctx.lineTo(cg + hwg, yg + 2);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cg - hwg * 0.45, yg - gh - 4, hwg * 0.9, 8);
    for (let li = 0; li < 5; li++) {
      const lx = cg - hwg * 0.32 + li * (hwg * 0.16);
      ctx.fillStyle = li < 2 ? '#ef4444' : '#334155';
      ctx.beginPath();
      ctx.arc(lx, yg - gh, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 13. Floodlight towers & glowing light cones on night circuits
  if (preset.night) {
    [0.14, 0.32, 0.56].forEach((u) => {
      [-1, 1].forEach((side) => {
        const ly = getRoadY(preset.curve, u, horizonY);
        const lx = getRoadCenterX(preset.curve, u) + side * (getRoadHalfWidth(u) * 1.54);
        const lh = 22 + u * 36;
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx, ly - lh);
        ctx.stroke();
        const lg = ctx.createRadialGradient(lx, ly - lh, 1, lx, ly - lh, 20 + u * 18);
        lg.addColorStop(0, 'rgba(255, 250, 224, 0.92)');
        lg.addColorStop(0.25, 'rgba(254, 243, 199, 0.34)');
        lg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, ly - lh, 20 + u * 18, 0, Math.PI * 2);
        ctx.fill();
      });
    });
  }

  // 14. Subtle photographic edge vignette for crisp framed look
  const vig = ctx.createRadialGradient(W * 0.5, H * 0.52, W * 0.25, W * 0.5, H * 0.5, W * 0.68);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(4, 8, 16, 0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  try {
    const webp = canvas.toDataURL('image/webp', 0.86);
    if (webp.startsWith('data:image/webp')) return webp;
  } catch {
    // Fallback below
  }
  return canvas.toDataURL('image/jpeg', 0.85);
}

function getCircuitPreviewDataUrl(circuitId: CircuitId): string | null {
  const cached = previewCache.get(circuitId);
  if (cached) return cached;
  if (typeof document === 'undefined') return null;
  try {
    const preset = CIRCUIT_PRESETS[circuitId] || CIRCUIT_PRESETS.melbourne;
    const url = drawCircuitCanvas(preset);
    if (url) {
      previewCache.set(circuitId, url);
      return url;
    }
  } catch {
    // Return null to fall back cleanly to CSS gradient
  }
  return null;
}

interface CircuitPreviewWindowProps {
  circuitId: CircuitId;
  alt?: string;
  className?: string;
}

export function CircuitPreviewWindow({
  circuitId,
  alt = '',
  className = '',
}: CircuitPreviewWindowProps) {
  const preset = CIRCUIT_PRESETS[circuitId] || CIRCUIT_PRESETS.melbourne;
  const src = useMemo(() => getCircuitPreviewDataUrl(circuitId), [circuitId]);

  return (
    <div
      className={`relative aspect-video overflow-hidden rounded-lg border border-white/15 bg-[#0b101b] shadow-inner ${className}`}
      style={{
        backgroundImage: `linear-gradient(180deg, ${preset.sky[0]} 0%, ${preset.sky[2]} 48%, ${preset.terrain[1]} 100%)`,
      }}
    >
      {src && (
        <img
          src={src}
          alt={alt}
          draggable={false}
          decoding="async"
          className="w-full h-full object-cover block select-none pointer-events-none"
        />
      )}
    </div>
  );
}
