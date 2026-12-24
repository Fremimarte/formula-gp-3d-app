import * as THREE from 'three';
import { CircuitId } from '../types/game';

export type SponsorBrand =
  | 'botex'
  | 'lemobo'
  | 'pinetti'
  | 'mzg'
  | 'amz'
  | 'salescloud'
  | 'kaspshield'
  | 'oraculo'
  | 'enlacezoom'
  | 'sanlanger'
  | 'bancamarino'
  | 'criptox'
  | 'alianza'
  | 'segurogp'
  | 'alanko'
  | 'petromax'
  | 'snell'
  | 'moviluno'
  | 'bedrull'
  | 'herneiker'
  | 'monsterpower'
  | 'cronotag'
  | 'richardgilles'
  | 'airskys';

export const SPONSOR_CATALOG: ReadonlyArray<{ id: SponsorBrand; label: string }> = [
  { id: 'botex', label: 'BOTEX' },
  { id: 'lemobo', label: 'Lemobo' },
  { id: 'pinetti', label: 'Pinetti' },
  { id: 'mzg', label: 'MZG' },
  { id: 'amz', label: 'AMZ' },
  { id: 'salescloud', label: 'SalesCloud' },
  { id: 'kaspshield', label: 'KaspShield' },
  { id: 'oraculo', label: 'ORACULO' },
  { id: 'enlacezoom', label: 'EnlaceZoom' },
  { id: 'sanlanger', label: 'Sanlanger' },
  { id: 'bancamarino', label: 'Banca Marino' },
  { id: 'criptox', label: 'CriptoX' },
  { id: 'alianza', label: 'Alianza' },
  { id: 'segurogp', label: 'SeguroGP' },
  { id: 'alanko', label: 'alanko' },
  { id: 'petromax', label: 'PETROMAX' },
  { id: 'snell', label: 'SNELL' },
  { id: 'moviluno', label: 'Movil Uno' },
  { id: 'bedrull', label: 'Bed Rull' },
  { id: 'herneiker', label: 'Herneiker' },
  { id: 'monsterpower', label: 'MONSTER' },
  { id: 'cronotag', label: 'CRONOTAG' },
  { id: 'richardgilles', label: 'R. GILLES' },
  { id: 'airskys', label: 'AIRSKYS' },
];

export interface CircuitSponsorConfig {
  brands: SponsorBrand[]; // Exactly 9 or 10 unique brands per circuit
  startGantry: SponsorBrand;
  secondBridge: SponsorBrand;
}

