import * as THREE from 'three';
import { LiveryFontId, LiveryLayer, LiveryShapeType, LiveryZone } from '../types/game';
import { drawSponsorLogo, SponsorBrand } from './sponsors';

export const LIVERY_ATLAS_SIZE = 2048;
const LIVERY_ATLAS_LOGICAL_SIZE = 1024;
const LIVERY_ATLAS_SCALE = LIVERY_ATLAS_SIZE / LIVERY_ATLAS_LOGICAL_SIZE;

export interface LiveryZoneRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const LIVERY_ZONE_RECTS: Record<LiveryZone, LiveryZoneRect> = {
  right: { x: 0, y: 0, w: 1024, h: 220 },
  left: { x: 0, y: 236, w: 1024, h: 220 },
  top: { x: 0, y: 472, w: 1024, h: 308 },
  front: { x: 0, y: 796, w: 500, h: 228 },
  rear: { x: 524, y: 796, w: 500, h: 228 },
};

const FONT_FAMILY_MAP: Record<LiveryFontId, string> = {
  chakra: '"Chakra Petch", sans-serif',
  impact: 'Impact, "Arial Black", sans-serif',
  sans: '"Plus Jakarta Sans", Arial, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: '"Courier New", monospace',
};

let sharedEmptyTexture: THREE.DataTexture | null = null;
let sharedSponsorScratch: HTMLCanvasElement | null = null;
let sharedSponsorScratchCtx: CanvasRenderingContext2D | null = null;

export function getEmptyLiveryTexture(): THREE.DataTexture {
  if (!sharedEmptyTexture) {
    const data = new Uint8Array([0, 0, 0, 0]);
    sharedEmptyTexture = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
    sharedEmptyTexture.colorSpace = THREE.SRGBColorSpace;
    sharedEmptyTexture.needsUpdate = true;
  }
  return sharedEmptyTexture;
}

export function isTextureCanvasReady(tex: THREE.Texture | null | undefined): boolean {
  if (!tex) return false;
  const img = tex.image as { width?: number; height?: number } | null | undefined;
  if (!img) return false;
  return (img.width ?? 0) > 0 && (img.height ?? 0) > 0;
}

function getSponsorScratch(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const cw = Math.max(64, Math.round(w));
  const ch = Math.max(24, Math.round(h));
  if (!sharedSponsorScratch) {
    sharedSponsorScratch = document.createElement('canvas');
    sharedSponsorScratchCtx = sharedSponsorScratch.getContext('2d');
  }
  if (sharedSponsorScratch.width !== cw) sharedSponsorScratch.width = cw;
  if (sharedSponsorScratch.height !== ch) sharedSponsorScratch.height = ch;
  const ctx = sharedSponsorScratchCtx!;
  ctx.clearRect(0, 0, cw, ch);
  return { canvas: sharedSponsorScratch, ctx };
}