export const CIRCUIT_SPONSORS: Record<CircuitId, CircuitSponsorConfig> = {
  austria: {
    brands: ['bedrull', 'pinetti', 'botex', 'oraculo', 'herneiker', 'alianza', 'moviluno', 'amz', 'cronotag', 'segurogp'],
    startGantry: 'bedrull',
    secondBridge: 'pinetti',
  },
  interlagos: {
    brands: ['herneiker', 'pinetti', 'sanlanger', 'bancamarino', 'snell', 'criptox', 'petromax', 'enlacezoom', 'segurogp', 'mzg'],
    startGantry: 'herneiker',
    secondBridge: 'pinetti',
  },
  hungaroring: {
    brands: ['alanko', 'botex', 'pinetti', 'kaspshield', 'richardgilles', 'alianza', 'moviluno', 'airskys', 'salescloud'],
    startGantry: 'alanko',
    secondBridge: 'botex',
  },
  spa: {
    brands: ['botex', 'monsterpower', 'pinetti', 'snell', 'mzg', 'amz', 'cronotag', 'oraculo', 'bancamarino', 'alanko'],
    startGantry: 'botex',
    secondBridge: 'monsterpower',
  },
  monaco: {
    brands: ['cronotag', 'richardgilles', 'botex', 'mzg', 'bancamarino', 'airskys', 'pinetti', 'criptox', 'herneiker', 'alianza'],
    startGantry: 'cronotag',
    secondBridge: 'richardgilles',
  },
  austin: {
    brands: ['amz', 'oraculo', 'pinetti', 'moviluno', 'salescloud', 'enlacezoom', 'bedrull', 'criptox', 'monsterpower', 'segurogp'],
    startGantry: 'amz',
    secondBridge: 'oraculo',
  },
  monza: {
    brands: ['pinetti', 'snell', 'sanlanger', 'mzg', 'botex', 'alianza', 'richardgilles', 'lemobo', 'herneiker', 'bancamarino'],
    startGantry: 'pinetti',
    secondBridge: 'snell',
  },
  suzuka: {
    brands: ['lemobo', 'moviluno', 'pinetti', 'oraculo', 'bedrull', 'amz', 'botex', 'kaspshield', 'enlacezoom'],
    startGantry: 'lemobo',
    secondBridge: 'moviluno',
  },
  silverstone: {
    brands: ['airskys', 'snell', 'pinetti', 'petromax', 'monsterpower', 'botex', 'sanlanger', 'amz', 'cronotag', 'segurogp'],
    startGantry: 'airskys',
    secondBridge: 'snell',
  },
  mexico: {
    brands: ['sanlanger', 'herneiker', 'pinetti', 'bedrull', 'moviluno', 'oraculo', 'amz', 'criptox', 'enlacezoom'],
    startGantry: 'sanlanger',
    secondBridge: 'herneiker',
  },
  shanghai: {
    brands: ['lemobo', 'airskys', 'pinetti', 'alanko', 'petromax', 'snell', 'mzg', 'alianza', 'salescloud', 'kaspshield'],
    startGantry: 'lemobo', // Always Lemobo on China start/finish gantry
    secondBridge: 'airskys',
  },
  melbourne: {
    brands: ['botex', 'salescloud', 'pinetti', 'amz', 'monsterpower', 'segurogp', 'herneiker', 'bancamarino', 'cronotag'],
    startGantry: 'botex',
    secondBridge: 'salescloud',
  },
  bahrain: {
    brands: ['airskys', 'alanko', 'pinetti', 'criptox', 'botex', 'richardgilles', 'petromax', 'oraculo', 'bancamarino', 'mzg'],
    startGantry: 'airskys',
    secondBridge: 'alanko',
  },
  barcelona: {
    brands: ['sanlanger', 'alanko', 'pinetti', 'botex', 'enlacezoom', 'segurogp', 'herneiker', 'salescloud', 'alianza', 'snell'],
    startGantry: 'sanlanger',
    secondBridge: 'alanko',
  },
  baku: {
    brands: ['criptox', 'airskys', 'pinetti', 'alanko', 'kaspshield', 'oraculo', 'moviluno', 'mzg', 'richardgilles'],
    startGantry: 'criptox',
    secondBridge: 'airskys',
  },
  canada: {
    brands: ['herneiker', 'salescloud', 'pinetti', 'amz', 'enlacezoom', 'moviluno', 'monsterpower', 'segurogp', 'botex'],
    startGantry: 'herneiker',
    secondBridge: 'salescloud',
  },
  zandvoort: {
    brands: ['herneiker', 'pinetti', 'bedrull', 'oraculo', 'alianza', 'snell', 'cronotag', 'salescloud', 'segurogp', 'amz'],
    startGantry: 'herneiker',
    secondBridge: 'pinetti',
  },
  singapore: {
    brands: ['petromax', 'criptox', 'pinetti', 'airskys', 'richardgilles', 'botex', 'enlacezoom', 'kaspshield', 'mzg', 'lemobo'],
    startGantry: 'petromax',
    secondBridge: 'criptox',
  },
  sepang: {
    brands: ['petromax', 'snell', 'pinetti', 'alanko', 'lemobo', 'airskys', 'monsterpower', 'alianza', 'bancamarino'],
    startGantry: 'petromax',
    secondBridge: 'snell',
  },
  hockenheim: {
    brands: ['alianza', 'petromax', 'pinetti', 'moviluno', 'bedrull', 'cronotag', 'herneiker', 'sanlanger', 'kaspshield', 'segurogp'],
    startGantry: 'alianza',
    secondBridge: 'petromax',
  },
  paulRicard: {
    brands: ['richardgilles', 'mzg', 'pinetti', 'botex', 'bancamarino', 'alanko', 'snell', 'alianza', 'enlacezoom'],
    startGantry: 'richardgilles',
    secondBridge: 'mzg',
  },
  portimao: {
    brands: ['mzg', 'herneiker', 'pinetti', 'sanlanger', 'bancamarino', 'criptox', 'segurogp', 'cronotag', 'salescloud'],
    startGantry: 'mzg',
    secondBridge: 'herneiker',
  },
  istanbul: {
    brands: ['airskys', 'kaspshield', 'pinetti', 'alanko', 'petromax', 'snell', 'lemobo', 'oraculo', 'richardgilles', 'monsterpower'],
    startGantry: 'airskys',
    secondBridge: 'kaspshield',
  },
  abuDhabi: {
    brands: ['airskys', 'criptox', 'pinetti', 'alanko', 'botex', 'richardgilles', 'oraculo', 'bedrull', 'mzg', 'cronotag'],
    startGantry: 'airskys',
    secondBridge: 'criptox',
  },
};

export function getCircuitWallSponsor(
  circuitId: CircuitId,
  t: number,
  isLeft: boolean,
  p: number
): SponsorBrand {
  const brands = CIRCUIT_SPONSORS[circuitId].brands;
  const n = brands.length;

  // Pit straight showcases 6 distinct circuit brands across left & right entry/grid/exit bays
  if (Math.abs(p) <= 0.08) {
    if (p < -0.025) return brands[(isLeft ? 2 : 3) % n];
    if (p < 0.028) return brands[(isLeft ? 4 : 5) % n];
    return brands[(isLeft ? 6 : 7) % n];
  }

  // Distribute all 9–10 sponsors cleanly along straightaways around the lap, offset on left vs right
  const band = Math.floor(((t % 1) + 1) % 1 * 18);
  const idx = isLeft ? (band * 3 + 2) % n : (band * 3 + 5) % n;
  return brands[idx];
}