function createFillStyle(
  ctx: CanvasRenderingContext2D,
  layer: LiveryLayer,
  halfW: number,
  halfH: number
): string | CanvasGradient {
  if (!layer.gradientEnabled) return layer.color;
  const rad = (layer.gradientAngle * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const span = Math.abs(dx) * halfW + Math.abs(dy) * halfH || 1;
  const grad = ctx.createLinearGradient(-dx * span, -dy * span, dx * span, dy * span);
  grad.addColorStop(0, layer.color);
  grad.addColorStop(1, layer.color2);
  return grad;
}

function traceShapePath(ctx: CanvasRenderingContext2D, shape: LiveryShapeType, hw: number, hh: number): void {
  ctx.beginPath();
  if (shape === 'square' || shape === 'rectangle' || shape === 'stripe') {
    ctx.rect(-hw, -hh, hw * 2, hh * 2);
  } else if (shape === 'circle') {
    ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
  } else if (shape === 'triangle') {
    ctx.moveTo(0, -hh);
    ctx.lineTo(hw, hh);
    ctx.lineTo(-hw, hh);
    ctx.closePath();
  } else if (shape === 'diamond') {
    ctx.moveTo(0, -hh);
    ctx.lineTo(hw, 0);
    ctx.lineTo(0, hh);
    ctx.lineTo(-hw, 0);
    ctx.closePath();
  } else if (shape === 'pentagon') {
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      const px = Math.cos(a) * hw;
      const py = Math.sin(a) * hh;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (shape === 'hexagon') {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      const px = Math.cos(a) * hw;
      const py = Math.sin(a) * hh;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (shape === 'star') {
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const r = i % 2 === 0 ? 1 : 0.44;
      const px = Math.cos(a) * hw * r;
      const py = Math.sin(a) * hh * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
}

function getBaseSizeForLayer(layer: LiveryLayer, zone: LiveryZone): { w: number; h: number } {
  const rect = LIVERY_ZONE_RECTS[zone];
  const base = Math.min(rect.w, rect.h);
  const scaleX = layer.useIndependentScale ? layer.scaleX : layer.scale;
  const scaleY = layer.useIndependentScale ? layer.scaleY : layer.scale;

  if (layer.type === 'sponsor') {
    const bw = base * 1.45;
    const bh = bw * (96 / 512);
    return { w: bw * scaleX * 1.8, h: bh * scaleY * 1.8 };
  }
  if (layer.type === 'text') {
    const bh = base * 0.42;
    return { w: bh * scaleX * 3.8, h: bh * scaleY };
  }
  const shape = layer.shape ?? 'rectangle';
  if (shape === 'stripe') {
    return { w: base * 2.2 * scaleX, h: base * 0.14 * scaleY };
  }
  if (shape === 'rectangle') {
    return { w: base * 1.15 * scaleX, h: base * 0.56 * scaleY };
  }
  return { w: base * 0.62 * scaleX, h: base * 0.62 * scaleY };
}

function drawLayerInstance(
  ctx: CanvasRenderingContext2D,
  layer: LiveryLayer,
  zone: LiveryZone,
  u: number,
  v: number,
  rotationDeg: number,
  flipX: boolean,
  flipY: boolean
): void {
  const rect = LIVERY_ZONE_RECTS[zone];
  const cx = rect.x + u * rect.w;
  const cy = rect.y + v * rect.h;
  const { w, h } = getBaseSizeForLayer(layer, zone);
  const hw = w * 0.5;
  const hh = h * 0.5;

  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.x, rect.y, rect.w, rect.h);
  ctx.clip();

  ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
  ctx.translate(cx, cy);
  ctx.rotate((rotationDeg * Math.PI) / 180);

  if (layer.type === 'shape') {
    if (flipX || flipY) {
      ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    }
    const shape = layer.shape ?? 'rectangle';
    ctx.fillStyle = createFillStyle(ctx, layer, hw, hh);
    traceShapePath(ctx, shape, hw, hh);
    ctx.fill();
  } else if (layer.type === 'text') {
    // Keep text upright & left-to-right readable on both mirrored sides
    const text = (layer.text ?? '').trim();
    if (text) {
      const fontId = layer.font ?? 'chakra';
      const fontFamily = FONT_FAMILY_MAP[fontId] || FONT_FAMILY_MAP.chakra;
      const fontPx = Math.max(12, Math.round(h));
      ctx.font = `900 ${fontPx}px ${fontFamily}`;
      const metrics = ctx.measureText(text);
      const measuredW = Math.max(1, metrics.width);
      const drawScaleX = layer.useIndependentScale ? Math.min(3.5, Math.max(0.25, layer.scaleX / Math.max(0.2, layer.scaleY))) : 1;
      ctx.scale(drawScaleX, 1);
      ctx.fillStyle = createFillStyle(ctx, layer, measuredW * 0.5, fontPx * 0.5);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 0, fontPx * 0.04);
    }
  } else if (layer.type === 'sponsor' && layer.sponsorId) {
    // Render transparent logo at full atlas scale onto isolated scratch canvas so destination-out cutouts stay razor sharp
    const sw = Math.max(192, Math.min(1536, Math.round(w * LIVERY_ATLAS_SCALE)));
    const sh = Math.max(48, Math.min(512, Math.round(h * LIVERY_ATLAS_SCALE)));
    const { canvas: sc, ctx: sctx } = getSponsorScratch(sw, sh);
    drawSponsorLogo(sctx, layer.sponsorId as SponsorBrand, sw, sh, true);
    ctx.drawImage(sc, -hw, -hh, w, h);
  }

  ctx.restore();
}

export function renderLiveryCanvas(canvas: HTMLCanvasElement, layers: LiveryLayer[]): boolean {
  if (canvas.width !== LIVERY_ATLAS_SIZE) canvas.width = LIVERY_ATLAS_SIZE;
  if (canvas.height !== LIVERY_ATLAS_SIZE) canvas.height = LIVERY_ATLAS_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  ctx.clearRect(0, 0, LIVERY_ATLAS_SIZE, LIVERY_ATLAS_SIZE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.save();
  ctx.scale(LIVERY_ATLAS_SCALE, LIVERY_ATLAS_SCALE);

  let drewAny = false;
  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i];
    if (!layer.visible || layer.opacity <= 0.002) continue;
    drewAny = true;

    drawLayerInstance(ctx, layer, layer.zone, layer.x, layer.y, layer.rotation, false, false);

    if (layer.mirror) {
      if (layer.zone === 'right') {
        drawLayerInstance(ctx, layer, 'left', 1 - layer.x, layer.y, -layer.rotation, true, false);
      } else if (layer.zone === 'left') {
        drawLayerInstance(ctx, layer, 'right', 1 - layer.x, layer.y, -layer.rotation, true, false);
      } else if (layer.zone === 'top') {
        drawLayerInstance(ctx, layer, 'top', layer.x, 1 - layer.y, -layer.rotation, false, true);
      } else {
        drawLayerInstance(ctx, layer, layer.zone, 1 - layer.x, layer.y, -layer.rotation, true, false);
      }
    }
  }
  ctx.restore();
  return drewAny;
}

export function getLiverySignature(layers: LiveryLayer[] | undefined): string {
  if (!layers || layers.length === 0) return '';
  let hasVisible = false;
  for (let i = 0; i < layers.length; i++) {
    if (layers[i].visible && layers[i].opacity > 0.002) {
      hasVisible = true;
      break;
    }
  }
  if (!hasVisible) return '';
  return JSON.stringify(layers);
}

interface CachedLiveryEntry {
  texture: THREE.CanvasTexture;
  canvas: HTMLCanvasElement;
  layers: LiveryLayer[];
  hasText: boolean;
  lastUsed: number;
}

const MAX_CACHED_TEXTURES = 24;
const textureCache = new Map<string, CachedLiveryEntry>();
let lruClock = 0;

function hasVisibleLayers(layers: LiveryLayer[] | undefined): boolean {
  if (!layers || layers.length === 0) return false;
  for (let i = 0; i < layers.length; i++) {
    if (layers[i].visible && layers[i].opacity > 0.002) {
      return true;
    }
  }
  return false;
}

function configureLiveryTexture(texture: THREE.CanvasTexture, maxAnisotropy: number): void {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = Math.min(16, Math.max(1, Math.round(maxAnisotropy || 1)));
  texture.needsUpdate = true;
}

function createFreshLiveryEntry(
  layers: LiveryLayer[],
  maxAnisotropy: number
): CachedLiveryEntry | null {
  if (typeof document === 'undefined') return null;
  // Retry once on a fresh canvas if the first draw unexpectedly fails or yields a 0×0 canvas.
  for (let attempt = 0; attempt < 2; attempt++) {
    const canvas = document.createElement('canvas');
    const drew = renderLiveryCanvas(canvas, layers);
    if (drew && canvas.width > 0 && canvas.height > 0) {
      const texture = new THREE.CanvasTexture(canvas);
      configureLiveryTexture(texture, maxAnisotropy);
      return {
        texture,
        canvas,
        layers: layers.map((l) => ({ ...l })),
        hasText: layers.some((l) => l.type === 'text' && l.visible),
        lastUsed: ++lruClock,
      };
    }
  }
  return null;
}

function evictOldestCacheKeyIfNeeded(): void {
  // Never dispose or mutate evicted textures in-place: menu, garage, or race grid rigs may still reference them.
  if (textureCache.size < MAX_CACHED_TEXTURES) return;
  let oldestKey: string | null = null;
  let oldestUse = Infinity;
  textureCache.forEach((entry, key) => {
    if (entry.lastUsed < oldestUse) {
      oldestUse = entry.lastUsed;
      oldestKey = key;
    }
  });
  if (oldestKey) {
    textureCache.delete(oldestKey);
  }
}

export function getLiveryTexture(
  layers: LiveryLayer[] | undefined,
  maxAnisotropy = 4,
  fallbackLayers?: LiveryLayer[]
): { texture: THREE.Texture; hasLivery: boolean } {
  const activeLayers =
    layers === undefined && fallbackLayers && fallbackLayers.length > 0
      ? fallbackLayers
      : layers;
  const sig = getLiverySignature(activeLayers);
  if (!sig || !activeLayers) {
    return { texture: getEmptyLiveryTexture(), hasLivery: false };
  }

  const existing = textureCache.get(sig);
  if (existing) {
    existing.lastUsed = ++lruClock;
    if (existing.canvas.width <= 0 || existing.canvas.height <= 0) {
      if (renderLiveryCanvas(existing.canvas, existing.layers)) {
        configureLiveryTexture(existing.texture, maxAnisotropy);
      } else if (hasVisibleLayers(fallbackLayers)) {
        const fbSig = getLiverySignature(fallbackLayers);
        const fbExisting = fbSig ? textureCache.get(fbSig) : null;
        if (fbExisting && fbExisting.canvas.width > 0 && fbExisting.canvas.height > 0) {
          fbExisting.lastUsed = ++lruClock;
          fbExisting.texture.needsUpdate = true;
          return { texture: fbExisting.texture, hasLivery: true };
        }
        const fbEntry = createFreshLiveryEntry(fallbackLayers!, maxAnisotropy);
        if (fbEntry && fbSig) {
          evictOldestCacheKeyIfNeeded();
          textureCache.set(fbSig, fbEntry);
          return { texture: fbEntry.texture, hasLivery: true };
        }
      }
    }
    const desiredAniso = Math.min(16, Math.max(1, Math.round(maxAnisotropy || 1)));
    if (existing.texture.anisotropy < desiredAniso) {
      existing.texture.anisotropy = desiredAniso;
      existing.texture.needsUpdate = true;
    }
    return { texture: existing.texture, hasLivery: true };
  }

  let entry = createFreshLiveryEntry(activeLayers, maxAnisotropy);
  let targetSig = sig;

  if (!entry && hasVisibleLayers(fallbackLayers) && fallbackLayers !== activeLayers) {
    const fbSig = getLiverySignature(fallbackLayers);
    const fbExisting = fbSig ? textureCache.get(fbSig) : null;
    if (fbExisting && fbExisting.canvas.width > 0 && fbExisting.canvas.height > 0) {
      fbExisting.lastUsed = ++lruClock;
      return { texture: fbExisting.texture, hasLivery: true };
    }
    entry = createFreshLiveryEntry(fallbackLayers!, maxAnisotropy);
    targetSig = fbSig;
  }

  if (!entry || !targetSig) {
    return { texture: getEmptyLiveryTexture(), hasLivery: false };
  }

  evictOldestCacheKeyIfNeeded();
  textureCache.set(targetSig, entry);
  return { texture: entry.texture, hasLivery: true };
}

export function markAllLiveryTexturesDirty(): void {
  if (sharedEmptyTexture) {
    sharedEmptyTexture.needsUpdate = true;
  }
  textureCache.forEach((entry) => {
    if (entry.canvas.width <= 0 || entry.canvas.height <= 0) {
      renderLiveryCanvas(entry.canvas, entry.layers);
    }
    entry.texture.needsUpdate = true;
  });
}

export function rebuildLiveryTextTextures(): void {
  textureCache.forEach((entry) => {
    if (entry.hasText || entry.canvas.width <= 0 || entry.canvas.height <= 0) {
      if (renderLiveryCanvas(entry.canvas, entry.layers)) {
        entry.texture.needsUpdate = true;
      }
    }
  });
}

export const LIVERY_WORLD_BOUNDS = {
  zMin: -2.48,
  zMax: 2.52,
  zSpan: 5.0,
  xMin: -0.98,
  xMax: 0.98,
  xSpan: 1.96,
  yMin: 0.08,
  yMax: 0.98,
  ySpan: 0.9,
} as const;

export function isInsideCockpitTubLocal(lp: THREE.Vector3, ln: THREE.Vector3): boolean {
  return (
    lp.z > -0.58 &&
    lp.z < 0.56 &&
    Math.abs(lp.x) < 0.245 &&
    lp.y < 0.562 &&
    (ln.x * lp.x < -0.02 || (Math.abs(ln.z) > 0.5 && lp.z > -0.54 && lp.z < 0.42))
  );
}

export interface LiveryZoneProjection {
  zone: LiveryZone;
  u: number;
  v: number;
  weight: number;
}

export function computeZoneUvForLocalPoint(
  zone: LiveryZone,
  lp: THREE.Vector3
): { u: number; v: number } {
  const b = LIVERY_WORLD_BOUNDS;
  switch (zone) {
    case 'right':
      return {
        u: (b.zMax - lp.z) / b.zSpan,
        v: (b.yMax - lp.y) / b.ySpan,
      };
    case 'left':
      return {
        u: (lp.z - b.zMin) / b.zSpan,
        v: (b.yMax - lp.y) / b.ySpan,
      };
    case 'top':
      return {
        u: (lp.z - b.zMin) / b.zSpan,
        v: (b.xMax - lp.x) / b.xSpan,
      };
    case 'front':
      return {
        u: (b.xMax - lp.x) / b.xSpan,
        v: (b.yMax - lp.y) / b.ySpan,
      };
    case 'rear':
      return {
        u: (lp.x - b.xMin) / b.xSpan,
        v: (b.yMax - lp.y) / b.ySpan,
      };
  }
}

export function projectLocalHitToLiveryZone(
  lp: THREE.Vector3,
  ln: THREE.Vector3,
  preferredZone?: LiveryZone | null
): LiveryZoneProjection | null {
  if (isInsideCockpitTubLocal(lp, ln)) return null;

  const candidates: LiveryZoneProjection[] = [];
  if (ln.x > 0.36 && lp.x >= -0.02) {
    const uv = computeZoneUvForLocalPoint('right', lp);
    if (uv.u >= -0.02 && uv.u <= 1.02 && uv.v >= -0.02 && uv.v <= 1.02) {
      candidates.push({ zone: 'right', u: uv.u, v: uv.v, weight: ln.x });
    }
  } else if (ln.x < -0.36 && lp.x <= 0.02) {
    const uv = computeZoneUvForLocalPoint('left', lp);
    if (uv.u >= -0.02 && uv.u <= 1.02 && uv.v >= -0.02 && uv.v <= 1.02) {
      candidates.push({ zone: 'left', u: uv.u, v: uv.v, weight: -ln.x });
    }
  }

  if (ln.y > 0.36) {
    const uv = computeZoneUvForLocalPoint('top', lp);
    if (uv.u >= -0.02 && uv.u <= 1.02 && uv.v >= -0.02 && uv.v <= 1.02) {
      candidates.push({ zone: 'top', u: uv.u, v: uv.v, weight: ln.y });
    }
  }

  if (ln.z < -0.4) {
    const uv = computeZoneUvForLocalPoint('front', lp);
    if (uv.u >= -0.02 && uv.u <= 1.02 && uv.v >= -0.02 && uv.v <= 1.02) {
      candidates.push({ zone: 'front', u: uv.u, v: uv.v, weight: -ln.z });
    }
  } else if (ln.z > 0.4) {
    const uv = computeZoneUvForLocalPoint('rear', lp);
    if (uv.u >= -0.02 && uv.u <= 1.02 && uv.v >= -0.02 && uv.v <= 1.02) {
      candidates.push({ zone: 'rear', u: uv.u, v: uv.v, weight: ln.z });
    }
  }

  if (candidates.length === 0) return null;

  if (preferredZone) {
    const match = candidates.find((c) => c.zone === preferredZone);
    if (match) return match;
  }

  candidates.sort((a, b) => b.weight - a.weight);
  return candidates[0];
}

export function getLayerWorldHalfSize(
  layer: LiveryLayer,
  zone: LiveryZone
): { halfRight: number; halfDown: number } {
  const rect = LIVERY_ZONE_RECTS[zone];
  const { w, h } = getBaseSizeForLayer(layer, zone);
  let effW = w;
  if (layer.type === 'text') {
    const len = Math.max(1, (layer.text ?? '').trim().length);
    const scaleX = layer.useIndependentScale ? layer.scaleX : layer.scale;
    const scaleY = layer.useIndependentScale ? layer.scaleY : layer.scale;
    const stretch = layer.useIndependentScale
      ? Math.min(3.5, Math.max(0.25, scaleX / Math.max(0.2, scaleY)))
      : 1;
    effW = Math.min(rect.w * 0.92, h * 0.6 * len * stretch);
  }
  const b = LIVERY_WORLD_BOUNDS;
  const worldSpanU =
    zone === 'right' || zone === 'left' || zone === 'top' ? b.zSpan : b.xSpan;
  const worldSpanV = zone === 'top' ? b.xSpan : b.ySpan;
  return {
    halfRight: Math.max(0.035, (effW * 0.5 / rect.w) * worldSpanU),
    halfDown: Math.max(0.03, (h * 0.5 / rect.h) * worldSpanV),
  };
}

export function getLayerMirrorPose(layer: LiveryLayer): {
  zone: LiveryZone;
  u: number;
  v: number;
  rotation: number;
} {
  if (layer.zone === 'right') {
    return { zone: 'left', u: 1 - layer.x, v: layer.y, rotation: -layer.rotation };
  }
  if (layer.zone === 'left') {
    return { zone: 'right', u: 1 - layer.x, v: layer.y, rotation: -layer.rotation };
  }
  if (layer.zone === 'top') {
    return { zone: 'top', u: layer.x, v: 1 - layer.y, rotation: -layer.rotation };
  }
  return { zone: layer.zone, u: 1 - layer.x, v: layer.y, rotation: -layer.rotation };
}

export function zoneUvToLocalAxes(zone: LiveryZone, u: number, v: number): {
  anchor: THREE.Vector3;
  rayOrigin: THREE.Vector3;
  rayDir: THREE.Vector3;
  right: THREE.Vector3;
  down: THREE.Vector3;
  normal: THREE.Vector3;
} {
  const b = LIVERY_WORLD_BOUNDS;
  if (zone === 'right') {
    const z = b.zMax - u * b.zSpan;
    const y = b.yMax - v * b.ySpan;
    return {
      anchor: new THREE.Vector3(0.55, y, z),
      rayOrigin: new THREE.Vector3(1.5, y, z),
      rayDir: new THREE.Vector3(-1, 0, 0),
      right: new THREE.Vector3(0, 0, -1),
      down: new THREE.Vector3(0, -1, 0),
      normal: new THREE.Vector3(1, 0, 0),
    };
  }
  if (zone === 'left') {
    const z = b.zMin + u * b.zSpan;
    const y = b.yMax - v * b.ySpan;
    return {
      anchor: new THREE.Vector3(-0.55, y, z),
      rayOrigin: new THREE.Vector3(-1.5, y, z),
      rayDir: new THREE.Vector3(1, 0, 0),
      right: new THREE.Vector3(0, 0, 1),
      down: new THREE.Vector3(0, -1, 0),
      normal: new THREE.Vector3(-1, 0, 0),
    };
  }
  if (zone === 'top') {
    const z = b.zMin + u * b.zSpan;
    const x = b.xMax - v * b.xSpan;
    return {
      anchor: new THREE.Vector3(x, 0.56, z),
      rayOrigin: new THREE.Vector3(x, 1.55, z),
      rayDir: new THREE.Vector3(0, -1, 0),
      right: new THREE.Vector3(0, 0, 1),
      down: new THREE.Vector3(-1, 0, 0),
      normal: new THREE.Vector3(0, 1, 0),
    };
  }
  if (zone === 'front') {
    const x = b.xMax - u * b.xSpan;
    const y = b.yMax - v * b.ySpan;
    return {
      anchor: new THREE.Vector3(x, y, -1.6),
      rayOrigin: new THREE.Vector3(x, y, -3.2),
      rayDir: new THREE.Vector3(0, 0, 1),
      right: new THREE.Vector3(-1, 0, 0),
      down: new THREE.Vector3(0, -1, 0),
      normal: new THREE.Vector3(0, 0, -1),
    };
  }
  const x = b.xMin + u * b.xSpan;
  const y = b.yMax - v * b.ySpan;
  return {
    anchor: new THREE.Vector3(x, y, 2.15),
    rayOrigin: new THREE.Vector3(x, y, 3.3),
    rayDir: new THREE.Vector3(0, 0, -1),
    right: new THREE.Vector3(1, 0, 0),
    down: new THREE.Vector3(0, -1, 0),
    normal: new THREE.Vector3(0, 0, 1),
  };
}

function testInstanceHit(
  layer: LiveryLayer,
  zone: LiveryZone,
  cxU: number,
  cxV: number,
  rotDeg: number,
  hitU: number,
  hitV: number
): boolean {
  const b = LIVERY_WORLD_BOUNDS;
  const worldSpanU =
    zone === 'right' || zone === 'left' || zone === 'top' ? b.zSpan : b.xSpan;
  const worldSpanV = zone === 'top' ? b.xSpan : b.ySpan;
  const duWorld = (hitU - cxU) * worldSpanU;
  const dvWorld = (hitV - cxV) * worldSpanV;
  const rad = (-rotDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const lx = duWorld * c - dvWorld * s;
  const ly = duWorld * s + dvWorld * c;
  const { halfRight, halfDown } = getLayerWorldHalfSize(layer, zone);
  const pad = 1.2;
  const tolX = Math.max(0.085, halfRight * pad);
  const tolY = Math.max(0.075, halfDown * pad);
  return Math.abs(lx) <= tolX && Math.abs(ly) <= tolY;
}

export function hitTestLayerAtZoneUv(
  layers: LiveryLayer[],
  zone: LiveryZone,
  hitU: number,
  hitV: number
): { layer: LiveryLayer; isMirror: boolean } | null {
  for (let i = layers.length - 1; i >= 0; i--) {
    const layer = layers[i];
    if (!layer.visible || layer.opacity <= 0.01) continue;
    if (
      layer.zone === zone &&
      testInstanceHit(layer, layer.zone, layer.x, layer.y, layer.rotation, hitU, hitV)
    ) {
      return { layer, isMirror: false };
    }
    if (layer.mirror) {
      const m = getLayerMirrorPose(layer);
      if (
        m.zone === zone &&
        testInstanceHit(layer, m.zone, m.u, m.v, m.rotation, hitU, hitV)
      ) {
        return { layer, isMirror: true };
      }
    }
  }
  return null;
}

export function hitTestSingleLayer(
  layer: LiveryLayer,
  zone: LiveryZone,
  hitU: number,
  hitV: number
): { isMirror: boolean } | null {
  if (!layer.visible || layer.opacity <= 0.01) return null;
  if (
    layer.zone === zone &&
    testInstanceHit(layer, layer.zone, layer.x, layer.y, layer.rotation, hitU, hitV)
  ) {
    return { isMirror: false };
  }
  if (layer.mirror) {
    const m = getLayerMirrorPose(layer);
    if (
      m.zone === zone &&
      testInstanceHit(layer, m.zone, m.u, m.v, m.rotation, hitU, hitV)
    ) {
      return { isMirror: true };
    }
  }
  return null;
}