function drawCrown(ctx: CanvasRenderingContext2D, cx: number, baseY: number, s: number, color: string) {
  ctx.fillStyle = color;
  const tips = [-22, -11, 0, 11, 22];
  tips.forEach((dx, idx) => {
    const tipY = baseY - (idx === 2 ? 25 : idx === 1 || idx === 3 ? 23 : 19) * s;
    ctx.beginPath();
    ctx.moveTo(cx + dx * 0.46 * s, baseY);
    ctx.lineTo(cx + dx * s, tipY);
    ctx.lineTo(cx + (dx * 0.46 + 3.6) * s, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + dx * s, tipY - 1.5 * s, 2.9 * s, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 2 * s, 15.5 * s, 3.8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  maxWidth: number,
  basePx: number,
  fontWeight: string,
  fontFamily: string,
  color: string,
  align: CanvasTextAlign = 'center'
) {
  ctx.font = `${fontWeight} ${Math.round(basePx)}px ${fontFamily}`;
  const measuredW = ctx.measureText(text).width;
  const fit = Math.min(1, maxWidth / Math.max(1, measuredW));
  ctx.fillStyle = color;
  ctx.font = `${fontWeight} ${Math.max(12, Math.round(basePx * fit))}px ${fontFamily}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy);
}

function drawBorderBars(ctx: CanvasRenderingContext2D, tileW: number, canvasH: number, s: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, tileW, 3.5 * s);
  ctx.fillRect(0, canvasH - 3.5 * s, tileW, 3.5 * s);
}

function fillCutout(
  ctx: CanvasRenderingContext2D,
  transparentBg: boolean,
  bgColor: string,
  drawPath: () => void
) {
  ctx.save();
  if (transparentBg) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000000';
  } else {
    ctx.fillStyle = bgColor;
  }
  drawPath();
  ctx.restore();
}

export function drawSponsorLogo(
  ctx: CanvasRenderingContext2D,
  brand: SponsorBrand,
  tileW: number,
  canvasH: number,
  transparentBg = false
): void {
  const s = canvasH / 96;
  const pad = 18 * s;
  const usableW = Math.max(40 * s, tileW - pad * 2);
  const cy = canvasH * 0.5;

  ctx.save();
  if (brand === 'botex') {
    if (!transparentBg) {
      ctx.fillStyle = '#006039';
      ctx.fillRect(0, 0, tileW, canvasH);
      drawBorderBars(ctx, tileW, canvasH, s, '#D4AF37');
    }
    drawCrown(ctx, tileW * 0.5, 33 * s, s, '#FACC15');
    drawFittedText(ctx, 'BOTEX', tileW * 0.5, 69 * s, usableW, 45 * s, '900', 'Georgia, "Times New Roman", serif', '#FACC15');
  } else if (brand === 'lemobo') {
    if (!transparentBg) {
      ctx.fillStyle = '#E2231A';
      ctx.fillRect(0, 0, tileW, canvasH);
      drawBorderBars(ctx, tileW, canvasH, s, '#B91C1C');
    }
    drawFittedText(ctx, 'Lemobo', tileW * 0.5, canvasH * 0.53, usableW, 60 * s, '900', '"Chakra Petch", sans-serif', transparentBg ? '#E2231A' : '#FFFFFF');
  } else if (brand === 'pinetti') {
    if (!transparentBg) {
      ctx.fillStyle = '#FFB800';
      ctx.fillRect(0, 0, tileW, canvasH);
      drawBorderBars(ctx, tileW, canvasH, s, '#D99B00');
    }

    const basePx = 52 * s;
    ctx.font = `italic 900 ${Math.round(basePx)}px "Chakra Petch", sans-serif`;
    const restText = 'inetti';
    const baseRestW = ctx.measureText(restText).width;
    const baseCompW = (14 + 23 + 8 + 8) * s + baseRestW;
    const fit = Math.min(1, usableW / Math.max(1, baseCompW));
    const sc = s * fit;

    ctx.font = `italic 900 ${Math.max(12, Math.round(basePx * fit))}px "Chakra Petch", sans-serif`;
    const restW = ctx.measureText(restText).width;
    const pStemW = 14 * sc;
    const pBowlExt = 23 * sc;
    const pGap = 8 * sc;
    const barOverhang = 8 * sc;
    const fullCompW = pStemW + pBowlExt + pGap + restW + barOverhang;
    const startX = (tileW - fullCompW) * 0.5;
    const halfH = 35 * sc;
    const topY = cy - halfH;
    const botY = cy + halfH;
    const bowlBotY = cy + 7 * sc;
    const slant = 11 * sc;
    const barThick = 11.5 * sc;
    const slantMid = slant * (1 - (bowlBotY - topY) / (botY - topY));

    ctx.fillStyle = '#E2231A';
    ctx.beginPath();
    ctx.moveTo(startX + slant, topY);
    ctx.lineTo(startX + slant + pStemW, topY);
    ctx.lineTo(startX + pStemW, botY);
    ctx.lineTo(startX, botY);
    ctx.closePath();
    ctx.fill();

    const xStemTopR = startX + slant + pStemW;
    const xStemMidR = startX + slantMid + pStemW;
    ctx.beginPath();
    ctx.moveTo(xStemTopR - 2 * sc, topY);
    ctx.lineTo(xStemTopR + pBowlExt - 10 * sc, topY);
    ctx.quadraticCurveTo(xStemTopR + pBowlExt + 3 * sc, topY, xStemTopR + pBowlExt + 0.5 * sc, topY + 15 * sc);
    ctx.lineTo(xStemMidR + pBowlExt - 1 * sc, bowlBotY - 12 * sc);
    ctx.quadraticCurveTo(xStemMidR + pBowlExt - 2.5 * sc, bowlBotY, xStemMidR + pBowlExt - 13 * sc, bowlBotY);
    ctx.lineTo(xStemMidR - 2 * sc, bowlBotY);
    ctx.closePath();
    ctx.fill();

    const holeTop = topY + 11 * sc;
    const holeBot = bowlBotY - 10.5 * sc;
    const slantHoleTop = slant * (1 - (holeTop - topY) / (botY - topY));
    const slantHoleBot = slant * (1 - (holeBot - topY) / (botY - topY));
    const xHoleTopL = startX + slantHoleTop + pStemW;
    const xHoleBotL = startX + slantHoleBot + pStemW;
    const holeExt = pBowlExt - 11.5 * sc;
    fillCutout(ctx, transparentBg, '#FFB800', () => {
      ctx.beginPath();
      ctx.moveTo(xHoleTopL, holeTop);
      ctx.lineTo(xHoleTopL + holeExt - 5 * sc, holeTop);
      ctx.quadraticCurveTo(xHoleTopL + holeExt + 0.5 * sc, holeTop, xHoleTopL + holeExt, holeTop + 6.5 * sc);
      ctx.lineTo(xHoleBotL + holeExt - 0.5 * sc, holeBot - 6.5 * sc);
      ctx.quadraticCurveTo(xHoleBotL + holeExt - 1 * sc, holeBot, xHoleBotL + holeExt - 6 * sc, holeBot);
      ctx.lineTo(xHoleBotL, holeBot);
      ctx.closePath();
      ctx.fill();
    });

    ctx.fillStyle = '#E2231A';
    const barRight = startX + fullCompW;
    ctx.beginPath();
    ctx.moveTo(startX + slant, topY);
    ctx.lineTo(barRight, topY);
    ctx.lineTo(barRight - 3.5 * sc, topY + barThick);
    ctx.lineTo(startX + slant - 1.5 * sc, topY + barThick);
    ctx.closePath();
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(restText, startX + pStemW + pBowlExt + pGap, cy + 15 * sc);
  } else if (brand === 'mzg') {
    if (!transparentBg) {
      ctx.fillStyle = '#0A2558';
      ctx.fillRect(0, 0, tileW, canvasH);
      drawBorderBars(ctx, tileW, canvasH, s, '#D4AF37');
    }

    const basePx = 58 * s;
    ctx.font = `900 ${Math.round(basePx)}px "Chakra Petch", sans-serif`;
    const baseTextW = ctx.measureText('MZG').width;
    const baseRad = 26 * s;
    const baseGap = 18 * s;
    const fit = Math.min(1, usableW / Math.max(1, baseRad * 2 + baseGap + baseTextW));

    ctx.font = `900 ${Math.max(12, Math.round(basePx * fit))}px "Chakra Petch", sans-serif`;
    const textW = ctx.measureText('MZG').width;
    const rad = baseRad * fit;
    const gap = baseGap * fit;
    const startX = (tileW - (rad * 2 + gap + textW)) * 0.5;
    const iconX = startX + rad;

    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = Math.max(1.5, 4.2 * s * fit);
    ctx.beginPath();
    ctx.arc(iconX, cy, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = Math.max(1.0, 2.2 * s * fit);
    ctx.beginPath();
    ctx.ellipse(iconX, cy, rad * 0.48, rad, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(iconX - rad, cy);
    ctx.lineTo(iconX + rad, cy);
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(iconX, cy, 4.5 * s * fit, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('MZG', iconX + rad + gap, canvasH * 0.53);
  } else if (brand === 'amz') {
    if (!transparentBg) {
      ctx.fillStyle = '#131D2E';
      ctx.fillRect(0, 0, tileW, canvasH);
      drawBorderBars(ctx, tileW, canvasH, s, '#FF9900');
    }
    drawFittedText(ctx, 'AMZ', tileW * 0.5, 40 * s, usableW, 50 * s, '900', '"Chakra Petch", sans-serif', '#FFFFFF');

    const arcW = Math.min(usableW * 0.56, 150 * s);
    const ax0 = tileW * 0.5 - arcW * 0.5;
    const ax1 = tileW * 0.5 + arcW * 0.5;
    ctx.strokeStyle = '#FF9900';
    ctx.lineWidth = Math.max(2, 5.2 * s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ax0, 67 * s);
    ctx.quadraticCurveTo(tileW * 0.5, 84 * s, ax1 - 6 * s, 67 * s);
    ctx.stroke();
    ctx.fillStyle = '#FF9900';
    ctx.beginPath();
    ctx.moveTo(ax1 + 2 * s, 65 * s);
    ctx.lineTo(ax1 - 12 * s, 61 * s);
    ctx.lineTo(ax1 - 7 * s, 76 * s);
    ctx.closePath();
    ctx.fill();
  } else if (brand === 'salescloud') {
    if (!transparentBg) {
      ctx.fillStyle = '#00A1E0';
      ctx.fillRect(0, 0, tileW, canvasH);
      drawBorderBars(ctx, tileW, canvasH, s, '#0284C7');
    }

    const cloudCx = Math.max(46 * s, tileW * 0.17);
    ctx.fillStyle = transparentBg ? '#00A1E0' : '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cloudCx - 14 * s, cy + 5 * s, 13 * s, 0, Math.PI * 2);
    ctx.arc(cloudCx, cy - 5 * s, 16 * s, 0, Math.PI * 2);
    ctx.arc(cloudCx + 15 * s, cy + 3 * s, 13 * s, 0, Math.PI * 2);
    ctx.fillRect(cloudCx - 16 * s, cy + 4 * s, 32 * s, 14 * s);
    ctx.fill();

    drawFittedText(
      ctx,
      'SalesCloud',
      cloudCx + 28 * s + (tileW - cloudCx - 42 * s) * 0.5,
      canvasH * 0.53,
      Math.max(60 * s, tileW - cloudCx - 54 * s),
      46 * s,
      '900',
      '"Chakra Petch", sans-serif',
      transparentBg ? '#00A1E0' : '#FFFFFF'
    );
  } else if (brand === 'kaspshield') {
    if (!transparentBg) {
      ctx.fillStyle = '#047857';
      ctx.fillRect(0, 0, tileW, canvasH);
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(tileW * 0.24, 0);
      ctx.lineTo(tileW * 0.18, canvasH);
      ctx.lineTo(0, canvasH);
      ctx.closePath();
      ctx.fill();
      drawBorderBars(ctx, tileW, canvasH, s, '#10B981');
    }

    const sx = tileW * 0.105;
    ctx.fillStyle = transparentBg ? '#10B981' : '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(sx, cy - 22 * s);
    ctx.lineTo(sx + 18 * s, cy - 15 * s);
    ctx.lineTo(sx + 15 * s, cy + 10 * s);
    ctx.lineTo(sx, cy + 23 * s);
    ctx.lineTo(sx - 15 * s, cy + 10 * s);
    ctx.lineTo(sx - 18 * s, cy - 15 * s);
    ctx.closePath();
    ctx.fill();
    fillCutout(ctx, transparentBg, '#047857', () => {
      ctx.fillRect(sx - 3 * s, cy - 12 * s, 6 * s, 23 * s);
      ctx.fillRect(sx - 9 * s, cy - 4 * s, 18 * s, 6 * s);
    });

    drawFittedText(
      ctx,
      'KaspShield',
      tileW * 0.58,
      canvasH * 0.53,
      tileW * 0.68,
      44 * s,
      '900',
      '"Chakra Petch", sans-serif',
      transparentBg ? '#10B981' : '#FFFFFF'
    );
  } else if (brand === 'oraculo') {
    if (!transparentBg) {
      ctx.fillStyle = '#C72026';
      ctx.fillRect(0, 0, tileW, canvasH);
      drawBorderBars(ctx, tileW, canvasH, s, '#E2E8F0');
    }

    const pillX = tileW * 0.14;
    ctx.strokeStyle = transparentBg ? '#E2231A' : '#FFFFFF';
    ctx.lineWidth = Math.max(2, 6.5 * s);
    ctx.beginPath();
    ctx.roundRect(pillX - 24 * s, cy - 14 * s, 48 * s, 28 * s, 14 * s);
    ctx.stroke();

    drawFittedText(
      ctx,
      'ORACULO',
      tileW * 0.58,
      canvasH * 0.53,
      tileW * 0.66,
      46 * s,
      '900',
      '"Chakra Petch", sans-serif',
      transparentBg ? '#E2231A' : '#FFFFFF'
    );
  } else if (brand === 'enlacezoom') {
    if (!transparentBg) {
      ctx.fillStyle = '#2D8CFF';
      ctx.fillRect(0, 0, tileW, canvasH);
      drawBorderBars(ctx, tileW, canvasH, s, '#1B6AE0');
    }

    const camX = tileW * 0.14;
    ctx.fillStyle = transparentBg ? '#2D8CFF' : '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(camX - 24 * s, cy - 16 * s, 34 * s, 32 * s, 8 * s);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(camX + 12 * s, cy - 7 * s);
    ctx.lineTo(camX + 24 * s, cy - 14 * s);
    ctx.lineTo(camX + 24 * s, cy + 14 * s);
    ctx.lineTo(camX + 12 * s, cy + 7 * s);
    ctx.closePath();
    ctx.fill();

    drawFittedText(
      ctx,
      'EnlaceZoom',
      tileW * 0.58,
      canvasH * 0.53,
      tileW * 0.66,
      44 * s,
      '900',
      '"Chakra Petch", sans-serif',
      transparentBg ? '#2D8CFF' : '#FFFFFF'
    );
  } else if (brand === 'sanlanger') {
    if (!transparentBg) {
      ctx.fillStyle = '#EC0000';
      ctx.fillRect(0, 0, tileW, canvasH);
      drawBorderBars(ctx, tileW, canvasH, s, '#B91C1C');
    }

    const fx = tileW * 0.14;
    ctx.fillStyle = transparentBg ? '#EC0000' : '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(fx, cy + 10 * s, 20 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const dx of [-8, 0, 8]) {
      ctx.beginPath();
      ctx.moveTo(fx + dx * s, cy + 6 * s);
      ctx.quadraticCurveTo(fx + (dx - 5) * s, cy - 8 * s, fx + (dx + 2) * s, cy - 24 * s);
      ctx.quadraticCurveTo(fx + (dx + 7) * s, cy - 9 * s, fx + (dx + 4) * s, cy + 6 * s);
      ctx.fill();
    }

    drawFittedText(
      ctx,
      'Sanlanger',
      tileW * 0.58,
      canvasH * 0.53,
      tileW * 0.67,
      46 * s,
      '900',
      '"Chakra Petch", sans-serif',
      transparentBg ? '#EC0000' : '#FFFFFF'
    );
  } else if (brand === 'bancamarino') {
    if (!transparentBg) {
      ctx.fillStyle = '#003876';
      ctx.fillRect(0, 0, tileW, canvasH);
      drawBorderBars(ctx, tileW, canvasH, s, '#38BDF8');
    }

    const bx = tileW * 0.13;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(bx - 18 * s, cy - 16 * s, 36 * s, 7 * s);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(bx - 18 * s, cy - 3 * s, 30 * s, 7 * s);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(bx - 18 * s, cy + 10 * s, 36 * s, 7 * s);

    drawFittedText(
      ctx,
      'Banca Marino',
      tileW * 0.58,
      canvasH * 0.53,
      tileW * 0.68,
      42 * s,
      '900',
      '"Chakra Petch", sans-serif',
      '#FFFFFF'
    );
  } else if (brand === 'criptox') {
    if (!transparentBg) {
      ctx.fillStyle = '#0B1426';
      ctx.fillRect(0, 0, tileW, canvasH);
      drawBorderBars(ctx, tileW, canvasH, s, '#2563EB');
    }

    const hx = tileW * 0.14;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(2, 4 * s);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      const px = hx + Math.cos(a) * 22 * s;
      const py = cy + Math.sin(a) * 22 * s;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(hx, cy, 8 * s, 0, Math.PI * 2);
    ctx.fill();

    drawFittedText(
      ctx,
      'CriptoX',
      tileW * 0.57,
      canvasH * 0.53,
      tileW * 0.66,
      50 * s,
      '900',
      '"Chakra Petch", sans-serif',
      '#FFFFFF'
    );
  } else if (brand === 'alianza') {
    if (!transparentBg) {
      ctx.fillStyle = '#003781';
      ctx.fillRect(0, 0, tileW, canvasH);
      drawBorderBars(ctx, tileW, canvasH, s, '#00265C');
    }

    const ax = tileW * 0.14;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(2, 4 * s);
    ctx.beginPath();
    ctx.arc(ax, cy, 22 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(ax - 11 * s, cy - 11 * s, 5 * s, 22 * s);
    ctx.fillRect(ax - 2.5 * s, cy - 14 * s, 5 * s, 28 * s);
    ctx.fillRect(ax + 6 * s, cy - 11 * s, 5 * s, 22 * s);

    drawFittedText(
      ctx,
      'Alianza',
      tileW * 0.57,
      canvasH * 0.53,
      tileW * 0.66,
      50 * s,
      '900',
      '"Chakra Petch", sans-serif',
      '#FFFFFF'
    );
  } else if (brand === 'segurogp') {
    if (!transparentBg) {
      const grad = ctx.createLinearGradient(0, 0, tileW, 0);
      grad.addColorStop(0, '#0369A1');
      grad.addColorStop(1, '#0D9488');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, tileW, canvasH);
      drawBorderBars(ctx, tileW, canvasH, s, '#FFFFFF');
    }

    const gx = tileW * 0.135;
    ctx.fillStyle = transparentBg ? '#0EA5E9' : '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(gx, cy - 22 * s);
    ctx.lineTo(gx + 19 * s, cy - 13 * s);
    ctx.lineTo(gx + 15 * s, cy + 11 * s);
    ctx.lineTo(gx, cy + 23 * s);
    ctx.lineTo(gx - 15 * s, cy + 11 * s);
    ctx.lineTo(gx - 19 * s, cy - 13 * s);
    ctx.closePath();
    ctx.fill();
    fillCutout(ctx, transparentBg, '#0369A1', () => {
      ctx.fillRect(gx - 8 * s, cy - 3 * s, 16 * s, 6 * s);
    });

    drawFittedText(
      ctx,
      'SeguroGP',
      tileW * 0.57,
      canvasH * 0.53,
      tileW * 0.68,
      46 * s,
      '900',
      '"Chakra Petch", sans-serif',
      transparentBg ? '#0EA5E9' : '#FFFFFF'
    );
  } else if (brand === 'alanko') {
    if (!transparentBg) {
      ctx.fillStyle = '#00843D';
      ctx.fillRect(0, 0, tileW, canvasH);
      ctx.fillStyle = '#06B6D4';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(tileW * 0.28, 0);
      ctx.lineTo(tileW * 0.21, canvasH);
      ctx.lineTo(0, canvasH);
      ctx.closePath();
      ctx.fill();
      drawBorderBars(ctx, tileW, canvasH, s, '#006830');
    }

    const wx = tileW * 0.12;
    ctx.strokeStyle = transparentBg ? '#06B6D4' : '#FFFFFF';
    ctx.lineWidth = Math.max(2, 4.5 * s);
    ctx.beginPath();
    ctx.arc(wx, cy, 18 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(wx + 5 * s, cy, 10 * s, 0, Math.PI * 2);
    ctx.stroke();

    drawFittedText(
      ctx,
      'alanko',
      tileW * 0.60,
      canvasH * 0.52,
      tileW * 0.64,
      52 * s,
      '900',
      '"Chakra Petch", sans-serif',
      transparentBg ? '#00843D' : '#FFFFFF'
    );
  } else if (brand === 'petromax') {
    if (!transparentBg) {
      ctx.fillStyle = '#00A19B';
      ctx.fillRect(0, 0, tileW, canvasH);
      drawBorderBars(ctx, tileW, canvasH, s, '#0F172A');
    }

    const px = tileW * 0.135;
    ctx.fillStyle = transparentBg ? '#00A19B' : '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(px, cy - 23 * s);
    ctx.quadraticCurveTo(px + 20 * s, cy + 4 * s, px + 14 * s, cy + 18 * s);
    ctx.quadraticCurveTo(px, cy + 25 * s, px - 14 * s, cy + 18 * s);
    ctx.quadraticCurveTo(px - 20 * s, cy + 4 * s, px, cy - 23 * s);
    ctx.fill();
    fillCutout(ctx, transparentBg, '#00A19B', () => {
      ctx.beginPath();
      ctx.arc(px, cy + 6 * s, 7 * s, 0, Math.PI * 2);
      ctx.fill();
    });

    drawFittedText(
      ctx,
      'PETROMAX',
      tileW * 0.58,
      canvasH * 0.53,
      tileW * 0.68,
      44 * s,
      '900',
      '"Chakra Petch", sans-serif',
      transparentBg ? '#00A19B' : '#FFFFFF'
    );
  } else if (brand === 'snell') {
    if (!transparentBg) {
      ctx.fillStyle = '#FFD500';
      ctx.fillRect(0, 0, tileW, canvasH);
      drawBorderBars(ctx, tileW, canvasH, s, '#DD1D21');
    }

    const cx = tileW * 0.145;
    ctx.fillStyle = '#DD1D21';
    ctx.beginPath();
    ctx.arc(cx, cy + 2 * s, 23 * s, Math.PI, 0);
    ctx.lineTo(cx + 12 * s, cy + 22 * s);
    ctx.lineTo(cx - 12 * s, cy + 22 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFD500';
    ctx.beginPath();
    ctx.arc(cx, cy + 3 * s, 14 * s, Math.PI, 0);
    ctx.lineTo(cx + 7 * s, cy + 15 * s);
    ctx.lineTo(cx - 7 * s, cy + 15 * s);
    ctx.closePath();
    ctx.fill();

    drawFittedText(
      ctx,
      'SNELL',
      tileW * 0.58,
      canvasH * 0.53,
      tileW * 0.66,
      50 * s,
      '900',
      '"Chakra Petch", sans-serif',
      '#DD1D21'
    );
  } else if (brand === 'moviluno') {
    if (!transparentBg) {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, tileW, canvasH);
      ctx.fillStyle = '#00529B';
      ctx.fillRect(0, 0, tileW, 7 * s);
      ctx.fillStyle = '#E2231A';
      ctx.fillRect(0, canvasH - 7 * s, tileW, 7 * s);
    }

    const boxW = Math.min(usableW * 0.36, 130 * s);
    drawFittedText(ctx, 'Movil', tileW * 0.39, canvasH * 0.53, usableW * 0.55, 48 * s, '900', '"Chakra Petch", sans-serif', '#00529B');
    ctx.fillStyle = '#E2231A';
    ctx.beginPath();
    ctx.roundRect(tileW * 0.64, cy - 23 * s, boxW * 0.8, 46 * s, 8 * s);
    ctx.fill();
    drawFittedText(ctx, 'Uno', tileW * 0.64 + boxW * 0.4, canvasH * 0.53, boxW * 0.72, 42 * s, '900', '"Chakra Petch", sans-serif', '#FFFFFF');
  } else if (brand === 'bedrull') {
    if (!transparentBg) {
      ctx.fillStyle = '#0A1938';
      ctx.fillRect(0, 0, tileW, canvasH);
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(tileW * 0.27, 0);
      ctx.lineTo(tileW * 0.21, canvasH);
      ctx.lineTo(0, canvasH);
      ctx.closePath();
      ctx.fill();
      drawBorderBars(ctx, tileW, canvasH, s, '#DC2626');
    }

    const rx = tileW * 0.125;
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(rx, cy, 20 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.ellipse(rx - 7 * s, cy, 13 * s, 7 * s, -0.2, 0, Math.PI * 2);
    ctx.ellipse(rx + 7 * s, cy, 13 * s, 7 * s, 0.2, 0, Math.PI * 2);
    ctx.fill();

    drawFittedText(
      ctx,
      'Bed Rull',
      tileW * 0.60,
      canvasH * 0.53,
      tileW * 0.65,
      48 * s,
      '900',
      '"Chakra Petch", sans-serif',
      transparentBg ? '#DC2626' : '#FFFFFF'
    );
  } else if (brand === 'herneiker') {
    if (!transparentBg) {
      ctx.fillStyle = '#00822E';
      ctx.fillRect(0, 0, tileW, canvasH);
      ctx.fillStyle = '#045D28';
      ctx.fillRect(0, 10 * s, tileW, canvasH - 20 * s);
      drawBorderBars(ctx, tileW, canvasH, s, '#FFFFFF');
    }

    const sx = tileW * 0.14;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const r = (i % 2 === 0 ? 23.5 : 10.5) * s;
      const px = sx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#E2231A';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const r = (i % 2 === 0 ? 20.5 : 8.8) * s;
      const px = sx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    drawFittedText(
      ctx,
      'Herneiker',
      tileW * 0.58,
      canvasH * 0.53,
      tileW * 0.67,
      46 * s,
      '900',
      '"Chakra Petch", sans-serif',
      transparentBg ? '#00822E' : '#FFFFFF'
    );
  } else if (brand === 'monsterpower') {
    if (!transparentBg) {
      ctx.fillStyle = '#0B0D10';
      ctx.fillRect(0, 0, tileW, canvasH);
      drawBorderBars(ctx, tileW, canvasH, s, '#84CC16');
    }

    const mx = tileW * 0.135;
    ctx.fillStyle = '#84CC16';
    for (const dx of [-13, 0, 13]) {
      ctx.beginPath();
      ctx.moveTo(mx + (dx - 4) * s, cy - 24 * s);
      ctx.lineTo(mx + (dx + 4) * s, cy - 22 * s);
      ctx.lineTo(mx + (dx + 1) * s, cy + 24 * s);
      ctx.lineTo(mx + (dx - 5) * s, cy + 20 * s);
      ctx.closePath();
      ctx.fill();
    }

    drawFittedText(
      ctx,
      'MONSTER POWER',
      tileW * 0.59,
      canvasH * 0.53,
      tileW * 0.66,
      38 * s,
      '900',
      '"Chakra Petch", sans-serif',
      '#A3E635'
    );
  } else if (brand === 'cronotag') {
    if (!transparentBg) {
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 0, tileW, canvasH);
      drawBorderBars(ctx, tileW, canvasH, s, '#FFFFFF');
    }

    const tx = tileW * 0.14;
    ctx.fillStyle = '#00843D';
    ctx.beginPath();
    ctx.moveTo(tx - 20 * s, cy - 22 * s);
    ctx.lineTo(tx + 20 * s, cy - 22 * s);
    ctx.lineTo(tx + 20 * s, cy);
    ctx.lineTo(tx - 20 * s, cy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.moveTo(tx - 20 * s, cy);
    ctx.lineTo(tx + 20 * s, cy);
    ctx.lineTo(tx + 12 * s, cy + 22 * s);
    ctx.lineTo(tx - 12 * s, cy + 22 * s);
    ctx.closePath();
    ctx.fill();

    drawFittedText(
      ctx,
      'CRONOTAG',
      tileW * 0.58,
      canvasH * 0.53,
      tileW * 0.67,
      44 * s,
      '900',
      '"Chakra Petch", sans-serif',
      '#FFFFFF'
    );
  } else if (brand === 'richardgilles') {
    if (!transparentBg) {
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 0, tileW, canvasH);
      ctx.fillStyle = '#F97316';
      ctx.fillRect(0, 0, tileW, 5 * s);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(0, canvasH - 5 * s, tileW, 5 * s);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(14 * s, 14 * s, 6 * s, canvasH - 28 * s);
      ctx.fillRect(tileW - 20 * s, 14 * s, 6 * s, canvasH - 28 * s);
    }

    drawFittedText(
      ctx,
      'RICHARD GILLES',
      tileW * 0.5,
      canvasH * 0.53,
      usableW * 0.9,
      36 * s,
      '900',
      '"Chakra Petch", sans-serif',
      '#FFFFFF'
    );
  } else {
    if (!transparentBg) {
      ctx.fillStyle = '#5C0632';
      ctx.fillRect(0, 0, tileW, canvasH);
      drawBorderBars(ctx, tileW, canvasH, s, '#D4AF37');
    }

    const ax = tileW * 0.14;
    ctx.fillStyle = transparentBg ? '#9D174D' : '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(ax - 20 * s, cy + 16 * s);
    ctx.quadraticCurveTo(ax - 4 * s, cy - 18 * s, ax + 22 * s, cy - 20 * s);
    ctx.quadraticCurveTo(ax + 4 * s, cy + 4 * s, ax + 6 * s, cy + 16 * s);
    ctx.closePath();
    ctx.fill();

    drawFittedText(
      ctx,
      'AIRSKYS',
      tileW * 0.58,
      canvasH * 0.53,
      tileW * 0.66,
      46 * s,
      '900',
      'Georgia, "Times New Roman", serif',
      transparentBg ? '#9D174D' : '#FFFFFF'
    );
  }
  ctx.restore();
}

export function createSponsorTexture(
  brand: SponsorBrand,
  maxAnisotropy: number,
  canvasW = 512,
  canvasH = 96,
  repeatCount = 1
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = canvasW;
  c.height = canvasH;
  const ctx = c.getContext('2d')!;
  const tileW = canvasW / repeatCount;

  for (let rep = 0; rep < repeatCount; rep++) {
    const ox = rep * tileW;
    ctx.save();
    ctx.translate(ox, 0);
    ctx.beginPath();
    ctx.rect(0, 0, tileW, canvasH);
    ctx.clip();
    drawSponsorLogo(ctx, brand, tileW, canvasH, false);
    ctx.restore();
  }

  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.wrapS = THREE.RepeatWrapping;
  tx.wrapT = THREE.ClampToEdgeWrapping;
  tx.anisotropy = maxAnisotropy;
  return tx;
}
