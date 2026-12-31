import * as THREE from 'three';
import { getDefaultLiveryLayers } from '../data/teams';
import { getTireCompound } from '../data/tires';
import { DriverConfig, TeamConfig, TireCompoundId } from '../types/game';
import { getLiveryTexture, isTextureCanvasReady } from './liveryCanvas';

export interface CarRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  frontLeftSteer: THREE.Group;
  frontRightSteer: THREE.Group;
  wheels: THREE.Group[];
  steeringWheelGroup: THREE.Group;
  drsFlap: THREE.Mesh;
  helmetGroup: THREE.Group;
  haloGroup: THREE.Group;
  mirrorsGroup: THREE.Group;
  paintableMeshes: THREE.Mesh[];
  updateLivery: (team: TeamConfig, driver: DriverConfig) => void;
  refreshTextures: (team?: TeamConfig, driver?: DriverConfig) => boolean;
  hasReadyTextures: () => boolean;
  setTireCompound: (compoundId: TireCompoundId) => void;
  setSteerAngle: (angleRad: number) => void;
  setSuspensionAttitude: (pitchRad: number, rollRad: number) => void;
  spinWheels: (distanceMeters: number) => void;
  setDrsOpen: (open: boolean, dt: number) => void;
  setCockpitView: (isCockpit: boolean) => void;
  setTcamHelmetView: (
    visible: boolean,
    posY?: number,
    posZ?: number,
    scale?: number,
    yawRad?: number,
    pitchRad?: number
  ) => void;
  setTcamRearCulled: (culled: boolean) => void;
  setHaloVisible: (visible: boolean) => void;
  setMirrorsVisible: (visible: boolean) => void;
  setMirrorTexture: (tex: THREE.Texture | null) => void;
  setDashboardActive: (active: boolean) => void;
  setDashboardTelemetry: (gear: number, speedKph: number, rpm: number) => void;
  setCastShadow: (enabled: boolean) => void;
  dispose: () => void;
}

const DASH_W = 256;
const DASH_H = 144;
const DASH_LED_COUNT = 12;
const DASH_GREEN_END = Math.floor(DASH_LED_COUNT / 3); // 4 green
const DASH_RED_END = Math.floor((DASH_LED_COUNT * 2) / 3); // 4 red, remaining 4 blue

let carTextureAnisotropy = 8;

export function setCarTextureAnisotropy(maxAnisotropy: number): void {
  const clamped = Math.max(1, Math.min(16, Math.round(maxAnisotropy || 1)));
  if (clamped === carTextureAnisotropy) return;
  carTextureAnisotropy = clamped;
  if (sharedIdleDashTex && sharedIdleDashTex.anisotropy !== clamped) {
    sharedIdleDashTex.anisotropy = clamped;
    sharedIdleDashTex.needsUpdate = true;
  }
  sharedNumberTextures.forEach((entry) => {
    if (entry.texture.anisotropy !== clamped) {
      entry.texture.anisotropy = clamped;
      entry.texture.needsUpdate = true;
    }
  });
}

let cachedDashScale: number | null = null;
function getDashScale(): number {
  if (cachedDashScale !== null) return cachedDashScale;
  // Crisp 768x432 steering wheel OLED display on Android APK & desktop (single texture per player car)
  cachedDashScale = 3;
  return cachedDashScale;
}

let sharedBaseDashCanvas: HTMLCanvasElement | null = null;
let sharedIdleDashTex: THREE.CanvasTexture | null = null;

function getSharedBaseDashCanvas(): HTMLCanvasElement | null {
  if (sharedBaseDashCanvas) return sharedBaseDashCanvas;
  if (typeof document === 'undefined') return null;
  const scale = getDashScale();
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(DASH_W * scale);
  canvas.height = Math.round(DASH_H * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Deep black OLED screen background
  ctx.fillStyle = '#05070b';
  ctx.fillRect(0, 0, DASH_W, DASH_H);

  // Subtle dark outer bezel hairline
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, DASH_W - 4, DASH_H - 4);

  // Unlit 12-segment F1 RPM LED bar slots (3 proportional blocks: green / red / blue)
  const totalSegs = DASH_LED_COUNT;
  const barLeft = 12;
  const barGap = 4;
  const segW = Math.floor((DASH_W - barLeft * 2 - barGap * (totalSegs - 1)) / totalSegs);
  const segH = 18;
  const barTop = 10;
  ctx.fillStyle = '#161b24';
  for (let i = 0; i < totalSegs; i++) {
    const x = barLeft + i * (segW + barGap);
    ctx.fillRect(x, barTop, segW, segH);
  }

  // Left card frame: Current Gear
  ctx.fillStyle = '#0b0f17';
  ctx.fillRect(12, 36, 94, 96);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(12, 36, 94, 96);

  // Right card frame: Speed + static KM/H unit
  ctx.fillStyle = '#0b0f17';
  ctx.fillRect(114, 36, 130, 96);
  ctx.strokeRect(114, 36, 130, 96);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 15px "Chakra Petch", system-ui, sans-serif';
  ctx.fillText('KM/H', 179, 114);

  sharedBaseDashCanvas = canvas;
  return canvas;
}

function drawWheelDashboard(
  ctx: CanvasRenderingContext2D,
  gear: number,
  speedKph: number,
  rpmBucket: number,
  shiftFlashOff = false
): void {
  const scale = getDashScale();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const baseCanvas = getSharedBaseDashCanvas();
  if (baseCanvas) {
    ctx.drawImage(baseCanvas, 0, 0, DASH_W, DASH_H);
  } else {
    ctx.fillStyle = '#05070b';
    ctx.fillRect(0, 0, DASH_W, DASH_H);
  }

  // Lit RPM LED segments: proportional 3-color pattern (green -> red -> blue, no orange)
  const totalSegs = DASH_LED_COUNT;
  const barLeft = 12;
  const barGap = 4;
  const segW = Math.floor((DASH_W - barLeft * 2 - barGap * (totalSegs - 1)) / totalSegs);
  const segH = 18;
  const barTop = 10;
  const litCount = Math.min(totalSegs, Math.max(0, rpmBucket));
  const inShiftZone = litCount > DASH_RED_END;

  for (let i = 0; i < litCount; i++) {
    const x = barLeft + i * (segW + barGap);
    if (i < DASH_GREEN_END) {
      ctx.fillStyle = '#22c55e';
    } else if (i < DASH_RED_END) {
      ctx.fillStyle = '#ef4444';
    } else {
      ctx.fillStyle = inShiftZone && shiftFlashOff ? '#172554' : '#3b82f6';
    }
    ctx.fillRect(x, barTop, segW, segH);
    // Bright crisp top highlight inside lit blue LEDs on optimal shift flash
    if (i >= DASH_RED_END && !(inShiftZone && shiftFlashOff)) {
      ctx.fillStyle = '#93c5fd';
      ctx.fillRect(x + 2, barTop + 2, Math.max(1, segW - 4), 4);
    }
  }

  // Current Gear & Speed readouts (solid white gear number decoupled from RPM LED flash)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 76px "Chakra Petch", system-ui, sans-serif';
  ctx.fillText(gear <= 0 ? 'N' : String(gear), 59, 86);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 50px "Chakra Petch", system-ui, sans-serif';
  ctx.fillText(String(Math.max(0, Math.round(speedKph))), 179, 76);
}

function getSharedIdleDashTexture(): THREE.CanvasTexture | null {
  if (sharedIdleDashTex) return sharedIdleDashTex;
  if (typeof document === 'undefined') return null;
  const scale = getDashScale();
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(DASH_W * scale);
  canvas.height = Math.round(DASH_H * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  drawWheelDashboard(ctx, 0, 0, 1, false);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = carTextureAnisotropy;
  sharedIdleDashTex = tex;
  return tex;
}

const NUMBER_LOGICAL_W = 256;
const NUMBER_LOGICAL_H = 176;
const NUMBER_CANVAS_SCALE = 2;
const NUMBER_CANVAS_W = NUMBER_LOGICAL_W * NUMBER_CANVAS_SCALE;
const NUMBER_CANVAS_H = NUMBER_LOGICAL_H * NUMBER_CANVAS_SCALE;

interface CachedNumberEntry {
  texture: THREE.CanvasTexture;
  canvas: HTMLCanvasElement;
}

const sharedNumberTextures = new Map<number, CachedNumberEntry>();

function drawNumberCanvas(canvas: HTMLCanvasElement, num: number): boolean {
  if (canvas.width !== NUMBER_CANVAS_W) canvas.width = NUMBER_CANVAS_W;
  if (canvas.height !== NUMBER_CANVAS_H) canvas.height = NUMBER_CANVAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  ctx.setTransform(NUMBER_CANVAS_SCALE, 0, 0, NUMBER_CANVAS_SCALE, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const text = String(num);
  const fontSize = text.length === 1 ? 148 : 138;
  ctx.clearRect(0, 0, NUMBER_LOGICAL_W, NUMBER_LOGICAL_H);
  ctx.font = `italic 700 ${fontSize}px "Chakra Petch", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  ctx.strokeStyle = '#090b10';
  ctx.lineWidth = text.length === 1 ? 18 : 17;
  ctx.strokeText(text, NUMBER_LOGICAL_W * 0.48, NUMBER_LOGICAL_H * 0.53);

  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, NUMBER_LOGICAL_W * 0.48, NUMBER_LOGICAL_H * 0.53);
  return canvas.width > 0 && canvas.height > 0;
}

function getSharedNumberTexture(rawNumber: number): THREE.CanvasTexture | null {
  const num = Math.max(1, Math.min(99, Math.round(rawNumber || 1)));
  const existing = sharedNumberTextures.get(num);
  if (existing) {
    if (existing.canvas.width <= 0 || existing.canvas.height <= 0) {
      if (drawNumberCanvas(existing.canvas, num)) {
        existing.texture.needsUpdate = true;
      }
    }
    return existing.texture;
  }
  if (typeof document === 'undefined') return null;

  for (let attempt = 0; attempt < 2; attempt++) {
    const canvas = document.createElement('canvas');
    if (drawNumberCanvas(canvas, num)) {
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = carTextureAnisotropy;
      tex.needsUpdate = true;
      sharedNumberTextures.set(num, { texture: tex, canvas });
      return tex;
    }
  }
  return null;
}

export function markSharedCarTexturesDirty(): void {
  if (sharedIdleDashTex) {
    const img = sharedIdleDashTex.image as HTMLCanvasElement | undefined;
    if (img && (img.width <= 0 || img.height <= 0)) {
      const scale = getDashScale();
      img.width = Math.round(DASH_W * scale);
      img.height = Math.round(DASH_H * scale);
      const ctx = img.getContext('2d');
      if (ctx) drawWheelDashboard(ctx, 0, 0, 1, false);
    }
    sharedIdleDashTex.needsUpdate = true;
  }
  sharedNumberTextures.forEach((entry, num) => {
    if (entry.canvas.width <= 0 || entry.canvas.height <= 0) {
      drawNumberCanvas(entry.canvas, num);
    }
    entry.texture.needsUpdate = true;
  });
}

export function rebuildSharedNumberTextures(): void {
  sharedNumberTextures.forEach((entry, num) => {
    if (drawNumberCanvas(entry.canvas, num)) {
      entry.texture.needsUpdate = true;
    }
  });
}

interface BakedChunk {
  geo: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  colorHex?: number;
}

const _tmpVec = new THREE.Vector3();
const _tmpNorm = new THREE.Vector3();
const _tmpNormMat = new THREE.Matrix3();
const _tmpColor = new THREE.Color();
const _scratchObj = new THREE.Object3D();

function makeMatrix(
  px = 0,
  py = 0,
  pz = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1
): THREE.Matrix4 {
  _scratchObj.position.set(px, py, pz);
  _scratchObj.rotation.set(rx, ry, rz);
  _scratchObj.scale.set(sx, sy, sz);
  _scratchObj.updateMatrix();
  return _scratchObj.matrix.clone();
}

function applyTriangleLiveryMask(
  nonIndexedGeo: THREE.BufferGeometry,
  shouldExclude: (nx: number, ny: number, nz: number, cx: number, cy: number, cz: number) => boolean
): THREE.BufferGeometry {
  const posAttr = nonIndexedGeo.getAttribute('position');
  const normAttr = nonIndexedGeo.getAttribute('normal');
  const count = posAttr.count;
  const mask = new Float32Array(count);
  for (let i = 0; i < count; i += 3) {
    const nx = (normAttr.getX(i) + normAttr.getX(i + 1) + normAttr.getX(i + 2)) / 3;
    const ny = (normAttr.getY(i) + normAttr.getY(i + 1) + normAttr.getY(i + 2)) / 3;
    const nz = (normAttr.getZ(i) + normAttr.getZ(i + 1) + normAttr.getZ(i + 2)) / 3;
    const cx = (posAttr.getX(i) + posAttr.getX(i + 1) + posAttr.getX(i + 2)) / 3;
    const cy = (posAttr.getY(i) + posAttr.getY(i + 1) + posAttr.getY(i + 2)) / 3;
    const cz = (posAttr.getZ(i) + posAttr.getZ(i + 1) + posAttr.getZ(i + 2)) / 3;
    const val = shouldExclude(nx, ny, nz, cx, cy, cz) ? 0.0 : 1.0;
    mask[i] = val;
    mask[i + 1] = val;
    mask[i + 2] = val;
  }
  nonIndexedGeo.setAttribute('aLiveryMask', new THREE.BufferAttribute(mask, 1));
  return nonIndexedGeo;
}

function mergeBakedChunks(
  chunks: BakedChunk[],
  withVertexColors = false,
  withLiveryMask = false
): THREE.BufferGeometry {
  const prepared: Array<{
    geo: THREE.BufferGeometry;
    owned: boolean;
    matrix: THREE.Matrix4;
    colorHex: number;
  }> = [];
  let totalVerts = 0;

  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i];
    const nonIdx = c.geo.index ? c.geo.toNonIndexed() : c.geo;
    if (!nonIdx.getAttribute('normal')) {
      nonIdx.computeVertexNormals();
    }
    const count = nonIdx.getAttribute('position').count;
    totalVerts += count;
    prepared.push({
      geo: nonIdx,
      owned: nonIdx !== c.geo,
      matrix: c.matrix,
      colorHex: c.colorHex ?? 0xffffff,
    });
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = withVertexColors ? new Float32Array(totalVerts * 3) : null;
  const liveryMasks = withLiveryMask ? new Float32Array(totalVerts) : null;

  let offset = 0;
  for (let i = 0; i < prepared.length; i++) {
    const item = prepared[i];
    const posAttr = item.geo.getAttribute('position');
    const normAttr = item.geo.getAttribute('normal');
    const maskAttr = withLiveryMask ? item.geo.getAttribute('aLiveryMask') : null;
    _tmpNormMat.getNormalMatrix(item.matrix);

    if (colors) {
      _tmpColor.setHex(item.colorHex);
    }

    for (let v = 0; v < posAttr.count; v++) {
      _tmpVec.set(posAttr.getX(v), posAttr.getY(v), posAttr.getZ(v)).applyMatrix4(item.matrix);
      _tmpNorm.set(normAttr.getX(v), normAttr.getY(v), normAttr.getZ(v)).applyMatrix3(_tmpNormMat).normalize();
      const idx = (offset + v) * 3;
      positions[idx] = _tmpVec.x;
      positions[idx + 1] = _tmpVec.y;
      positions[idx + 2] = _tmpVec.z;
      normals[idx] = _tmpNorm.x;
      normals[idx + 1] = _tmpNorm.y;
      normals[idx + 2] = _tmpNorm.z;
      if (colors) {
        colors[idx] = _tmpColor.r;
        colors[idx + 1] = _tmpColor.g;
        colors[idx + 2] = _tmpColor.b;
      }
      if (liveryMasks) {
        liveryMasks[offset + v] = maskAttr ? maskAttr.getX(v) : 1.0;
      }
    }

    offset += posAttr.count;
    if (item.owned) item.geo.dispose();
  }

  // Dispose original input geos once extracted
  for (let i = 0; i < chunks.length; i++) {
    chunks[i].geo.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  if (colors) {
    merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  if (liveryMasks) {
    merged.setAttribute('aLiveryMask', new THREE.BufferAttribute(liveryMasks, 1));
  }
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

function buildMergedUvDecalGeo(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = geos.map((g) => {
    const out = g.index ? g.toNonIndexed() : g;
    if (!out.getAttribute('normal')) {
      out.computeVertexNormals();
    }
    return { out, owned: out !== g };
  });

  let totalVerts = 0;
  for (let i = 0; i < nonIndexed.length; i++) {
    totalVerts += nonIndexed[i].out.getAttribute('position').count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let vOffset = 0;
  for (let i = 0; i < nonIndexed.length; i++) {
    const geo = nonIndexed[i].out;
    const posAttr = geo.getAttribute('position');
    const normAttr = geo.getAttribute('normal');
    const uvAttr = geo.getAttribute('uv');
    for (let v = 0; v < posAttr.count; v++) {
      const idx3 = (vOffset + v) * 3;
      const idx2 = (vOffset + v) * 2;
      positions[idx3] = posAttr.getX(v);
      positions[idx3 + 1] = posAttr.getY(v);
      positions[idx3 + 2] = posAttr.getZ(v);
      normals[idx3] = normAttr.getX(v);
      normals[idx3 + 1] = normAttr.getY(v);
      normals[idx3 + 2] = normAttr.getZ(v);
      uvs[idx2] = uvAttr.getX(v);
      uvs[idx2 + 1] = uvAttr.getY(v);
    }
    vOffset += posAttr.count;
    if (nonIndexed[i].owned) geo.dispose();
  }

  for (let i = 0; i < geos.length; i++) {
    geos[i].dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

interface CarGeometryTemplates {
  contactPlaneGeo: THREE.BufferGeometry;
  bodyPrimaryGeo: THREE.BufferGeometry;
  bodyPrimaryNoRearGeo: THREE.BufferGeometry;
  tcamRearPrimaryGeo: THREE.BufferGeometry;
  bodySecondaryGeo: THREE.BufferGeometry;
  bodySecondaryNoRearGeo: THREE.BufferGeometry;
  tcamRearSecondaryGeo: THREE.BufferGeometry;
  bodyAccentGeo: THREE.BufferGeometry;
  haloPrimaryGeo: THREE.BufferGeometry;
  haloSecondaryGeo: THREE.BufferGeometry;
  haloStripeGeo: THREE.BufferGeometry;
  haloCarbonGeo: THREE.BufferGeometry;
  bodyCarbonGeo: THREE.BufferGeometry;
  bodyCarbonNoRearGeo: THREE.BufferGeometry;
  tcamRearCarbonGeo: THREE.BufferGeometry;
  bodyDarkCarbonGeo: THREE.BufferGeometry;
  bodyDarkCarbonNoRearGeo: THREE.BufferGeometry;
  tcamRearDarkCarbonGeo: THREE.BufferGeometry;
  numberDecalsGeo: THREE.BufferGeometry;
  drsFlapGeo: THREE.BufferGeometry;
  tCamBarGeo: THREE.BufferGeometry;
  exhaustGeo: THREE.BufferGeometry;
  rainLightGeo: THREE.BufferGeometry;
  mirrorCarbonGeo: THREE.BufferGeometry;
  mirrorGlassGeo: THREE.BufferGeometry;
  helmetShellGeo: THREE.BufferGeometry;
  visorGeo: THREE.BufferGeometry;
  wheelBodyGeo: THREE.BufferGeometry;
  wheelDarkGeo: THREE.BufferGeometry;
  wheelGloveGeo: THREE.BufferGeometry;
  wheelDialsGeo: THREE.BufferGeometry;
  wheelScreenGeo: THREE.BufferGeometry;
  frontWheelMainL: THREE.BufferGeometry;
  frontWheelMainR: THREE.BufferGeometry;
  rearWheelMainL: THREE.BufferGeometry;
  rearWheelMainR: THREE.BufferGeometry;
  frontRingL: THREE.BufferGeometry;
  frontRingR: THREE.BufferGeometry;
  rearRingL: THREE.BufferGeometry;
  rearRingR: THREE.BufferGeometry;
  frontTireStripeGeo: THREE.BufferGeometry;
  rearTireStripeGeo: THREE.BufferGeometry;
  frontEyebrowL: THREE.BufferGeometry;
  frontEyebrowR: THREE.BufferGeometry;
}

let cachedTemplates: CarGeometryTemplates | null = null;

function getCarGeometryTemplates(): CarGeometryTemplates {
  if (cachedTemplates) return cachedTemplates;

  const ident = new THREE.Matrix4();
  const primaryChunks: BakedChunk[] = [];
  const secondaryChunks: BakedChunk[] = [];
  const accentChunks: BakedChunk[] = [];
  const haloPrimaryChunks: BakedChunk[] = [];
  const haloSecondaryChunks: BakedChunk[] = [];
  const haloStripeChunks: BakedChunk[] = [];
  const haloCarbonChunks: BakedChunk[] = [];
  const carbonChunks: BakedChunk[] = [];
  const darkCarbonChunks: BakedChunk[] = [];
  const tcamRearPrimaryChunks: BakedChunk[] = [];
  const tcamRearSecondaryChunks: BakedChunk[] = [];
  const tcamRearCarbonChunks: BakedChunk[] = [];
  const tcamRearDarkCarbonChunks: BakedChunk[] = [];

  // 1. Floor Plank & Diffuser (dark carbon base)
  const floorShape = new THREE.Shape();
  floorShape.moveTo(-0.34, -0.75);
  floorShape.lineTo(0.34, -0.75);
  floorShape.lineTo(0.88, -0.2);
  floorShape.lineTo(0.92, 1.35);
  floorShape.lineTo(0.54, 2.25);
  floorShape.lineTo(-0.54, 2.25);
  floorShape.lineTo(-0.92, 1.35);
  floorShape.lineTo(-0.88, -0.2);
  floorShape.closePath();

  const floorGeo = new THREE.ExtrudeGeometry(floorShape, { depth: 0.05, bevelEnabled: false });
  floorGeo.rotateX(Math.PI / 2);
  darkCarbonChunks.push({ geo: floorGeo, matrix: makeMatrix(0, 0.1, 0) });

  carbonChunks.push({
    geo: new THREE.BoxGeometry(1.86, 0.035, 1.85),
    matrix: makeMatrix(0, 0.09, 0.65),
  });

  // 2. Faceted Low-Poly 3-Plane Modern F1 Nose (original z = -2.42 length with compact beveled tip cap)
  const noseStations = [
    { z: -0.48, topY: 0.566, sideY: 0.498, botY: 0.150, halfTopW: 0.204, halfSideW: 0.274, halfBotW: 0.244 },
    { z: -1.12, topY: 0.512, sideY: 0.446, botY: 0.156, halfTopW: 0.186, halfSideW: 0.252, halfBotW: 0.222 },
    { z: -1.82, topY: 0.408, sideY: 0.344, botY: 0.146, halfTopW: 0.126, halfSideW: 0.182, halfBotW: 0.160 },
    { z: -2.35, topY: 0.264, sideY: 0.218, botY: 0.160, halfTopW: 0.088, halfSideW: 0.124, halfBotW: 0.110 },
    { z: -2.40, topY: 0.238, sideY: 0.202, botY: 0.164, halfTopW: 0.058, halfSideW: 0.084, halfBotW: 0.074 },
  ];
  const nosePositions: number[] = [];
  const noseIndices: number[] = [];
  for (let i = 0; i < noseStations.length; i++) {
    const s = noseStations[i];
    nosePositions.push(
      -s.halfTopW, s.topY, s.z,
      s.halfTopW, s.topY, s.z,
      s.halfSideW, s.sideY, s.z,
      s.halfBotW, s.botY, s.z,
      -s.halfBotW, s.botY, s.z,
      -s.halfSideW, s.sideY, s.z
    );
    if (i > 0) {
      const a = (i - 1) * 6;
      const b = i * 6;
      for (let k = 0; k < 6; k++) {
        const kn = (k + 1) % 6;
        noseIndices.push(a + k, a + kn, b + kn, a + k, b + kn, b + k);
      }
    }
  }
  noseIndices.push(0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 5, 4);
  const tipBase = (noseStations.length - 1) * 6;
  const noseApexIdx = nosePositions.length / 3;
  nosePositions.push(0, 0.200, -2.42);
  for (let k = 0; k < 6; k++) {
    const kn = (k + 1) % 6;
    noseIndices.push(tipBase + k, tipBase + kn, noseApexIdx);
  }
  const rawNoseGeo = new THREE.BufferGeometry();
  rawNoseGeo.setAttribute('position', new THREE.Float32BufferAttribute(nosePositions, 3));
  rawNoseGeo.setIndex(noseIndices);
  const noseGeo = rawNoseGeo.toNonIndexed();
  rawNoseGeo.dispose();
  noseGeo.computeVertexNormals();
  // Exclude nose rear cap (facing into cockpit tub) and flat underside
  applyTriangleLiveryMask(
    noseGeo,
    (_nx, ny, nz, _cx, _cy, cz) => (nz > 0.5 && cz > -0.52) || ny < -0.5
  );
  primaryChunks.push({ geo: noseGeo, matrix: ident });

  // Slim tucked carbon pylons connecting nose underside to front wing mainplane
  for (const side of [-1, 1] as const) {
    carbonChunks.push({
      geo: new THREE.BoxGeometry(0.020, 0.026, 0.16),
      matrix: makeMatrix(side * 0.080, 0.155, -2.24),
    });
  }

  carbonChunks.push({
    geo: new THREE.BoxGeometry(0.36, 0.020, 0.055),
    matrix: makeMatrix(0, 0.563, -0.485, 0.09, 0, 0),
  });
  // Cockpit side walls: exact original dimensions through z = 0.42 (|x| = 0.180..0.275, y = 0.165..0.565),
  // tucking only the protruding rear corner (z = 0.42..0.58) flush inside the untouched side fairing & sidepod deck.
  const buildCockpitSideWallGeo = (side: -1 | 1): THREE.BufferGeometry => {
    const stations = [
      { z: -0.56, innerX: 0.180, outerX: 0.275, topY: 0.565, botY: 0.165 },
      { z: 0.42, innerX: 0.180, outerX: 0.275, topY: 0.565, botY: 0.165 },
      { z: 0.58, innerX: 0.180, outerX: 0.228, topY: 0.515, botY: 0.165 },
    ];
    const RING_VERTS = 4;
    const positions: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i < stations.length; i++) {
      const s = stations[i];
      positions.push(
        side * s.innerX, s.botY, s.z,
        side * s.innerX, s.topY, s.z,
        side * s.outerX, s.topY, s.z,
        side * s.outerX, s.botY, s.z
      );
      if (i > 0) {
        const a = (i - 1) * RING_VERTS;
        const b = i * RING_VERTS;
        for (let k = 0; k < RING_VERTS; k++) {
          const kn = (k + 1) % RING_VERTS;
          if (side === 1) indices.push(a + k, b + k, b + kn, a + k, b + kn, a + kn);
          else indices.push(a + k, a + kn, b + kn, a + k, b + kn, b + k);
        }
      }
    }
    if (side === 1) indices.push(0, 1, 2, 0, 2, 3);
    else indices.push(0, 2, 1, 0, 3, 2);
    const last = (stations.length - 1) * RING_VERTS;
    if (side === 1) indices.push(last, last + 2, last + 1, last, last + 3, last + 2);
    else indices.push(last, last + 1, last + 2, last, last + 2, last + 3);
    const raw = new THREE.BufferGeometry();
    raw.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    raw.setIndex(indices);
    const flat = raw.toNonIndexed();
    raw.dispose();
    flat.computeVertexNormals();
    // Strictly exclude inner cockpit wall (facing centerline x = 0), bottom, and internal tub end caps
    applyTriangleLiveryMask(
      flat,
      (nx, ny, nz) => nx * side < -0.25 || ny < -0.5 || Math.abs(nz) > 0.5
    );
    return flat;
  };
  primaryChunks.push({ geo: buildCockpitSideWallGeo(-1), matrix: ident });
  primaryChunks.push({ geo: buildCockpitSideWallGeo(1), matrix: ident });
  darkCarbonChunks.push({
    geo: new THREE.BoxGeometry(0.54, 0.14, 1.24),
    matrix: makeMatrix(0, 0.20, 0.01),
  });

  // 3. Sculpted Low-Poly Sidepods & Stripes
  interface SidepodStation {
    zTop: number;
    zMid: number;
    zBot: number;
    innerX: number;
    deckOuterX: number;
    topOuterX: number;
    midOuterX: number;
    botOuterX: number;
    topY: number;
    shoulderY: number;
    midY: number;
    botY: number;
  }

  const sidepodStations: SidepodStation[] = [
    {
      zTop: -0.595, zMid: -0.575, zBot: -0.540,
      innerX: 0.255, deckOuterX: 0.490, topOuterX: 0.565, midOuterX: 0.555, botOuterX: 0.475,
      topY: 0.486, shoulderY: 0.440, midY: 0.355, botY: 0.245,
    },
    {
      zTop: -0.36, zMid: -0.36, zBot: -0.36,
      innerX: 0.255, deckOuterX: 0.580, topOuterX: 0.675, midOuterX: 0.695, botOuterX: 0.625,
      topY: 0.515, shoulderY: 0.460, midY: 0.365, botY: 0.175,
    },
    {
      zTop: -0.05, zMid: -0.05, zBot: -0.05,
      innerX: 0.255, deckOuterX: 0.600, topOuterX: 0.695, midOuterX: 0.725, botOuterX: 0.680,
      topY: 0.560, shoulderY: 0.495, midY: 0.385, botY: 0.150,
    },
    {
      zTop: 0.42, zMid: 0.42, zBot: 0.42,
      innerX: 0.235, deckOuterX: 0.575, topOuterX: 0.665, midOuterX: 0.710, botOuterX: 0.675,
      topY: 0.542, shoulderY: 0.475, midY: 0.370, botY: 0.150,
    },
    {
      zTop: 0.88, zMid: 0.88, zBot: 0.88,
      innerX: 0.200, deckOuterX: 0.480, topOuterX: 0.555, midOuterX: 0.610, botOuterX: 0.595,
      topY: 0.472, shoulderY: 0.415, midY: 0.325, botY: 0.150,
    },
    {
      zTop: 1.28, zMid: 1.28, zBot: 1.28,
      innerX: 0.170, deckOuterX: 0.355, topOuterX: 0.415, midOuterX: 0.460, botOuterX: 0.475,
      topY: 0.370, shoulderY: 0.325, midY: 0.265, botY: 0.150,
    },
    {
      zTop: 1.58, zMid: 1.58, zBot: 1.58,
      innerX: 0.140, deckOuterX: 0.225, topOuterX: 0.265, midOuterX: 0.300, botOuterX: 0.320,
      topY: 0.280, shoulderY: 0.250, midY: 0.210, botY: 0.150,
    },
  ];

  const buildSidepodGeo = (side: -1 | 1): THREE.BufferGeometry => {
    const positions: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i < sidepodStations.length; i++) {
      const s = sidepodStations[i];
      positions.push(
        side * s.innerX, s.topY, s.zTop,
        side * s.deckOuterX, s.topY - 0.02, s.zTop,
        side * s.topOuterX, s.shoulderY, s.zTop,
        side * s.midOuterX, s.midY, s.zMid,
        side * s.botOuterX, s.botY, s.zBot,
        side * s.innerX, s.botY, s.zBot
      );
      if (i > 0) {
        const a = (i - 1) * 6;
        const b = i * 6;
        for (let k = 0; k < 6; k++) {
          const kn = (k + 1) % 6;
          if (side === 1) indices.push(a + k, b + k, b + kn, a + k, b + kn, a + kn);
          else indices.push(a + k, a + kn, b + kn, a + k, b + kn, b + k);
        }
      }
    }
    if (side === 1) indices.push(0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5);
    else indices.push(0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 5, 4);
    const last = (sidepodStations.length - 1) * 6;
    if (side === 1) {
      indices.push(last, last + 2, last + 1, last, last + 3, last + 2, last, last + 4, last + 3, last, last + 5, last + 4);
    } else {
      indices.push(last, last + 1, last + 2, last, last + 2, last + 3, last, last + 3, last + 4, last, last + 4, last + 5);
    }
    const rawGeo = new THREE.BufferGeometry();
    rawGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    rawGeo.setIndex(indices);
    const flatGeo = rawGeo.toNonIndexed();
    rawGeo.dispose();
    flatGeo.computeVertexNormals();
    // Exclude inner cockpit-facing sidepod wall, underside facing floor, and hidden rear tail cap
    applyTriangleLiveryMask(
      flatGeo,
      (nx, ny, nz, _cx, _cy, cz) =>
        nx * side < -0.25 || ny < -0.5 || (nz > 0.5 && cz > 1.45)
    );
    return flatGeo;
  };
  primaryChunks.push({ geo: buildSidepodGeo(-1), matrix: ident });
  primaryChunks.push({ geo: buildSidepodGeo(1), matrix: ident });

  darkCarbonChunks.push({
    geo: new THREE.BoxGeometry(0.24, 0.155, 0.045),
    matrix: makeMatrix(-0.415, 0.352, -0.568, -0.22, 0, 0),
  });
  darkCarbonChunks.push({
    geo: new THREE.BoxGeometry(0.24, 0.155, 0.045),
    matrix: makeMatrix(0.415, 0.352, -0.568, -0.22, 0, 0),
  });

  // Engine Cover + Roll Hoop Airbox + Dorsal Shark Fin + T-Cam
  const engineCoverGeo = new THREE.BoxGeometry(0.48, 0.36, 1.55);
  const ecPos = engineCoverGeo.attributes.position;
  for (let i = 0; i < ecPos.count; i++) {
    const x = ecPos.getX(i);
    const y = ecPos.getY(i);
    const z = ecPos.getZ(i);
    const t = (z + 0.775) / 1.55;
    const taperX = 1.0 - t * 0.58;
    const taperY = y > 0 ? 1.0 - t * 0.52 : 1.0;
    ecPos.setXYZ(i, x * taperX, y * taperY, z);
  }
  engineCoverGeo.computeVertexNormals();
  const engineCoverFlatGeo = engineCoverGeo.toNonIndexed();
  engineCoverGeo.dispose();
  engineCoverFlatGeo.computeVertexNormals();
  // Exclude front cockpit bulkhead behind driver's helmet and underside
  applyTriangleLiveryMask(
    engineCoverFlatGeo,
    (_nx, ny, nz) => nz < -0.5 || ny < -0.5
  );
  // Engine cover, roll-hoop airbox, airbox inlet, intake strip, dorsal fin & T-Cam stalk
  // are grouped so forward T-CAM on the player car can cull them (they enclose camZ ≈ 0.38
  // and clip the near plane as a full-width horizontal bodywork line when T-CAM is lowered).
  tcamRearPrimaryChunks.push({ geo: engineCoverFlatGeo, matrix: makeMatrix(0, 0.56, 1.12) });

  tcamRearSecondaryChunks.push({
    geo: new THREE.BoxGeometry(0.32, 0.12, 0.58),
    matrix: makeMatrix(0, 0.69, 0.9, 0.25, 0, 0),
  });
  tcamRearPrimaryChunks.push({
    geo: new THREE.BoxGeometry(0.28, 0.22, 0.26),
    matrix: makeMatrix(0, 0.82, 0.46),
  });
  tcamRearDarkCarbonChunks.push({
    geo: new THREE.BoxGeometry(0.18, 0.14, 0.06),
    matrix: makeMatrix(0, 0.82, 0.34),
  });

  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(0.95, 0);
  finShape.lineTo(0.95, 0.14);
  finShape.lineTo(0.1, 0.32);
  finShape.lineTo(0, 0.32);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.03, bevelEnabled: false });
  finGeo.rotateY(-Math.PI / 2);
  tcamRearSecondaryChunks.push({ geo: finGeo, matrix: makeMatrix(0.015, 0.62, 0.56) });

  tcamRearCarbonChunks.push({
    geo: new THREE.BoxGeometry(0.05, 0.08, 0.08),
    matrix: makeMatrix(0, 0.96, 0.46),
  });
  const tCamBarGeo = new THREE.BoxGeometry(0.32, 0.045, 0.09);
  tCamBarGeo.translate(0, 1.01, 0.46);

  // 4. Stepped Swept Front Wing (baked at frontWingGroup offset 0, 0.13, -2.30)
  interface WingStation {
    x: number;
    zFront: number;
    zBack: number;
    yTopFront: number;
    yTopBack: number;
    yBotFront: number;
    yBotBack: number;
  }

  const buildSweptWingGeo = (stations: WingStation[]): THREE.BufferGeometry => {
    const positions: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i < stations.length; i++) {
      const s = stations[i];
      positions.push(
        s.x, s.yTopFront, s.zFront,
        s.x, s.yTopBack, s.zBack,
        s.x, s.yBotBack, s.zBack,
        s.x, s.yBotFront, s.zFront
      );
      if (i > 0) {
        const a = (i - 1) * 4;
        const b = i * 4;
        for (let k = 0; k < 4; k++) {
          const kn = (k + 1) % 4;
          indices.push(a + k, a + kn, b + kn, a + k, b + kn, b + k);
        }
      }
    }
    indices.push(0, 3, 2, 0, 2, 1);
    const last = (stations.length - 1) * 4;
    indices.push(last, last + 1, last + 2, last, last + 2, last + 3);
    const rawGeo = new THREE.BufferGeometry();
    rawGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    rawGeo.setIndex(indices);
    const flatGeo = rawGeo.toNonIndexed();
    rawGeo.dispose();
    flatGeo.computeVertexNormals();
    return flatGeo;
  };

  const fwMat = makeMatrix(0, 0.13, -2.30);
  const fwMainStations: WingStation[] = [
    { x: -0.97, zFront: -0.055, zBack: 0.255, yTopFront: 0.024, yTopBack: 0.024, yBotFront: -0.016, yBotBack: -0.016 },
    { x: -0.57, zFront: -0.132, zBack: 0.198, yTopFront: 0.021, yTopBack: 0.021, yBotFront: -0.019, yBotBack: -0.019 },
    { x: -0.18, zFront: -0.170, zBack: 0.170, yTopFront: 0.020, yTopBack: 0.020, yBotFront: -0.020, yBotBack: -0.020 },
    { x: 0.18, zFront: -0.170, zBack: 0.170, yTopFront: 0.020, yTopBack: 0.020, yBotFront: -0.020, yBotBack: -0.020 },
    { x: 0.57, zFront: -0.132, zBack: 0.198, yTopFront: 0.021, yTopBack: 0.021, yBotFront: -0.019, yBotBack: -0.019 },
    { x: 0.97, zFront: -0.055, zBack: 0.255, yTopFront: 0.024, yTopBack: 0.024, yBotFront: -0.016, yBotBack: -0.016 },
  ];
  carbonChunks.push({ geo: buildSweptWingGeo(fwMainStations), matrix: fwMat });

  const fwFlapLeftStations: WingStation[] = [
    { x: -0.955, zFront: 0.075, zBack: 0.275, yTopFront: 0.044, yTopBack: 0.092, yBotFront: 0.012, yBotBack: 0.060 },
    { x: -0.57, zFront: 0.014, zBack: 0.224, yTopFront: 0.042, yTopBack: 0.090, yBotFront: 0.010, yBotBack: 0.058 },
    { x: -0.18, zFront: -0.020, zBack: 0.195, yTopFront: 0.040, yTopBack: 0.088, yBotFront: 0.008, yBotBack: 0.056 },
  ];
  const fwFlapRightStations = fwFlapLeftStations.slice().reverse().map((s) => ({ ...s, x: -s.x }));
  secondaryChunks.push({ geo: buildSweptWingGeo(fwFlapLeftStations), matrix: fwMat });
  secondaryChunks.push({ geo: buildSweptWingGeo(fwFlapRightStations), matrix: fwMat });

  const fwStripeLeftStations: WingStation[] = [
    { x: -0.74, zFront: 0.045, zBack: 0.242, yTopFront: 0.047, yTopBack: 0.095, yBotFront: 0.036, yBotBack: 0.084 },
    { x: -0.57, zFront: 0.018, zBack: 0.220, yTopFront: 0.046, yTopBack: 0.094, yBotFront: 0.035, yBotBack: 0.083 },
    { x: -0.50, zFront: 0.012, zBack: 0.215, yTopFront: 0.045, yTopBack: 0.093, yBotFront: 0.034, yBotBack: 0.082 },
  ];
  const fwStripeRightStations = fwStripeLeftStations.slice().reverse().map((s) => ({ ...s, x: -s.x }));
  accentChunks.push({ geo: buildSweptWingGeo(fwStripeLeftStations), matrix: fwMat });
  accentChunks.push({ geo: buildSweptWingGeo(fwStripeRightStations), matrix: fwMat });

  const fwEndShape = new THREE.Shape();
  fwEndShape.moveTo(-0.10, -0.025);
  fwEndShape.lineTo(0.30, -0.025);
  fwEndShape.lineTo(0.28, 0.210);
  fwEndShape.lineTo(-0.06, 0.100);
  fwEndShape.closePath();

  const fwEndGeoL = new THREE.ExtrudeGeometry(fwEndShape, { depth: 0.045, bevelEnabled: false });
  fwEndGeoL.translate(0, 0, -0.0225);
  fwEndGeoL.rotateY(-Math.PI / 2);
  const fwEndGeoR = fwEndGeoL.clone();
  carbonChunks.push({ geo: fwEndGeoL, matrix: makeMatrix(-0.97, 0.13, -2.30) });
  carbonChunks.push({ geo: fwEndGeoR, matrix: makeMatrix(0.97, 0.13, -2.30) });

  // 5. Stepped Rear Wing static parts (baked at rearWingGroup offset 0, 0.72, 2.24) + Beam Wing + Rear Crash Structure & Diffuser + DRS Flap
  carbonChunks.push({
    geo: new THREE.BoxGeometry(0.05, 0.46, 0.16),
    matrix: makeMatrix(0, 0.72 - 0.22, 2.24 - 0.05),
  });
  secondaryChunks.push({
    geo: new THREE.BoxGeometry(1.06, 0.045, 0.24),
    matrix: makeMatrix(0, 0.72 + 0.02, 2.24 + 0.02, -0.18, 0, 0),
  });
  accentChunks.push({
    geo: new THREE.BoxGeometry(0.28, 0.05, 0.25),
    matrix: makeMatrix(0, 0.72 + 0.025, 2.24 + 0.02, -0.18, 0, 0),
  });
  primaryChunks.push({
    geo: new THREE.BoxGeometry(0.04, 0.56, 0.42),
    matrix: makeMatrix(-0.55, 0.72 - 0.08, 2.24 + 0.04),
  });
  primaryChunks.push({
    geo: new THREE.BoxGeometry(0.04, 0.56, 0.42),
    matrix: makeMatrix(0.55, 0.72 - 0.08, 2.24 + 0.04),
  });
  const drsFlapGeo = new THREE.BoxGeometry(1.04, 0.04, 0.18);

  // Swept low-poly beam wing tying the central rear pylon into both rear wing endplates above the exhaust
  const beamWingStations: WingStation[] = [
    { x: -0.532, zFront: 2.17, zBack: 2.33, yTopFront: 0.422, yTopBack: 0.465, yBotFront: 0.388, yBotBack: 0.432 },
    { x: -0.28, zFront: 2.15, zBack: 2.32, yTopFront: 0.432, yTopBack: 0.474, yBotFront: 0.398, yBotBack: 0.440 },
    { x: 0, zFront: 2.13, zBack: 2.31, yTopFront: 0.444, yTopBack: 0.486, yBotFront: 0.410, yBotBack: 0.452 },
    { x: 0.28, zFront: 2.15, zBack: 2.32, yTopFront: 0.432, yTopBack: 0.474, yBotFront: 0.398, yBotBack: 0.440 },
    { x: 0.532, zFront: 2.17, zBack: 2.33, yTopFront: 0.422, yTopBack: 0.465, yBotFront: 0.388, yBotBack: 0.432 },
  ];
  carbonChunks.push({ geo: buildSweptWingGeo(beamWingStations), matrix: ident });

  // Helper to loft symmetric faceted low-poly rear structures along Z
  interface ZLoftStation {
    z: number;
    halfTopW: number;
    halfBotW: number;
    topY: number;
    botY: number;
  }
  const buildZLoftedGeo = (stations: ZLoftStation[]): THREE.BufferGeometry => {
    const positions: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i < stations.length; i++) {
      const s = stations[i];
      positions.push(
        -s.halfTopW, s.topY, s.z,
        -s.halfBotW, s.botY, s.z,
        s.halfBotW, s.botY, s.z,
        s.halfTopW, s.topY, s.z
      );
      if (i > 0) {
        const a = (i - 1) * 4;
        const b = i * 4;
        for (let k = 0; k < 4; k++) {
          const kn = (k + 1) % 4;
          indices.push(a + k, a + kn, b + kn, a + k, b + kn, b + k);
        }
      }
    }
    indices.push(0, 2, 1, 0, 3, 2);
    const last = (stations.length - 1) * 4;
    indices.push(last, last + 1, last + 2, last, last + 2, last + 3);
    const rawGeo = new THREE.BufferGeometry();
    rawGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    rawGeo.setIndex(indices);
    const flatGeo = rawGeo.toNonIndexed();
    rawGeo.dispose();
    flatGeo.computeVertexNormals();
    return flatGeo;
  };

  // Tapered team-colored bodywork tail extending engine cover cleanly to the exhaust root & pylon
  primaryChunks.push({
    geo: buildZLoftedGeo([
      { z: 1.88, halfTopW: 0.094, halfBotW: 0.100, topY: 0.642, botY: 0.375 },
      { z: 2.02, halfTopW: 0.074, halfBotW: 0.088, topY: 0.525, botY: 0.358 },
      { z: 2.17, halfTopW: 0.044, halfBotW: 0.068, topY: 0.415, botY: 0.340 },
    ]),
    matrix: ident,
  });

  // Central rear gearbox / impact crash structure bridging floor, rear wishbones, exhaust, and rain light
  darkCarbonChunks.push({
    geo: buildZLoftedGeo([
      { z: 1.54, halfTopW: 0.150, halfBotW: 0.165, topY: 0.385, botY: 0.100 },
      { z: 1.84, halfTopW: 0.112, halfBotW: 0.132, topY: 0.385, botY: 0.100 },
      { z: 2.12, halfTopW: 0.074, halfBotW: 0.086, topY: 0.365, botY: 0.125 },
      { z: 2.338, halfTopW: 0.052, halfBotW: 0.052, topY: 0.272, botY: 0.132 },
    ]),
    matrix: ident,
  });

  // Low-poly stepped diffuser ramp + inner and outer diffuser strakes
  darkCarbonChunks.push({
    geo: buildZLoftedGeo([
      { z: 1.76, halfTopW: 0.480, halfBotW: 0.500, topY: 0.102, botY: 0.075 },
      { z: 2.02, halfTopW: 0.475, halfBotW: 0.495, topY: 0.155, botY: 0.082 },
      { z: 2.26, halfTopW: 0.465, halfBotW: 0.485, topY: 0.215, botY: 0.090 },
    ]),
    matrix: ident,
  });
  for (const side of [-1, 1] as const) {
    carbonChunks.push({
      geo: new THREE.BoxGeometry(0.022, 0.115, 0.30),
      matrix: makeMatrix(side * 0.21, 0.165, 2.12, -0.20, 0, 0),
    });
    carbonChunks.push({
      geo: new THREE.BoxGeometry(0.024, 0.135, 0.34),
      matrix: makeMatrix(side * 0.475, 0.175, 2.10, -0.18, 0, 0),
    });
  }

  // Carbon exhaust collar shrouding the tailpipe root + framed FIA rain light housing
  const exhaustCollarGeo = new THREE.CylinderGeometry(0.072, 0.080, 0.16, 12);
  exhaustCollarGeo.rotateX(Math.PI / 2);
  carbonChunks.push({
    geo: exhaustCollarGeo,
    matrix: makeMatrix(0, 0.34, 2.18),
  });
  carbonChunks.push({
    geo: new THREE.BoxGeometry(0.086, 0.118, 0.030),
    matrix: makeMatrix(0, 0.20, 2.336),
  });

  const exhaustGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.28, 12);
  exhaustGeo.rotateX(Math.PI / 2);
  exhaustGeo.translate(0, 0.34, 2.26);

  const rainLightGeo = new THREE.BoxGeometry(0.062, 0.094, 0.028);
  rainLightGeo.translate(0, 0.20, 2.344);

  // 6. Faceted Low-Poly Cylindrical Horseshoe Halo (closed front arch + dark inner faces) + Flattened Cylindrical Central Pylon
  const buildHorseshoeBeamGeos = (
    points: THREE.Vector3[],
    rIn: number,
    rOut: number,
    rV: number,
    capEnds = true,
    endTaperScale = 1,
    centerStripSegs?: { secondary: number[]; stripe: number[] }
  ): {
    outer: THREE.BufferGeometry;
    secondary: THREE.BufferGeometry;
    stripe: THREE.BufferGeometry;
    inner: THREE.BufferGeometry;
  } => {
    const SIDES = 8;
    const positions: number[] = [];
    const outerIndices: number[] = [];
    const secondaryIndices: number[] = [];
    const stripeIndices: number[] = [];
    const innerIndices: number[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    const tangent = new THREE.Vector3();
    const inward = new THREE.Vector3();

    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const prev = points[Math.max(0, i - 1)];
      const next = points[Math.min(points.length - 1, i + 1)];
      tangent.subVectors(next, prev).normalize();
      inward.crossVectors(tangent, up).normalize();
      const ringScale = i === 0 || i === points.length - 1 ? endTaperScale : 1;

      for (let k = 0; k < SIDES; k++) {
        const theta = ((k + 0.5) / SIDES) * Math.PI * 2;
        const cosA = Math.cos(theta);
        const sinA = Math.sin(theta);
        const rHoriz = (cosA >= 0 ? rIn : rOut) * ringScale;
        positions.push(
          p.x + inward.x * (cosA * rHoriz) + up.x * (sinA * rV * ringScale),
          p.y + inward.y * (cosA * rHoriz) + up.y * (sinA * rV * ringScale),
          p.z + inward.z * (cosA * rHoriz) + up.z * (sinA * rV * ringScale)
        );
      }

      if (i > 0) {
        const a = (i - 1) * SIDES;
        const b = i * SIDES;
        const isStripeSeg = centerStripSegs?.stripe.includes(i) ?? false;
        const isSecondarySeg = centerStripSegs?.secondary.includes(i) ?? false;
        for (let k = 0; k < SIDES; k++) {
          const kn = (k + 1) % SIDES;
          // Facets 5 (bottom), 6 (lower-inner), 7 (direct inner), 0 (upper-inner) form the dark inner shell;
          // Facets 1 (+Y top) and 2 (+Y/-Z upper-front bevel) on the centered junction segments carry the flush stripe/secondary band.
          let target: number[];
          if (k === 5 || k === 6 || k === 7 || k === 0) {
            target = innerIndices;
          } else if ((k === 1 || k === 2) && isStripeSeg) {
            target = stripeIndices;
          } else if ((k === 1 || k === 2) && isSecondarySeg) {
            target = secondaryIndices;
          } else {
            target = outerIndices;
          }
          target.push(a + k, b + k, b + kn, a + k, b + kn, a + kn);
        }
      }
    }

    if (capEnds) {
      for (let k = 1; k < SIDES - 1; k++) {
        outerIndices.push(0, k, k + 1);
      }
      const last = (points.length - 1) * SIDES;
      for (let k = 1; k < SIDES - 1; k++) {
        outerIndices.push(last, last + k + 1, last + k);
      }
    }

    const makeFlat = (idxList: number[]) => {
      const raw = new THREE.BufferGeometry();
      raw.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      raw.setIndex(idxList);
      const flat = raw.toNonIndexed();
      raw.dispose();
      flat.computeVertexNormals();
      return flat;
    };

    return {
      outer: makeFlat(outerIndices),
      secondary: makeFlat(secondaryIndices),
      stripe: makeFlat(stripeIndices),
      inner: makeFlat(innerIndices),
    };
  };

  // Halo visible arms follow the EXACT original ray through (±0.3017, 0.6987, 0.280) with zero rotation/tilt/pivot change;
  // only the final tapered vertices plunge inward into the solid blend loft & engine cover so no cut end is exposed.
  // Collinear split points at ±0.056 and ±0.022 bake the centered top (+Y) & bevel (+Y/-Z) detail directly into haloLoop (zero extra collars).
  const haloLoopPoints = [
    new THREE.Vector3(-0.220, 0.642, 0.365),
    new THREE.Vector3(-0.3017, 0.6987, 0.280),
    new THREE.Vector3(-0.330, 0.752, -0.060),
    new THREE.Vector3(-0.290, 0.772, -0.200),
    new THREE.Vector3(-0.214, 0.785, -0.282),
    new THREE.Vector3(-0.120, 0.792, -0.321),
    new THREE.Vector3(-0.056, 0.7930667, -0.3258),
    new THREE.Vector3(-0.022, 0.7936333, -0.32835),
    new THREE.Vector3(0, 0.794, -0.330),
    new THREE.Vector3(0.022, 0.7936333, -0.32835),
    new THREE.Vector3(0.056, 0.7930667, -0.3258),
    new THREE.Vector3(0.120, 0.792, -0.321),
    new THREE.Vector3(0.214, 0.785, -0.282),
    new THREE.Vector3(0.290, 0.772, -0.200),
    new THREE.Vector3(0.330, 0.752, -0.060),
    new THREE.Vector3(0.3017, 0.6987, 0.280),
    new THREE.Vector3(0.220, 0.642, 0.365),
  ];
  const haloLoop = buildHorseshoeBeamGeos(haloLoopPoints, 0.036, 0.039, 0.035, true, 0.55, {
    secondary: [7, 10],
    stripe: [8, 9],
  });
  // Mask exterior Halo arch facets (exclude inward cockpit-facing & downward faces)
  applyTriangleLiveryMask(
    haloLoop.outer,
    (nx, ny, nz, cx, _cy, cz) =>
      ny < -0.4 ||
      (Math.abs(cx) > 0.14 && nx * cx < -0.25) ||
      (Math.abs(cx) <= 0.14 && cz > -0.35 && nz > 0.35)
  );
  applyTriangleLiveryMask(
    haloLoop.secondary,
    (_nx, ny, nz, _cx, _cy, cz) => ny < -0.4 || (cz > -0.35 && nz > 0.35)
  );
  haloPrimaryChunks.push({ geo: haloLoop.outer, matrix: ident });
  haloSecondaryChunks.push({ geo: haloLoop.secondary, matrix: ident });
  haloStripeChunks.push({ geo: haloLoop.stripe, matrix: ident });
  haloCarbonChunks.push({ geo: haloLoop.inner, matrix: ident });

  // Clean, strictly planar Halo-to-bodywork side transition (zero bulge, zero dome, zero shading seam):
  // follows the flat low-poly silhouette of the bodywork directly from the cockpit rim (z = 0.10) through the
  // embedded Halo entry (z = 0.28) along one continuous flat taper into the engine cover flank (z = 0.72).
  // Both exterior and interior faces use team primary paint (primaryMat); black/carbon stays strictly inside Halo & pylon.
  const buildHaloSideTransitionGeo = (side: -1 | 1): THREE.BufferGeometry => {
    const stations = [
      { z: 0.10, innerX: 0.230, outerX: 0.3968, topY: 0.569, botY: 0.535 },
      { z: 0.28, innerX: 0.180, outerX: 0.342, topY: 0.735, botY: 0.518 },
      { z: 0.40, innerX: 0.146, outerX: 0.305, topY: 0.703, botY: 0.506 },
      { z: 0.56, innerX: 0.142, outerX: 0.256, topY: 0.661, botY: 0.492 },
      { z: 0.72, innerX: 0.150, outerX: 0.208, topY: 0.618, botY: 0.478 },
    ];

    const RING_VERTS = 4;
    const positions: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i < stations.length; i++) {
      const s = stations[i];
      positions.push(
        side * s.innerX, s.botY, s.z,
        side * s.innerX, s.topY, s.z,
        side * s.outerX, s.topY, s.z,
        side * s.outerX, s.botY, s.z
      );

      if (i > 0) {
        const a = (i - 1) * RING_VERTS;
        const b = i * RING_VERTS;
        for (let k = 0; k < RING_VERTS; k++) {
          const kn = (k + 1) % RING_VERTS;
          if (side === 1) {
            indices.push(a + k, b + k, b + kn, a + k, b + kn, a + kn);
          } else {
            indices.push(a + k, a + kn, b + kn, a + k, b + kn, b + k);
          }
        }
      }
    }

    // Closed front cap (flush inside cockpit rim)
    if (side === 1) indices.push(0, 1, 2, 0, 2, 3);
    else indices.push(0, 2, 1, 0, 3, 2);

    // Closed rear cap (vanishing flush into engine cover flank)
    const last = (stations.length - 1) * RING_VERTS;
    if (side === 1) indices.push(last, last + 2, last + 1, last, last + 3, last + 2);
    else indices.push(last, last + 1, last + 2, last, last + 2, last + 3);

    const raw = new THREE.BufferGeometry();
    raw.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    raw.setIndex(indices);
    const flat = raw.toNonIndexed();
    raw.dispose();
    flat.computeVertexNormals();
    // Strictly exclude inner cockpit-facing side transition faces and underside
    applyTriangleLiveryMask(flat, (nx, ny) => nx * side < -0.25 || ny < -0.5);
    return flat;
  };
  haloPrimaryChunks.push({ geo: buildHaloSideTransitionGeo(-1), matrix: ident });
  haloPrimaryChunks.push({ geo: buildHaloSideTransitionGeo(1), matrix: ident });

  // Center brow & stripe accents are now baked directly into haloLoop (zero extra collars or z-fighting).

  // Helper: exact top deck height along the nose between stations z=-0.48 (y=0.566) and z=-1.12 (y=0.512)
  const getNoseDeckY = (z: number): number => 0.566 + ((z + 0.48) / -0.64) * (0.512 - 0.566);

  // Curved, Aero-Profiled Flattened Central Pylon (slimmer at eye level, smooth flare flush into Halo arch front)
  // Front/exterior faces of the upper flare (i >= 7) adopt team primary paint; lower shaft & all rear/cockpit faces stay matte carbon
  const buildFlattenedHaloPylonGeo = (): { outer: THREE.BufferGeometry; inner: THREE.BufferGeometry } => {
    const SIDES = 10;
    const stations: Array<{ pos: THREE.Vector3; rx: number; rz: number; vOverride?: THREE.Vector3 }> = [
      { pos: new THREE.Vector3(0, 0.528, -0.635), rx: 0.029, rz: 0.068, vOverride: new THREE.Vector3(0, 0, -1) },
      { pos: new THREE.Vector3(0, 0.556, -0.625), rx: 0.024, rz: 0.060, vOverride: new THREE.Vector3(0, 0.14, -0.990).normalize() },
      { pos: new THREE.Vector3(0, 0.588, -0.598), rx: 0.0185, rz: 0.049 },
      { pos: new THREE.Vector3(0, 0.632, -0.546), rx: 0.0155, rz: 0.043 },
      { pos: new THREE.Vector3(0, 0.678, -0.488), rx: 0.0155, rz: 0.042 },
      { pos: new THREE.Vector3(0, 0.720, -0.432), rx: 0.0170, rz: 0.042 },
      { pos: new THREE.Vector3(0, 0.748, -0.390), rx: 0.0205, rz: 0.041, vOverride: new THREE.Vector3(0, 0.34, -0.940).normalize() },
      { pos: new THREE.Vector3(0, 0.772, -0.356), rx: 0.0265, rz: 0.0395, vOverride: new THREE.Vector3(0, 0.14, -0.990).normalize() },
      { pos: new THREE.Vector3(0, 0.793, -0.334), rx: 0.0335, rz: 0.039, vOverride: new THREE.Vector3(0, 0, -1) },
    ];
    const positions: number[] = [];
    const outerIndices: number[] = [];
    const innerIndices: number[] = [];
    const uVec = new THREE.Vector3(1, 0, 0);
    const vVec = new THREE.Vector3();
    const dir = new THREE.Vector3();

    for (let i = 0; i < stations.length; i++) {
      const s = stations[i];
      if (s.vOverride) {
        vVec.copy(s.vOverride);
      } else {
        const prev = stations[Math.max(0, i - 1)].pos;
        const next = stations[Math.min(stations.length - 1, i + 1)].pos;
        dir.subVectors(next, prev).normalize();
        vVec.crossVectors(dir, uVec).normalize();
      }

      for (let k = 0; k < SIDES; k++) {
        const theta = ((k + 0.5) / SIDES) * Math.PI * 2;
        const cosA = Math.cos(theta);
        const sinA = Math.sin(theta);
        // Subtle aerodynamic teardrop bias (full leading edge -Z flush with arch, clean trailing edge +Z)
        const aeroBias = sinA < 0 ? 0.96 : 1.01;
        positions.push(
          s.pos.x + uVec.x * (cosA * s.rx) + vVec.x * (sinA * s.rz * aeroBias),
          s.pos.y + uVec.y * (cosA * s.rx) + vVec.y * (sinA * s.rz * aeroBias),
          s.pos.z + uVec.z * (cosA * s.rx) + vVec.z * (sinA * s.rz * aeroBias)
        );
      }

      if (i > 0) {
        const a = (i - 1) * SIDES;
        const b = i * SIDES;
        for (let k = 0; k < SIDES; k++) {
          const kn = (k + 1) % SIDES;
          // k = 5..8 face cockpit (+Z); k = 0..4 and 9 face forward/exterior (-Z / flanks)
          const isCockpitSide = k >= 5 && k <= 8;
          const target = i >= 7 && !isCockpitSide ? outerIndices : innerIndices;
          target.push(a + k, a + kn, b + kn, a + k, b + kn, b + k);
        }
      }
    }

    const makeFlat = (idxList: number[]) => {
      const raw = new THREE.BufferGeometry();
      raw.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      raw.setIndex(idxList);
      const flat = raw.toNonIndexed();
      raw.dispose();
      flat.computeVertexNormals();
      return flat;
    };

    return {
      outer: makeFlat(outerIndices),
      inner: makeFlat(innerIndices),
    };
  };
  const haloPylon = buildFlattenedHaloPylonGeo();
  applyTriangleLiveryMask(haloPylon.outer, (_nx, _ny, nz) => nz > 0.35);
  haloPrimaryChunks.push({ geo: haloPylon.outer, matrix: ident });
  haloCarbonChunks.push({ geo: haloPylon.inner, matrix: ident });

  // Sculpted upper fillet saddle cradling the front Halo arch into the central pylon:
  // outer faces take team primary paint; inner cockpit-facing facets (5,6,7,0) match the Halo carbon interior exactly
  const buildHaloUpperFilletGeo = (): { outer: THREE.BufferGeometry; inner: THREE.BufferGeometry } => {
    const SIDES = 8;
    const saddlePoints = [
      new THREE.Vector3(-0.095, 0.7928, -0.3230),
      new THREE.Vector3(-0.068, 0.7932, -0.3256),
      new THREE.Vector3(-0.042, 0.7935, -0.3279),
      new THREE.Vector3(-0.020, 0.7938, -0.3294),
      new THREE.Vector3(0.0, 0.7940, -0.3300),
      new THREE.Vector3(0.020, 0.7938, -0.3294),
      new THREE.Vector3(0.042, 0.7935, -0.3279),
      new THREE.Vector3(0.068, 0.7932, -0.3256),
      new THREE.Vector3(0.095, 0.7928, -0.3230),
    ];
    const positions: number[] = [];
    const outerIndices: number[] = [];
    const innerIndices: number[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    const tangent = new THREE.Vector3();
    const inward = new THREE.Vector3();

    for (let i = 0; i < saddlePoints.length; i++) {
      const p = saddlePoints[i];
      const prev = saddlePoints[Math.max(0, i - 1)];
      const next = saddlePoints[Math.min(saddlePoints.length - 1, i + 1)];
      tangent.subVectors(next, prev).normalize();
      inward.crossVectors(tangent, up).normalize();

      const u = Math.min(1, Math.abs(p.x) / 0.095);
      const bell = Math.pow(Math.cos(u * Math.PI * 0.5), 2.1);
      const rIn = 0.0352 + 0.0012 * bell;
      const rOut = 0.0384 + 0.0022 * bell;
      const rV = 0.0342;

      for (let k = 0; k < SIDES; k++) {
        const theta = ((k + 0.5) / SIDES) * Math.PI * 2;
        const cosA = Math.cos(theta);
        const sinA = Math.sin(theta);
        const lowerMask = Math.max(0, -sinA);
        const rHoriz = cosA >= 0 ? rIn : rOut;
        const dropY = 0.024 * bell * Math.pow(lowerMask, 1.35);
        const sweepFwdZ = -0.034 * bell * Math.pow(lowerMask, 1.4);
        positions.push(
          p.x + inward.x * (cosA * rHoriz),
          p.y + inward.y * (cosA * rHoriz) + up.y * (sinA * rV) - dropY,
          p.z + inward.z * (cosA * rHoriz) + sweepFwdZ
        );
      }

      if (i > 0) {
        const a = (i - 1) * SIDES;
        const b = i * SIDES;
        for (let k = 0; k < SIDES; k++) {
          const kn = (k + 1) % SIDES;
          // Cradle only the lower-front underside (k=4) and carbon inner shell (k=5,6,7,0);
          // leave haloLoop's top (+Y), bevel (+Y/-Z), and front (-Z) faces completely unobstructed with zero overlap.
          if (k === 1 || k === 2 || k === 3) continue;
          const target = k === 5 || k === 6 || k === 7 || k === 0 ? innerIndices : outerIndices;
          target.push(a + k, b + k, b + kn, a + k, b + kn, a + kn);
        }
      }
    }

    const makeFlat = (idxList: number[]) => {
      const raw = new THREE.BufferGeometry();
      raw.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      raw.setIndex(idxList);
      const flat = raw.toNonIndexed();
      raw.dispose();
      flat.computeVertexNormals();
      return flat;
    };

    return {
      outer: makeFlat(outerIndices),
      inner: makeFlat(innerIndices),
    };
  };
  const haloUpperFillet = buildHaloUpperFilletGeo();
  applyTriangleLiveryMask(haloUpperFillet.outer, (_nx, ny, nz) => nz > 0.35 || ny < -0.45);
  haloPrimaryChunks.push({ geo: haloUpperFillet.outer, matrix: ident });
  haloCarbonChunks.push({ geo: haloUpperFillet.inner, matrix: ident });

  // Team-painted teardrop nose-deck mount plinth hugging the exact nose slope (zero gap at low garage angles)
  const buildHaloBaseMountGeo = (): THREE.BufferGeometry => {
    const stations = [
      { z: -0.535, topH: 0.009, midH: 0.003, halfTopW: 0.024, halfSideW: 0.036, halfBotW: 0.040 },
      { z: -0.585, topH: 0.017, midH: 0.008, halfTopW: 0.036, halfSideW: 0.052, halfBotW: 0.056 },
      { z: -0.635, topH: 0.019, midH: 0.009, halfTopW: 0.039, halfSideW: 0.056, halfBotW: 0.060 },
      { z: -0.688, topH: 0.014, midH: 0.006, halfTopW: 0.027, halfSideW: 0.040, halfBotW: 0.044 },
      { z: -0.735, topH: 0.004, midH: 0.001, halfTopW: 0.008, halfSideW: 0.014, halfBotW: 0.017 },
    ];
    const positions: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i < stations.length; i++) {
      const s = stations[i];
      const deckY = getNoseDeckY(s.z);
      const topY = deckY + s.topH;
      const sideY = deckY + s.midH;
      const botY = deckY - 0.004;
      positions.push(
        -s.halfTopW, topY, s.z,
        s.halfTopW, topY, s.z,
        s.halfSideW, sideY, s.z,
        s.halfBotW, botY, s.z,
        -s.halfBotW, botY, s.z,
        -s.halfSideW, sideY, s.z
      );
      if (i > 0) {
        const a = (i - 1) * 6;
        const b = i * 6;
        for (let k = 0; k < 6; k++) {
          const kn = (k + 1) % 6;
          indices.push(a + k, a + kn, b + kn, a + k, b + kn, b + k);
        }
      }
    }
    // Rear & front caps
    indices.push(0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 5, 4);
    const last = (stations.length - 1) * 6;
    indices.push(last, last + 1, last + 2, last, last + 2, last + 3, last, last + 3, last + 4, last, last + 4, last + 5);

    const raw = new THREE.BufferGeometry();
    raw.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    raw.setIndex(indices);
    const flat = raw.toNonIndexed();
    raw.dispose();
    flat.computeVertexNormals();
    applyTriangleLiveryMask(flat, (_nx, ny) => ny < -0.5);
    return flat;
  };
  haloPrimaryChunks.push({ geo: buildHaloBaseMountGeo(), matrix: ident });

  // Subtle joint collars at base socket and upper Halo arch seam (upper front takes team paint; cockpit side stays matte carbon)
  const buildHaloJointCollar = (
    rings: Array<{ pos: THREE.Vector3; rx: number; rz: number; vDir: THREE.Vector3 }>,
    splitOuterPaint = false
  ): { outer: THREE.BufferGeometry | null; inner: THREE.BufferGeometry } => {
    const SIDES = 10;
    const positions: number[] = [];
    const outerIndices: number[] = [];
    const innerIndices: number[] = [];
    const uVec = new THREE.Vector3(1, 0, 0);
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      for (let k = 0; k < SIDES; k++) {
        const theta = ((k + 0.5) / SIDES) * Math.PI * 2;
        const cosA = Math.cos(theta);
        const sinA = Math.sin(theta);
        positions.push(
          r.pos.x + uVec.x * (cosA * r.rx) + r.vDir.x * (sinA * r.rz),
          r.pos.y + uVec.y * (cosA * r.rx) + r.vDir.y * (sinA * r.rz),
          r.pos.z + uVec.z * (cosA * r.rx) + r.vDir.z * (sinA * r.rz)
        );
      }
      if (i > 0) {
        const a = (i - 1) * SIDES;
        const b = i * SIDES;
        for (let k = 0; k < SIDES; k++) {
          const kn = (k + 1) % SIDES;
          const isCockpitSide = k >= 5 && k <= 8;
          const target = splitOuterPaint && !isCockpitSide ? outerIndices : innerIndices;
          target.push(a + k, a + kn, b + kn, a + k, b + kn, b + k);
        }
      }
    }
    const makeFlat = (idxList: number[]) => {
      const raw = new THREE.BufferGeometry();
      raw.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      raw.setIndex(idxList);
      const flat = raw.toNonIndexed();
      raw.dispose();
      flat.computeVertexNormals();
      return flat;
    };
    return {
      outer: outerIndices.length > 0 ? makeFlat(outerIndices) : null,
      inner: makeFlat(innerIndices),
    };
  };
  const baseDeckY = getNoseDeckY(-0.630);
  haloCarbonChunks.push({
    geo: buildHaloJointCollar([
      { pos: new THREE.Vector3(0, baseDeckY + 0.015, -0.632), rx: 0.036, rz: 0.075, vDir: new THREE.Vector3(0, 0.084, -0.996).normalize() },
      { pos: new THREE.Vector3(0, baseDeckY + 0.024, -0.628), rx: 0.0265, rz: 0.064, vDir: new THREE.Vector3(0, 0.14, -0.990).normalize() },
    ]).inner,
    matrix: ident,
  });
  // Thin matte carbon bevel lip along the lower seam of the painted upper collar for crisp garage contour depth
  haloCarbonChunks.push({
    geo: buildHaloJointCollar([
      { pos: new THREE.Vector3(0, 0.742, -0.399), rx: 0.0218, rz: 0.0428, vDir: new THREE.Vector3(0, 0.42, -0.908).normalize() },
      { pos: new THREE.Vector3(0, 0.748, -0.391), rx: 0.0238, rz: 0.0438, vDir: new THREE.Vector3(0, 0.36, -0.933).normalize() },
    ]).inner,
    matrix: ident,
  });
  const upperJointCollar = buildHaloJointCollar(
    [
      { pos: new THREE.Vector3(0, 0.747, -0.392), rx: 0.0226, rz: 0.0432, vDir: new THREE.Vector3(0, 0.36, -0.933).normalize() },
      { pos: new THREE.Vector3(0, 0.768, -0.360), rx: 0.0298, rz: 0.0418, vDir: new THREE.Vector3(0, 0.18, -0.984).normalize() },
      { pos: new THREE.Vector3(0, 0.782, -0.340), rx: 0.0348, rz: 0.0408, vDir: new THREE.Vector3(0, 0.08, -0.997).normalize() },
    ],
    true
  );
  if (upperJointCollar.outer) {
    applyTriangleLiveryMask(upperJointCollar.outer, (_nx, _ny, nz) => nz > 0.35);
    haloPrimaryChunks.push({ geo: upperJointCollar.outer, matrix: ident });
  }
  haloCarbonChunks.push({ geo: upperJointCollar.inner, matrix: ident });

  // Side Wing Mirrors (prominent cockpit & T-CAM framing + UV-mapped for single-pass rear-view reflection)
  const mirrorCarbonChunks: BakedChunk[] = [];
  const mirrorGlassGeos: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1] as const) {
    const mirrorRy = side === -1 ? 0.14 : -0.14;
    const mirrorRx = -0.09;
    const stalkTilt = side === -1 ? -0.16 : 0.16;
    mirrorCarbonChunks.push({
      geo: new THREE.BoxGeometry(0.24, 0.028, 0.042),
      matrix: makeMatrix(side * 0.36, 0.565, -0.58, 0, 0, stalkTilt),
    });
    mirrorCarbonChunks.push({
      geo: new THREE.BoxGeometry(0.026, 0.12, 0.045),
      matrix: makeMatrix(side * 0.48, 0.53, -0.58),
    });
    const podMatrix = makeMatrix(side * 0.48, 0.61, -0.58, mirrorRx, mirrorRy, 0);
    mirrorCarbonChunks.push({
      geo: new THREE.BoxGeometry(0.22, 0.105, 0.08),
      matrix: podMatrix,
    });

    const glassGeo = new THREE.PlaneGeometry(0.185, 0.078);
    const uvAttr = glassGeo.getAttribute('uv');
    const posAttr = glassGeo.getAttribute('position');
    for (let v = 0; v < posAttr.count; v++) {
      const vx = posAttr.getX(v);
      const vy = posAttr.getY(v);
      const u =
        side === -1
          ? vx < 0
            ? 0.98
            : 0.36
          : vx < 0
            ? 0.64
            : 0.02;
      const tv = vy > 0 ? 0.94 : 0.06;
      uvAttr.setXY(v, u, tv);
    }
    uvAttr.needsUpdate = true;
    glassGeo.applyMatrix4(makeMatrix(0, 0, 0.042));
    glassGeo.applyMatrix4(podMatrix);
    mirrorGlassGeos.push(glassGeo);
  }

  // Suspension Wishbones
  const addWishboneChunks = (zPos: number, spanX: number) => {
    for (const side of [-1, 1] as const) {
      carbonChunks.push({
        geo: new THREE.BoxGeometry(spanX, 0.028, 0.06),
        matrix: makeMatrix(side * (0.22 + spanX * 0.45), 0.36, zPos, 0, 0, side * -0.06),
      });
      carbonChunks.push({
        geo: new THREE.BoxGeometry(spanX, 0.028, 0.07),
        matrix: makeMatrix(side * (0.22 + spanX * 0.45), 0.24, zPos + 0.05, 0, 0, side * 0.04),
      });
    }
  };
  addWishboneChunks(-1.46, 0.66);
  addWishboneChunks(1.68, 0.62);

  // 7. Redesigned Low-Poly Helmet (sculpted faceted shell + flush curved wrap-around visor)
  const buildHelmetGeos = (): {
    shellGeo: THREE.BufferGeometry;
    visorGeo: THREE.BufferGeometry;
  } => {
    const SIDES = 16;
    const rings = [
      { y: -0.108, rx: 0.118, rzFront: 0.142, rzBack: 0.152 }, // neck base
      { y: -0.055, rx: 0.140, rzFront: 0.166, rzBack: 0.170 }, // chin guard
      { y: -0.008, rx: 0.148, rzFront: 0.172, rzBack: 0.176 }, // visor bottom
      { y: 0.045, rx: 0.143, rzFront: 0.165, rzBack: 0.172 }, // visor mid
      { y: 0.090, rx: 0.130, rzFront: 0.148, rzBack: 0.158 }, // visor brow
      { y: 0.130, rx: 0.102, rzFront: 0.114, rzBack: 0.125 }, // upper crown
      { y: 0.152, rx: 0.056, rzFront: 0.062, rzBack: 0.070 }, // crown top ring
    ];

    const pointAt = (
      ring: { y: number; rx: number; rzFront: number; rzBack: number },
      k: number,
      outset = 0
    ): [number, number, number] => {
      const wrappedK = ((k % SIDES) + SIDES) % SIDES;
      const theta = (wrappedK / SIDES) * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const rz = (cosT >= 0 ? ring.rzFront : ring.rzBack) + outset;
      const rx = ring.rx + outset;
      return [rx * sinT, ring.y, -rz * cosT];
    };

    const shellPos: number[] = [];
    const shellIdx: number[] = [];
    for (let r = 0; r < rings.length; r++) {
      for (let k = 0; k < SIDES; k++) {
        const p = pointAt(rings[r], k, 0);
        shellPos.push(p[0], p[1], p[2]);
      }
      if (r > 0) {
        const a = (r - 1) * SIDES;
        const b = r * SIDES;
        for (let k = 0; k < SIDES; k++) {
          const kn = (k + 1) % SIDES;
          shellIdx.push(a + k, b + k, b + kn, a + k, b + kn, a + kn);
        }
      }
    }

    const topApexIdx = shellPos.length / 3;
    shellPos.push(0, 0.160, 0.004);
    const botApexIdx = shellPos.length / 3;
    shellPos.push(0, -0.115, 0.004);

    const topRingBase = (rings.length - 1) * SIDES;
    for (let k = 0; k < SIDES; k++) {
      const kn = (k + 1) % SIDES;
      shellIdx.push(topRingBase + k, topApexIdx, topRingBase + kn);
      shellIdx.push(k, kn, botApexIdx);
    }

    const rawShell = new THREE.BufferGeometry();
    rawShell.setAttribute('position', new THREE.Float32BufferAttribute(shellPos, 3));
    rawShell.setIndex(shellIdx);
    const shellGeo = rawShell.toNonIndexed();
    rawShell.dispose();
    shellGeo.computeVertexNormals();

    // Flush curved visor spanning k = -3..+3 over rings 2..4 (wrap-around shield with beveled perimeter)
    const visorKs = [-3, -2, -1, 0, 1, 2, 3];
    const visorRings = [2, 3, 4];
    const visorOutset = 0.0035;
    const visorPos: number[] = [];
    const visorIdx: number[] = [];

    // Outer shield vertices (3 rows x 7 cols = 21) + inner flush perimeter seam vertices
    for (let ri = 0; ri < visorRings.length; ri++) {
      const ring = rings[visorRings[ri]];
      for (let ki = 0; ki < visorKs.length; ki++) {
        const p = pointAt(ring, visorKs[ki], visorOutset);
        visorPos.push(p[0], p[1], p[2]);
      }
    }
    const cols = visorKs.length;
    for (let ri = 1; ri < visorRings.length; ri++) {
      const a = (ri - 1) * cols;
      const b = ri * cols;
      for (let ki = 0; ki < cols - 1; ki++) {
        visorIdx.push(a + ki, b + ki, b + ki + 1, a + ki, b + ki + 1, a + ki + 1);
      }
    }

    // Beveled inner seam vertices so visor sits solidly against shell with zero edge gap
    const baseRingStart = visorPos.length / 3;
    for (let ri = 0; ri < visorRings.length; ri++) {
      const ring = rings[visorRings[ri]];
      for (let ki = 0; ki < visorKs.length; ki++) {
        const p = pointAt(ring, visorKs[ki], 0);
        visorPos.push(p[0], p[1], p[2]);
      }
    }
    // Bottom & top bevels
    for (let ki = 0; ki < cols - 1; ki++) {
      const oBot = ki;
      const iBot = baseRingStart + ki;
      visorIdx.push(iBot, oBot, oBot + 1, iBot, oBot + 1, iBot + 1);
      const topRow = (visorRings.length - 1) * cols;
      const oTop = topRow + ki;
      const iTop = baseRingStart + topRow + ki;
      visorIdx.push(oTop, iTop, iTop + 1, oTop, iTop + 1, oTop + 1);
    }
    // Left & right side bevels
    for (let ri = 0; ri < visorRings.length - 1; ri++) {
      const oL0 = ri * cols;
      const oL1 = (ri + 1) * cols;
      const iL0 = baseRingStart + oL0;
      const iL1 = baseRingStart + oL1;
      visorIdx.push(iL0, iL1, oL1, iL0, oL1, oL0);

      const oR0 = ri * cols + (cols - 1);
      const oR1 = (ri + 1) * cols + (cols - 1);
      const iR0 = baseRingStart + oR0;
      const iR1 = baseRingStart + oR1;
      visorIdx.push(oR0, oR1, iR1, oR0, iR1, iR0);
    }

    const rawVisor = new THREE.BufferGeometry();
    rawVisor.setAttribute('position', new THREE.Float32BufferAttribute(visorPos, 3));
    rawVisor.setIndex(visorIdx);
    const visorGeo = rawVisor.toNonIndexed();
    rawVisor.dispose();
    visorGeo.computeVertexNormals();

    return { shellGeo, visorGeo };
  };
  const { shellGeo: helmetShellGeo, visorGeo } = buildHelmetGeos();

  // 8. Steering Wheel geometries
  const wheelPlateShape = new THREE.Shape();
  wheelPlateShape.moveTo(-0.068, 0.080);
  wheelPlateShape.lineTo(0.068, 0.080);
  wheelPlateShape.lineTo(0.094, 0.058);
  wheelPlateShape.lineTo(0.128, 0.056);
  wheelPlateShape.lineTo(0.138, 0.036);
  wheelPlateShape.lineTo(0.138, -0.048);
  wheelPlateShape.lineTo(0.118, -0.072);
  wheelPlateShape.lineTo(0.098, -0.072);
  wheelPlateShape.lineTo(0.082, -0.044);
  wheelPlateShape.lineTo(0.064, -0.060);
  wheelPlateShape.lineTo(-0.064, -0.060);
  wheelPlateShape.lineTo(-0.082, -0.044);
  wheelPlateShape.lineTo(-0.098, -0.072);
  wheelPlateShape.lineTo(-0.118, -0.072);
  wheelPlateShape.lineTo(-0.138, -0.048);
  wheelPlateShape.lineTo(-0.138, 0.036);
  wheelPlateShape.lineTo(-0.128, 0.056);
  wheelPlateShape.lineTo(-0.094, 0.058);
  wheelPlateShape.closePath();

  const wheelBodyGeo = new THREE.ExtrudeGeometry(wheelPlateShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.0016,
    bevelSize: 0.0016,
    bevelSegments: 1,
  });
  wheelBodyGeo.translate(0, 0, -0.013);

  const wheelDarkChunks: BakedChunk[] = [
    { geo: new THREE.BoxGeometry(0.148, 0.086, 0.008), matrix: makeMatrix(0, 0.018, 0.015) },
    { geo: new THREE.BoxGeometry(0.136, 0.012, 0.018), matrix: makeMatrix(0, 0.068, 0.018) },
  ];
  const wheelGloveChunks: BakedChunk[] = [];
  for (const side of [-1, 1] as const) {
    wheelDarkChunks.push({
      geo: new THREE.BoxGeometry(0.034, 0.098, 0.036),
      matrix: makeMatrix(side * 0.118, -0.006, 0.002, 0, 0, side * 0.08),
    });
    wheelDarkChunks.push({
      geo: new THREE.BoxGeometry(0.022, 0.028, 0.030),
      matrix: makeMatrix(side * 0.095, 0.024, 0.008),
    });
    wheelDarkChunks.push({
      geo: new THREE.BoxGeometry(0.050, 0.026, 0.008),
      matrix: makeMatrix(side * 0.082, 0.010, -0.018),
    });
    wheelGloveChunks.push({
      geo: new THREE.BoxGeometry(0.042, 0.090, 0.044),
      matrix: makeMatrix(side * 0.136, -0.010, 0.006, 0, 0, side * 0.08),
    });
    wheelGloveChunks.push({
      geo: new THREE.BoxGeometry(0.022, 0.018, 0.020),
      matrix: makeMatrix(side * 0.106, 0.024, 0.018),
    });
  }

  const dialColors = [0xef4444, 0x0ea5e9, 0xf59e0b];
  const dialXs = [-0.042, 0, 0.042];
  const dialChunks: BakedChunk[] = [
    {
      geo: new THREE.CylinderGeometry(0.010, 0.010, 0.014, 10),
      matrix: makeMatrix(-0.088, 0.044, 0.016, Math.PI / 2, 0, 0),
      colorHex: 0x2563eb,
    },
    {
      geo: new THREE.CylinderGeometry(0.010, 0.010, 0.014, 10),
      matrix: makeMatrix(0.088, 0.044, 0.016, Math.PI / 2, 0, 0),
      colorHex: 0xf97316,
    },
  ];
  for (let d = 0; d < 3; d++) {
    dialChunks.push({
      geo: new THREE.CylinderGeometry(0.010, 0.011, 0.014, 10),
      matrix: makeMatrix(dialXs[d], -0.042, 0.016, Math.PI / 2, 0, 0),
      colorHex: dialColors[d],
    });
  }

  const wheelScreenGeo = new THREE.PlaneGeometry(0.138, 0.078);
  wheelScreenGeo.translate(0, 0.018, 0.0205);

  // 9. Wheels & Front Aero Eyebrows (4 wheel main vertex-colored templates + 4 flush rim rings + dual-side compound stripes + 2 eyebrows)
  const wheelRadius = 0.35;
  const buildWheelMainGeo = (width: number, side: -1 | 1): THREE.BufferGeometry => {
    const halfW = width * 0.5;
    const shoulderBevel = 0.018;
    const shoulderSteps = 3;
    const flatR = wheelRadius - shoulderBevel;
    const flatHalfW = halfW - shoulderBevel;
    const tireProfile: THREE.Vector2[] = [
      new THREE.Vector2(0, -halfW),
      new THREE.Vector2(flatR, -halfW),
    ];
    for (let i = 1; i <= shoulderSteps; i++) {
      const a = (i / shoulderSteps) * (Math.PI / 2);
      tireProfile.push(
        new THREE.Vector2(
          flatR + Math.sin(a) * shoulderBevel,
          -flatHalfW - Math.cos(a) * shoulderBevel
        )
      );
    }
    for (let i = 0; i <= shoulderSteps; i++) {
      const a = (i / shoulderSteps) * (Math.PI / 2);
      tireProfile.push(
        new THREE.Vector2(
          flatR + Math.cos(a) * shoulderBevel,
          flatHalfW + Math.sin(a) * shoulderBevel
        )
      );
    }
    tireProfile.push(new THREE.Vector2(0, halfW));
    const tireGeo = new THREE.LatheGeometry(tireProfile, 18);
    tireGeo.rotateZ(Math.PI / 2);

    const coverGeo = new THREE.CylinderGeometry(wheelRadius * 0.68, wheelRadius * 0.68, width + 0.002, 18);
    coverGeo.rotateZ(Math.PI / 2);

    const hubBevelGeo = new THREE.TorusGeometry(wheelRadius * 0.21, 0.005, 6, 16);
    hubBevelGeo.rotateY(Math.PI / 2);

    const hubHoleGeo = new THREE.CylinderGeometry(wheelRadius * 0.195, wheelRadius * 0.195, 0.003, 16);
    hubHoleGeo.rotateZ(Math.PI / 2);

    return mergeBakedChunks(
      [
        { geo: tireGeo, matrix: ident, colorHex: 0x24262b },
        { geo: coverGeo, matrix: ident, colorHex: 0x101216 },
        { geo: hubBevelGeo, matrix: makeMatrix(side * (width * 0.5 + 0.001), 0, 0), colorHex: 0x262b36 },
        { geo: hubHoleGeo, matrix: makeMatrix(side * (width * 0.5 + 0.0015), 0, 0), colorHex: 0x030407 },
      ],
      true
    );
  };

  // Thinner, completely flush car-color rim ring on outer wheel face (zero outward protrusion)
  const buildRingGeo = (width: number, side: -1 | 1): THREE.BufferGeometry => {
    const g = new THREE.RingGeometry(wheelRadius * 0.59, wheelRadius * 0.632, 24);
    g.rotateY(side > 0 ? Math.PI / 2 : -Math.PI / 2);
    g.translate(side * (width * 0.5 + 0.0022), 0, 0);
    return g;
  };

  // Circular tire-compound stripe on BOTH outer (+X) and inner (-X) sidewalls
  const buildTireStripeGeo = (width: number): THREE.BufferGeometry => {
    const outerStripe = new THREE.RingGeometry(wheelRadius * 0.77, wheelRadius * 0.855, 24);
    outerStripe.rotateY(Math.PI / 2);
    const innerStripe = new THREE.RingGeometry(wheelRadius * 0.77, wheelRadius * 0.855, 24);
    innerStripe.rotateY(-Math.PI / 2);
    return mergeBakedChunks([
      { geo: outerStripe, matrix: makeMatrix(width * 0.5 + 0.0018, 0, 0) },
      { geo: innerStripe, matrix: makeMatrix(-(width * 0.5 + 0.0018), 0, 0) },
    ]);
  };

  const buildEyebrowGeo = (width: number, side: -1 | 1): THREE.BufferGeometry => {
    return mergeBakedChunks(
      [
        {
          geo: new THREE.BoxGeometry(0.035, 0.24, 0.34),
          matrix: makeMatrix(-side * (width * 0.5 + 0.06), 0.14, 0.04),
          colorHex: 0x1a1d24,
        },
        {
          geo: new THREE.BoxGeometry(0.04, 0.03, 0.28),
          matrix: makeMatrix(-side * (width * 0.5 + 0.06), 0.25, 0.03),
          colorHex: 0xfacc15,
        },
      ],
      true
    );
  };

  const contactPlaneGeo = new THREE.PlaneGeometry(2.5, 5.7);
  contactPlaneGeo.rotateX(-Math.PI / 2);

  // Flush racing-number decal planes: larger & further forward on nose (at front wishbones) + same engine cover sides
  const noseSlopeAngle = Math.atan((0.512 - 0.408) / (1.82 - 1.12));
  const noseDecalGeo = new THREE.PlaneGeometry(0.415, 0.286);
  noseDecalGeo.rotateX(-Math.PI / 2);
  noseDecalGeo.rotateY(Math.PI);
  noseDecalGeo.rotateX(-noseSlopeAngle);
  noseDecalGeo.translate(0, 0.46515, -1.45032);

  const ecSideSlopeAngle = Math.atan((0.24 * 0.58) / 1.55);
  const ecCenterZ = 1.28;
  const ecHalfW = 0.24 * (1 - ((ecCenterZ - 1.12 + 0.775) / 1.55) * 0.58);
  const ecOffsetX = ecHalfW + 0.0022 * Math.cos(ecSideSlopeAngle);
  const ecOffsetZ = ecCenterZ + 0.0022 * Math.sin(ecSideSlopeAngle);

  const ecLeftDecalGeo = new THREE.PlaneGeometry(0.375, 0.246);
  ecLeftDecalGeo.rotateY(-Math.PI / 2 + ecSideSlopeAngle);
  ecLeftDecalGeo.translate(-ecOffsetX, 0.543, ecOffsetZ);

  const ecRightDecalGeo = new THREE.PlaneGeometry(0.375, 0.246);
  ecRightDecalGeo.rotateY(Math.PI / 2 - ecSideSlopeAngle);
  ecRightDecalGeo.translate(ecOffsetX, 0.543, ecOffsetZ);

  const numberDecalsGeo = buildMergedUvDecalGeo([
    noseDecalGeo,
    ecLeftDecalGeo,
    ecRightDecalGeo,
  ]);

  const cloneChunks = (chunks: BakedChunk[]): BakedChunk[] =>
    chunks.map((c) => ({ geo: c.geo.clone(), matrix: c.matrix }));

  const bodyPrimaryGeo = mergeBakedChunks(
    [...cloneChunks(primaryChunks), ...cloneChunks(tcamRearPrimaryChunks)],
    false,
    true
  );
  const bodyPrimaryNoRearGeo = mergeBakedChunks(primaryChunks, false, true);
  const tcamRearPrimaryGeo = mergeBakedChunks(tcamRearPrimaryChunks, false, true);

  const bodySecondaryGeo = mergeBakedChunks(
    [...cloneChunks(secondaryChunks), ...cloneChunks(tcamRearSecondaryChunks)],
    false,
    true
  );
  const bodySecondaryNoRearGeo = mergeBakedChunks(secondaryChunks, false, true);
  const tcamRearSecondaryGeo = mergeBakedChunks(tcamRearSecondaryChunks, false, true);

  const bodyCarbonGeo = mergeBakedChunks([
    ...cloneChunks(carbonChunks),
    ...cloneChunks(tcamRearCarbonChunks),
  ]);
  const bodyCarbonNoRearGeo = mergeBakedChunks(carbonChunks);
  const tcamRearCarbonGeo = mergeBakedChunks(tcamRearCarbonChunks);

  const bodyDarkCarbonGeo = mergeBakedChunks([
    ...cloneChunks(darkCarbonChunks),
    ...cloneChunks(tcamRearDarkCarbonChunks),
  ]);
  const bodyDarkCarbonNoRearGeo = mergeBakedChunks(darkCarbonChunks);
  const tcamRearDarkCarbonGeo = mergeBakedChunks(tcamRearDarkCarbonChunks);

  cachedTemplates = {
    contactPlaneGeo,
    bodyPrimaryGeo,
    bodyPrimaryNoRearGeo,
    tcamRearPrimaryGeo,
    bodySecondaryGeo,
    bodySecondaryNoRearGeo,
    tcamRearSecondaryGeo,
    bodyAccentGeo: mergeBakedChunks(accentChunks, false, true),
    haloPrimaryGeo: mergeBakedChunks(haloPrimaryChunks, false, true),
    haloSecondaryGeo: mergeBakedChunks(haloSecondaryChunks, false, true),
    haloStripeGeo: mergeBakedChunks(haloStripeChunks),
    haloCarbonGeo: mergeBakedChunks(haloCarbonChunks),
    bodyCarbonGeo,
    bodyCarbonNoRearGeo,
    tcamRearCarbonGeo,
    bodyDarkCarbonGeo,
    bodyDarkCarbonNoRearGeo,
    tcamRearDarkCarbonGeo,
    numberDecalsGeo,
    drsFlapGeo,
    tCamBarGeo,
    exhaustGeo,
    rainLightGeo,
    mirrorCarbonGeo: mergeBakedChunks(mirrorCarbonChunks),
    mirrorGlassGeo: buildMergedUvDecalGeo(mirrorGlassGeos),
    helmetShellGeo,
    visorGeo,
    wheelBodyGeo,
    wheelDarkGeo: mergeBakedChunks(wheelDarkChunks),
    wheelGloveGeo: mergeBakedChunks(wheelGloveChunks),
    wheelDialsGeo: mergeBakedChunks(dialChunks, true),
    wheelScreenGeo,
    frontWheelMainL: buildWheelMainGeo(0.34, -1),
    frontWheelMainR: buildWheelMainGeo(0.34, 1),
    rearWheelMainL: buildWheelMainGeo(0.42, -1),
    rearWheelMainR: buildWheelMainGeo(0.42, 1),
    frontRingL: buildRingGeo(0.34, -1),
    frontRingR: buildRingGeo(0.34, 1),
    rearRingL: buildRingGeo(0.42, -1),
    rearRingR: buildRingGeo(0.42, 1),
    frontTireStripeGeo: buildTireStripeGeo(0.34),
    rearTireStripeGeo: buildTireStripeGeo(0.42),
    frontEyebrowL: buildEyebrowGeo(0.34, -1),
    frontEyebrowR: buildEyebrowGeo(0.34, 1),
  };

  return cachedTemplates;
}

// Module-shared static non-livery materials (batched across all 20 cars)
interface SharedStaticMaterials {
  carbonMat: THREE.MeshStandardMaterial;
  darkCarbonMat: THREE.MeshStandardMaterial;
  eyebrowYellowMat: THREE.MeshStandardMaterial;
  mirrorGlassMat: THREE.MeshStandardMaterial;
  gloveMat: THREE.MeshStandardMaterial;
  rainLightMat: THREE.MeshStandardMaterial;
  exhaustMat: THREE.MeshStandardMaterial;
  visorMat: THREE.MeshStandardMaterial;
  wheelPartsMat: THREE.MeshStandardMaterial;
  eyebrowMergedMat: THREE.MeshStandardMaterial;
  dialsMergedMat: THREE.MeshStandardMaterial;
  tireStripeMats: Record<TireCompoundId, THREE.MeshStandardMaterial>;
  idleScreenMat: THREE.MeshBasicMaterial | null;
}

let cachedStaticMats: SharedStaticMaterials | null = null;

function makeTireStripeMat(compoundId: TireCompoundId): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: getTireCompound(compoundId).color,
    roughness: 0.72,
    metalness: 0.04,
    envMapIntensity: 0.14,
  });
}

function getSharedStaticMaterials(): SharedStaticMaterials {
  if (cachedStaticMats) return cachedStaticMats;
  const idleTex = getSharedIdleDashTexture();
  cachedStaticMats = {
    carbonMat: new THREE.MeshStandardMaterial({
      color: 0x1a1d24,
      roughness: 0.78,
      metalness: 0.18,
      envMapIntensity: 0.14,
      flatShading: true,
    }),
    darkCarbonMat: new THREE.MeshStandardMaterial({
      color: 0x101216,
      roughness: 0.85,
      metalness: 0.12,
      envMapIntensity: 0.1,
    }),
    eyebrowYellowMat: new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.35,
      metalness: 0.2,
    }),
    mirrorGlassMat: new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.18,
      metalness: 0.85,
      envMapIntensity: 0.35,
    }),
    gloveMat: new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.85,
      metalness: 0.02,
      envMapIntensity: 0.06,
      flatShading: true,
    }),
    rainLightMat: new THREE.MeshStandardMaterial({
      color: 0x450a0a,
      emissive: 0xef1818,
      emissiveIntensity: 0,
      roughness: 0.28,
      metalness: 0.12,
    }),
    exhaustMat: new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.85,
      roughness: 0.28,
      envMapIntensity: 0.45,
    }),
    visorMat: new THREE.MeshStandardMaterial({
      color: 0x0b1220,
      metalness: 0.88,
      roughness: 0.16,
      envMapIntensity: 0.4,
      flatShading: true,
    }),
    wheelPartsMat: new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.06,
      envMapIntensity: 0.1,
    }),
    eyebrowMergedMat: new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.65,
      metalness: 0.16,
      flatShading: true,
    }),
    dialsMergedMat: new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.5,
    }),
    tireStripeMats: {
      soft: makeTireStripeMat('soft'),
      medium: makeTireStripeMat('medium'),
      hard: makeTireStripeMat('hard'),
      intermediate: makeTireStripeMat('intermediate'),
      wet: makeTireStripeMat('wet'),
    },
    idleScreenMat: idleTex
      ? new THREE.MeshBasicMaterial({
          color: 0xffffff,
          map: idleTex,
          toneMapped: false,
        })
      : new THREE.MeshBasicMaterial({
          color: 0x05070b,
          toneMapped: false,
        }),
  };
  return cachedStaticMats;
}

export function setF1RainLightLit(lit: boolean): void {
  if (!cachedStaticMats) return;
  const mat = cachedStaticMats.rainLightMat;
  if (lit) {
    mat.color.setHex(0xef4444);
    mat.emissiveIntensity = 2.4;
  } else {
    mat.color.setHex(0x450a0a);
    mat.emissiveIntensity = 0;
  }
}

/**
 * Builds a stylized low-poly Formula 1 car oriented facing -Z (forward),
 * +Y up, +X right, resting flush at y = 0.
 * Total length ~5.4m, width ~2.0m.
 */
export function createF1CarRig(
  team: TeamConfig,
  driver: DriverConfig,
  shadowTex: THREE.Texture | null,
  enableShadows: boolean,
  enableLiveDash = false,
  initialCompound: TireCompoundId = 'medium',
  initialHaloVisible = true,
  initialMirrorsVisible = true,
  castMinorShadows = true,
  castWheelShadows = true
): CarRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const tpl = getCarGeometryTemplates();
  const shared = getSharedStaticMaterials();

  const _hslTmp = { h: 0, s: 0, l: 0 };
  const saturateColor = (hex: string, satBoost = 0.18, lightShift = -0.02) => {
    const c = new THREE.Color(hex);
    c.getHSL(_hslTmp);
    const appliedSatBoost = _hslTmp.s < 0.12 ? 0 : satBoost;
    c.offsetHSL(0, appliedSatBoost, lightShift);
    return c;
  };

  // Per-car livery materials (clean matte finish without glossy reflections + richer saturated liveries)
  let lastTeamConfig = team;
  let lastDriverConfig = driver;
  const initialLivery = getLiveryTexture(
    team.liveryLayers,
    carTextureAnisotropy,
    getDefaultLiveryLayers(team.id)
  );
  const liveryUniforms = {
    uLiveryMap: { value: initialLivery.texture },
    uHasLivery: { value: initialLivery.hasLivery ? 1.0 : 0.0 },
  };
  const applyLiveryDecalShader = (mat: THREE.MeshStandardMaterial) => {
    mat.customProgramCacheKey = () => 'f1-livery-decal-v2';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uLiveryMap = liveryUniforms.uLiveryMap;
      shader.uniforms.uHasLivery = liveryUniforms.uHasLivery;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
attribute float aLiveryMask;
varying vec3 vLiveryPos;
varying vec3 vLiveryNrm;
varying float vLiveryMask;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
vLiveryPos = position;
vLiveryNrm = normalize(normal);
vLiveryMask = aLiveryMask;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
uniform sampler2D uLiveryMap;
uniform float uHasLivery;
varying vec3 vLiveryPos;
varying vec3 vLiveryNrm;
varying float vLiveryMask;

vec4 sampleLiveryZone(sampler2D atlas, float u, float v, float x0, float x1, float y0, float y1) {
  if (u < 0.0 || u > 1.0 || v < 0.0 || v > 1.0) return vec4(0.0);
  vec2 luv = vec2(mix(x0, x1, u) / 1024.0, 1.0 - mix(y0, y1, v) / 1024.0);
  return texture2D(atlas, luv);
}`
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
if (uHasLivery > 0.5 && vLiveryMask > 0.5) {
  vec3 lp = vLiveryPos;
  vec3 ln = normalize(vLiveryNrm);
  // Secondary geometric firewall: never project inside the cockpit tub volume or onto inward-facing tub walls
  bool insideCockpitTub = (
    lp.z > -0.58 && lp.z < 0.56 &&
    abs(lp.x) < 0.245 &&
    lp.y < 0.562 &&
    (ln.x * lp.x < -0.02 || (abs(ln.z) > 0.5 && lp.z > -0.54 && lp.z < 0.42))
  );
  if (!insideCockpitTub) {
    // Full exterior bodywork bounds (nose tip -2.42 .. rear endplate +2.49, wing width ±0.96, height 0.14..0.94)
    vec4 zX = vec4(0.0);
    float wX = 0.0;
    if (ln.x > 0.36 && lp.x >= -0.02) {
      wX = ln.x;
      float u = (2.52 - lp.z) / 5.00;
      float v = (0.98 - lp.y) / 0.90;
      zX = sampleLiveryZone(uLiveryMap, u, v, 1.5, 1022.5, 1.5, 218.5);
    } else if (ln.x < -0.36 && lp.x <= 0.02) {
      wX = -ln.x;
      float u = (lp.z + 2.48) / 5.00;
      float v = (0.98 - lp.y) / 0.90;
      zX = sampleLiveryZone(uLiveryMap, u, v, 1.5, 1022.5, 237.5, 454.5);
    }

    vec4 zY = vec4(0.0);
    float wY = 0.0;
    if (ln.y > 0.36) {
      wY = ln.y;
      float u = (lp.z + 2.48) / 5.00;
      float v = (0.98 - lp.x) / 1.96;
      zY = sampleLiveryZone(uLiveryMap, u, v, 1.5, 1022.5, 473.5, 778.5);
    }

    vec4 zZ = vec4(0.0);
    float wZ = 0.0;
    if (ln.z < -0.40) {
      wZ = -ln.z;
      float u = (0.98 - lp.x) / 1.96;
      float v = (0.98 - lp.y) / 0.90;
      zZ = sampleLiveryZone(uLiveryMap, u, v, 1.5, 498.5, 797.5, 1022.5);
    } else if (ln.z > 0.40) {
      wZ = ln.z;
      float u = (lp.x + 0.98) / 1.96;
      float v = (0.98 - lp.y) / 0.90;
      zZ = sampleLiveryZone(uLiveryMap, u, v, 525.5, 1022.5, 797.5, 1022.5);
    }

    // Sort ascending by facing normal weight so the most directly facing zone wins on top
    // while decals wrap cleanly over sloped nose bevels and sidepod shoulders without hard seam cutoffs
    vec4 c1 = zX; float k1 = wX;
    vec4 c2 = zY; float k2 = wY;
    vec4 c3 = zZ; float k3 = wZ;
    if (k1 > k2) { vec4 tc = c1; c1 = c2; c2 = tc; float tk = k1; k1 = k2; k2 = tk; }
    if (k2 > k3) { vec4 tc = c2; c2 = c3; c3 = tc; float tk = k2; k2 = k3; k3 = tk; }
    if (k1 > k2) { vec4 tc = c1; c1 = c2; c2 = tc; float tk = k1; k1 = k2; k2 = tk; }

    if (k1 > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, c1.rgb, c1.a);
    if (k2 > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, c2.rgb, c2.a);
    if (k3 > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, c3.rgb, c3.a);
  }
}`
        );
    };
  };

  const primaryBaseColor = saturateColor(team.primaryColor, 0.18, -0.02);
  const secondaryBaseColor = saturateColor(team.secondaryColor, 0.16, 0);
  const primaryMat = new THREE.MeshStandardMaterial({
    color: primaryBaseColor,
    roughness: 0.85,
    metalness: 0.02,
    envMapIntensity: 0.12,
    flatShading: true,
  });
  applyLiveryDecalShader(primaryMat);

  // Exterior Halo fairing supports livery decals ONLY when Halo is visible (inner faces masked off)
  const haloPrimaryMat = new THREE.MeshStandardMaterial({
    color: primaryBaseColor.clone(),
    roughness: 0.85,
    metalness: 0.02,
    envMapIntensity: 0.12,
    flatShading: true,
  });
  applyLiveryDecalShader(haloPrimaryMat);

  const secondaryMat = new THREE.MeshStandardMaterial({
    color: secondaryBaseColor,
    roughness: 0.85,
    metalness: 0.02,
    envMapIntensity: 0.12,
    flatShading: true,
  });
  applyLiveryDecalShader(secondaryMat);

  const haloSecondaryMat = new THREE.MeshStandardMaterial({
    color: secondaryBaseColor.clone(),
    roughness: 0.85,
    metalness: 0.02,
    envMapIntensity: 0.12,
    flatShading: true,
  });
  applyLiveryDecalShader(haloSecondaryMat);

  const accentMat = new THREE.MeshStandardMaterial({
    color: saturateColor(team.accentColor, 0.2, 0),
    roughness: 0.82,
    metalness: 0.04,
    envMapIntensity: 0.14,
    flatShading: true,
  });
  applyLiveryDecalShader(accentMat);

  const haloStripeMat = new THREE.MeshStandardMaterial({
    color: saturateColor(team.haloStripeColor, 0.18, 0),
    roughness: 0.82,
    metalness: 0.04,
    envMapIntensity: 0.14,
    flatShading: true,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: saturateColor(team.rimColor, 0.2, 0),
    roughness: 0.78,
    metalness: 0.08,
    envMapIntensity: 0.18,
  });

  const helmetMat = new THREE.MeshStandardMaterial({
    color: saturateColor(driver.helmetColor, 0.16, 0),
    roughness: 0.72,
    metalness: 0.06,
    envMapIntensity: 0.2,
    flatShading: true,
  });

  let currentDriverNumber = Math.max(1, Math.min(99, Math.round(driver.number || 1)));
  const numberMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: getSharedNumberTexture(currentDriverNumber),
    roughness: 0.78,
    metalness: 0.02,
    envMapIntensity: 0.12,
    transparent: true,
    alphaTest: 0.15,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  // Dedicated dark OLED steering wheel screen material (live canvas for player, shared idle for AI)
  let liveDashCanvas: HTMLCanvasElement | null = null;
  let liveDashCtx: CanvasRenderingContext2D | null = null;
  let liveDashTex: THREE.CanvasTexture | null = null;
  let ownScreenMat: THREE.MeshBasicMaterial | null = null;
  let wheelScreenMesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material> | null = null;

  const ensureLiveDashboard = (): boolean => {
    if (liveDashCtx && liveDashTex && ownScreenMat) return true;
    if (typeof document === 'undefined') return false;
    const scale = getDashScale();
    liveDashCanvas = document.createElement('canvas');
    liveDashCanvas.width = Math.round(DASH_W * scale);
    liveDashCanvas.height = Math.round(DASH_H * scale);
    liveDashCtx = liveDashCanvas.getContext('2d');
    if (!liveDashCtx) return false;
    drawWheelDashboard(liveDashCtx, 1, 0, 1, false);
    liveDashTex = new THREE.CanvasTexture(liveDashCanvas);
    liveDashTex.colorSpace = THREE.SRGBColorSpace;
    liveDashTex.minFilter = THREE.LinearMipmapLinearFilter;
    liveDashTex.magFilter = THREE.LinearFilter;
    liveDashTex.generateMipmaps = true;
    liveDashTex.anisotropy = carTextureAnisotropy;
    ownScreenMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: liveDashTex,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    if (wheelScreenMesh) {
      wheelScreenMesh.material = ownScreenMat;
      wheelScreenMesh.renderOrder = 6;
    }
    return true;
  };

  if (enableLiveDash) {
    ensureLiveDashboard();
  }

  const screenMat = ownScreenMat ?? shared.idleScreenMat!;

  // Contact shadow grounding plane
  let contactMat: THREE.MeshBasicMaterial | null = null;
  if (shadowTex) {
    contactMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    });
    const contactPlane = new THREE.Mesh(tpl.contactPlaneGeo, contactMat);
    contactPlane.position.y = 0.015;
    root.add(contactPlane);
  }

  const castDetailShadow = enableShadows && castMinorShadows;
  const recvDetailShadow = enableShadows && castMinorShadows;
  const castWheels = enableShadows && castWheelShadows;

  const shadowCasterMeshes: THREE.Mesh[] = [];
  let lastCastShadow = enableShadows;

  // Merged Chassis & Aero Silhouette Meshes
  // Player car (enableLiveDash) splits the roll-hoop airbox / engine cover / T-Cam stalk & bar
  // into tcamRearGroup so forward T-CAM can cull them without affecting AI cars or rear/chase views.
  const bodyPrimary = new THREE.Mesh(
    enableLiveDash ? tpl.bodyPrimaryNoRearGeo : tpl.bodyPrimaryGeo,
    primaryMat
  );
  bodyPrimary.castShadow = enableShadows;
  bodyPrimary.receiveShadow = enableShadows;
  if (enableShadows) shadowCasterMeshes.push(bodyPrimary);
  bodyGroup.add(bodyPrimary);

  const bodySecondary = new THREE.Mesh(
    enableLiveDash ? tpl.bodySecondaryNoRearGeo : tpl.bodySecondaryGeo,
    secondaryMat
  );
  bodySecondary.castShadow = enableShadows;
  bodySecondary.receiveShadow = enableShadows;
  if (enableShadows) shadowCasterMeshes.push(bodySecondary);
  bodyGroup.add(bodySecondary);

  const bodyAccent = new THREE.Mesh(tpl.bodyAccentGeo, accentMat);
  bodyAccent.receiveShadow = recvDetailShadow;
  bodyGroup.add(bodyAccent);

  // Toggleable Cockpit Halo Assembly (modern Halo when visible, classic open-cockpit F1 when hidden)
  const haloGroup = new THREE.Group();
  haloGroup.visible = initialHaloVisible;
  bodyGroup.add(haloGroup);

  const haloPrimaryMesh = new THREE.Mesh(tpl.haloPrimaryGeo, haloPrimaryMat);
  haloPrimaryMesh.castShadow = castDetailShadow;
  haloPrimaryMesh.receiveShadow = recvDetailShadow;
  if (castDetailShadow) shadowCasterMeshes.push(haloPrimaryMesh);
  haloGroup.add(haloPrimaryMesh);

  const haloSecondaryMesh = new THREE.Mesh(tpl.haloSecondaryGeo, haloSecondaryMat);
  haloSecondaryMesh.castShadow = castDetailShadow;
  haloSecondaryMesh.receiveShadow = recvDetailShadow;
  if (castDetailShadow) shadowCasterMeshes.push(haloSecondaryMesh);
  haloGroup.add(haloSecondaryMesh);

  const haloStripeMesh = new THREE.Mesh(tpl.haloStripeGeo, haloStripeMat);
  haloStripeMesh.receiveShadow = recvDetailShadow;
  haloGroup.add(haloStripeMesh);

  const haloCarbonMesh = new THREE.Mesh(tpl.haloCarbonGeo, shared.carbonMat);
  haloCarbonMesh.castShadow = castDetailShadow;
  haloCarbonMesh.receiveShadow = recvDetailShadow;
  if (castDetailShadow) shadowCasterMeshes.push(haloCarbonMesh);
  haloGroup.add(haloCarbonMesh);

  const bodyCarbon = new THREE.Mesh(
    enableLiveDash ? tpl.bodyCarbonNoRearGeo : tpl.bodyCarbonGeo,
    shared.carbonMat
  );
  bodyCarbon.castShadow = castDetailShadow;
  bodyCarbon.receiveShadow = enableShadows;
  if (castDetailShadow) shadowCasterMeshes.push(bodyCarbon);
  bodyGroup.add(bodyCarbon);

  const bodyDarkCarbon = new THREE.Mesh(
    enableLiveDash ? tpl.bodyDarkCarbonNoRearGeo : tpl.bodyDarkCarbonGeo,
    shared.darkCarbonMat
  );
  bodyDarkCarbon.castShadow = castDetailShadow;
  bodyDarkCarbon.receiveShadow = recvDetailShadow;
  if (castDetailShadow) shadowCasterMeshes.push(bodyDarkCarbon);
  bodyGroup.add(bodyDarkCarbon);

  const numberDecalsMesh = new THREE.Mesh(tpl.numberDecalsGeo, numberMat);
  numberDecalsMesh.receiveShadow = recvDetailShadow;
  bodyGroup.add(numberDecalsMesh);

  const tCamBar = new THREE.Mesh(tpl.tCamBarGeo, shared.eyebrowYellowMat);
  let tcamRearGroup: THREE.Group | null = null;
  const paintableMeshes: THREE.Mesh[] = [
    bodyPrimary,
    bodySecondary,
    bodyAccent,
    haloPrimaryMesh,
    haloSecondaryMesh,
  ];
  if (enableLiveDash) {
    tcamRearGroup = new THREE.Group();
    const tcamRearPrimary = new THREE.Mesh(tpl.tcamRearPrimaryGeo, primaryMat);
    tcamRearPrimary.castShadow = enableShadows;
    tcamRearPrimary.receiveShadow = enableShadows;
    if (enableShadows) shadowCasterMeshes.push(tcamRearPrimary);
    tcamRearGroup.add(tcamRearPrimary);

    const tcamRearSecondary = new THREE.Mesh(tpl.tcamRearSecondaryGeo, secondaryMat);
    tcamRearSecondary.castShadow = enableShadows;
    tcamRearSecondary.receiveShadow = enableShadows;
    if (enableShadows) shadowCasterMeshes.push(tcamRearSecondary);
    tcamRearGroup.add(tcamRearSecondary);

    const tcamRearCarbon = new THREE.Mesh(tpl.tcamRearCarbonGeo, shared.carbonMat);
    tcamRearCarbon.castShadow = castDetailShadow;
    tcamRearCarbon.receiveShadow = enableShadows;
    if (castDetailShadow) shadowCasterMeshes.push(tcamRearCarbon);
    tcamRearGroup.add(tcamRearCarbon);

    const tcamRearDarkCarbon = new THREE.Mesh(tpl.tcamRearDarkCarbonGeo, shared.darkCarbonMat);
    tcamRearDarkCarbon.castShadow = castDetailShadow;
    tcamRearDarkCarbon.receiveShadow = recvDetailShadow;
    if (castDetailShadow) shadowCasterMeshes.push(tcamRearDarkCarbon);
    tcamRearGroup.add(tcamRearDarkCarbon);

    tcamRearGroup.add(tCamBar);
    bodyGroup.add(tcamRearGroup);
    paintableMeshes.push(tcamRearPrimary, tcamRearSecondary);
  } else {
    bodyGroup.add(tCamBar);
  }

  const exhaustPipe = new THREE.Mesh(tpl.exhaustGeo, shared.exhaustMat);
  bodyGroup.add(exhaustPipe);

  const rainLight = new THREE.Mesh(tpl.rainLightGeo, shared.rainLightMat);
  bodyGroup.add(rainLight);

  const mirrorsGroup = new THREE.Group();
  mirrorsGroup.visible = initialMirrorsVisible;
  bodyGroup.add(mirrorsGroup);

  const mirrorPods = new THREE.Mesh(tpl.mirrorCarbonGeo, shared.carbonMat);
  mirrorPods.castShadow = castDetailShadow;
  mirrorPods.receiveShadow = recvDetailShadow;
  if (castDetailShadow) shadowCasterMeshes.push(mirrorPods);
  mirrorsGroup.add(mirrorPods);

  let ownMirrorMat: THREE.MeshBasicMaterial | null = null;
  const mirrorGlass = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(
    tpl.mirrorGlassGeo,
    shared.mirrorGlassMat
  );
  mirrorsGroup.add(mirrorGlass);

  // Movable DRS Flap on Rear Wing
  const rearWingGroup = new THREE.Group();
  rearWingGroup.position.set(0, 0.72, 2.24);
  bodyGroup.add(rearWingGroup);

  const drsFlap = new THREE.Mesh(tpl.drsFlapGeo, secondaryMat);
  drsFlap.position.set(0, 0.14, 0.12);
  drsFlap.rotation.x = -0.48;
  drsFlap.castShadow = castDetailShadow;
  drsFlap.receiveShadow = recvDetailShadow;
  if (castDetailShadow) shadowCasterMeshes.push(drsFlap);
  rearWingGroup.add(drsFlap);

  // Driver Helmet (hidden in Cockpit / T-CAM; raised to align naturally with mirrors and Halo)
  const helmetGroup = new THREE.Group();
  helmetGroup.position.set(0, 0.605, 0.065);
  const helmetShell = new THREE.Mesh(tpl.helmetShellGeo, helmetMat);
  helmetShell.castShadow = castDetailShadow;
  helmetShell.receiveShadow = recvDetailShadow;
  if (castDetailShadow) shadowCasterMeshes.push(helmetShell);
  helmetGroup.add(helmetShell);

  const visor = new THREE.Mesh(tpl.visorGeo, shared.visorMat);
  helmetGroup.add(visor);
  bodyGroup.add(helmetGroup);

  // Detailed Low-Poly F1 Butterfly Steering Wheel + Dark OLED Telemetry Screen + Gloved Hands
  const steeringWheelGroup = new THREE.Group();
  steeringWheelGroup.position.set(0, 0.49, -0.43);
  steeringWheelGroup.rotation.x = -0.28;
  bodyGroup.add(steeringWheelGroup);

  const wheelBody = new THREE.Mesh(tpl.wheelBodyGeo, shared.carbonMat);
  wheelBody.receiveShadow = recvDetailShadow;
  steeringWheelGroup.add(wheelBody);

  const wheelDark = new THREE.Mesh(tpl.wheelDarkGeo, shared.darkCarbonMat);
  wheelDark.receiveShadow = recvDetailShadow;
  steeringWheelGroup.add(wheelDark);

  const wheelGloves = new THREE.Mesh(tpl.wheelGloveGeo, shared.gloveMat);
  wheelGloves.receiveShadow = recvDetailShadow;
  steeringWheelGroup.add(wheelGloves);

  const wheelDials = new THREE.Mesh(tpl.wheelDialsGeo, shared.dialsMergedMat);
  steeringWheelGroup.add(wheelDials);

  const wheelScreen = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(
    tpl.wheelScreenGeo,
    screenMat
  );
  wheelScreen.renderOrder = 6;
  wheelScreenMesh = wheelScreen;
  steeringWheelGroup.add(wheelScreen);

  // Four Wide Slick Wheels with Flush Colored Rim Rings, Dual-Side Compound Stripes & Front Aero Eyebrows
  const wheelRadius = 0.35;
  const wheels: THREE.Group[] = [];
  const tireStripeMeshes: THREE.Mesh[] = [];
  const initialStripeMat = shared.tireStripeMats[initialCompound] || shared.tireStripeMats.medium;

  const createWheelGroup = (
    mainGeo: THREE.BufferGeometry,
    ringGeo: THREE.BufferGeometry,
    stripeGeo: THREE.BufferGeometry
  ) => {
    const wheelGroup = new THREE.Group();
    const mainMesh = new THREE.Mesh(mainGeo, shared.wheelPartsMat);
    mainMesh.castShadow = castWheels;
    mainMesh.receiveShadow = recvDetailShadow;
    if (castWheels) shadowCasterMeshes.push(mainMesh);
    wheelGroup.add(mainMesh);

    const ringMesh = new THREE.Mesh(ringGeo, rimMat);
    wheelGroup.add(ringMesh);

    const stripeMesh = new THREE.Mesh(stripeGeo, initialStripeMat);
    wheelGroup.add(stripeMesh);
    tireStripeMeshes.push(stripeMesh);

    return wheelGroup;
  };

  // Front Steering Pivots
  const frontLeftSteer = new THREE.Group();
  frontLeftSteer.position.set(-0.84, wheelRadius, -1.46);
  frontLeftSteer.add(new THREE.Mesh(tpl.frontEyebrowL, shared.eyebrowMergedMat));
  const flWheel = createWheelGroup(tpl.frontWheelMainL, tpl.frontRingL, tpl.frontTireStripeGeo);
  frontLeftSteer.add(flWheel);
  root.add(frontLeftSteer);
  wheels.push(flWheel);

  const frontRightSteer = new THREE.Group();
  frontRightSteer.position.set(0.84, wheelRadius, -1.46);
  frontRightSteer.add(new THREE.Mesh(tpl.frontEyebrowR, shared.eyebrowMergedMat));
  const frWheel = createWheelGroup(tpl.frontWheelMainR, tpl.frontRingR, tpl.frontTireStripeGeo);
  frontRightSteer.add(frWheel);
  root.add(frontRightSteer);
  wheels.push(frWheel);

  // Rear Wheels
  const rlPivot = new THREE.Group();
  rlPivot.position.set(-0.84, wheelRadius, 1.68);
  const rlWheel = createWheelGroup(tpl.rearWheelMainL, tpl.rearRingL, tpl.rearTireStripeGeo);
  rlPivot.add(rlWheel);
  root.add(rlPivot);
  wheels.push(rlWheel);

  const rrPivot = new THREE.Group();
  rrPivot.position.set(0.84, wheelRadius, 1.68);
  const rrWheel = createWheelGroup(tpl.rearWheelMainR, tpl.rearRingR, tpl.rearTireStripeGeo);
  rrPivot.add(rrWheel);
  root.add(rrPivot);
  wheels.push(rrWheel);

  let drsOpenAmount = 0;
  let lastDashGear = -1;
  let lastDashSpeed = -1;
  let lastDashRpmBucket = -1;
  let lastDashShiftFlash = -1;
  let lastDashUpdateMs = -1000;

  // Freeze local matrices on static internal car parts (parent world matrices still propagate normally)
  const dynamicCarNodes = new Set<THREE.Object3D>([
    root,
    bodyGroup,
    frontLeftSteer,
    frontRightSteer,
    steeringWheelGroup,
    drsFlap,
    helmetGroup,
    ...wheels,
  ]);
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    if (!dynamicCarNodes.has(obj)) {
      obj.matrixAutoUpdate = false;
    }
  });

  return {
    root,
    bodyGroup,
    frontLeftSteer,
    frontRightSteer,
    wheels,
    steeringWheelGroup,
    drsFlap,
    helmetGroup,
    haloGroup,
    mirrorsGroup,
    paintableMeshes,
    updateLivery(nextTeam: TeamConfig, nextDriver: DriverConfig) {
      lastTeamConfig = nextTeam;
      lastDriverConfig = nextDriver;
      const nextPrimary = saturateColor(nextTeam.primaryColor, 0.18, -0.02);
      const nextSecondary = saturateColor(nextTeam.secondaryColor, 0.16, 0);
      primaryMat.color.copy(nextPrimary);
      haloPrimaryMat.color.copy(nextPrimary);
      secondaryMat.color.copy(nextSecondary);
      haloSecondaryMat.color.copy(nextSecondary);
      accentMat.color.copy(saturateColor(nextTeam.accentColor, 0.2, 0));
      rimMat.color.copy(saturateColor(nextTeam.rimColor, 0.2, 0));
      haloStripeMat.color.copy(saturateColor(nextTeam.haloStripeColor, 0.18, 0));
      helmetMat.color.copy(saturateColor(nextDriver.helmetColor, 0.16, 0));
      const nextLivery = getLiveryTexture(
        nextTeam.liveryLayers,
        carTextureAnisotropy,
        getDefaultLiveryLayers(nextTeam.id)
      );
      if (liveryUniforms.uLiveryMap.value !== nextLivery.texture || !isTextureCanvasReady(liveryUniforms.uLiveryMap.value)) {
        liveryUniforms.uLiveryMap.value = nextLivery.texture;
        nextLivery.texture.needsUpdate = true;
      }
      liveryUniforms.uHasLivery.value = nextLivery.hasLivery ? 1.0 : 0.0;
      const nextNum = Math.max(1, Math.min(99, Math.round(nextDriver.number || 1)));
      const nextNumTex = getSharedNumberTexture(nextNum);
      if (
        nextNum !== currentDriverNumber ||
        !numberMat.map ||
        numberMat.map !== nextNumTex ||
        !isTextureCanvasReady(numberMat.map)
      ) {
        currentDriverNumber = nextNum;
        if (nextNumTex) {
          const prevHadMap = Boolean(numberMat.map);
          numberMat.map = nextNumTex;
          if (!isTextureCanvasReady(nextNumTex)) {
            nextNumTex.needsUpdate = true;
          }
          if (!prevHadMap) {
            numberMat.needsUpdate = true;
          }
        }
      }
    },
    hasReadyTextures(): boolean {
      const numReady = isTextureCanvasReady(numberMat.map);
      const liveryReady =
        liveryUniforms.uHasLivery.value < 0.5 ||
        isTextureCanvasReady(liveryUniforms.uLiveryMap.value);
      return numReady && liveryReady;
    },
    refreshTextures(nextTeam?: TeamConfig, nextDriver?: DriverConfig): boolean {
      const activeTeam = nextTeam ?? lastTeamConfig;
      const activeDriver = nextDriver ?? lastDriverConfig;
      lastTeamConfig = activeTeam;
      lastDriverConfig = activeDriver;
      const refreshedLivery = getLiveryTexture(
        activeTeam.liveryLayers,
        carTextureAnisotropy,
        getDefaultLiveryLayers(activeTeam.id)
      );
      liveryUniforms.uLiveryMap.value = refreshedLivery.texture;
      refreshedLivery.texture.needsUpdate = true;
      liveryUniforms.uHasLivery.value = refreshedLivery.hasLivery ? 1.0 : 0.0;
      const nextNum = Math.max(1, Math.min(99, Math.round(activeDriver.number || 1)));
      currentDriverNumber = nextNum;
      const refreshedNumTex = getSharedNumberTexture(nextNum);
      if (refreshedNumTex) {
        numberMat.map = refreshedNumTex;
        refreshedNumTex.needsUpdate = true;
        numberMat.needsUpdate = true;
      }
      if (sharedIdleDashTex) {
        sharedIdleDashTex.needsUpdate = true;
      }
      if (liveDashTex) {
        liveDashTex.needsUpdate = true;
      }
      return (
        isTextureCanvasReady(numberMat.map) &&
        (liveryUniforms.uHasLivery.value < 0.5 ||
          isTextureCanvasReady(liveryUniforms.uLiveryMap.value))
      );
    },
    setTireCompound(compoundId: TireCompoundId) {
      const mat = shared.tireStripeMats[compoundId] || shared.tireStripeMats.medium;
      for (let i = 0; i < tireStripeMeshes.length; i++) {
        if (tireStripeMeshes[i].material !== mat) {
          tireStripeMeshes[i].material = mat;
        }
      }
    },
    setSteerAngle(angleRad: number) {
      const wheelVisualAngle = THREE.MathUtils.clamp(angleRad * 0.42, -0.19, 0.19);
      frontLeftSteer.rotation.y = wheelVisualAngle;
      frontRightSteer.rotation.y = wheelVisualAngle;
      steeringWheelGroup.rotation.z = angleRad * 1.45;
    },
    setSuspensionAttitude(pitchRad: number, rollRad: number) {
      bodyGroup.rotation.x = pitchRad;
      bodyGroup.rotation.z = rollRad;
      bodyGroup.position.y = -(Math.abs(pitchRad) + Math.abs(rollRad)) * 0.14;
    },
    spinWheels(distanceMeters: number) {
      const deltaAngle = -distanceMeters / wheelRadius;
      for (let i = 0; i < wheels.length; i++) {
        wheels[i].rotation.x += deltaAngle;
      }
    },
    setDrsOpen(open: boolean, dt: number) {
      const target = open ? 1 : 0;
      if (Math.abs(target - drsOpenAmount) < 0.0005) {
        if (drsOpenAmount !== target) {
          drsOpenAmount = target;
          drsFlap.rotation.x = -0.48 + drsOpenAmount * 0.44;
          drsFlap.position.y = 0.14 + drsOpenAmount * 0.04;
        }
        return;
      }
      drsOpenAmount = THREE.MathUtils.damp(drsOpenAmount, target, 12, dt);
      drsFlap.rotation.x = -0.48 + drsOpenAmount * 0.44;
      drsFlap.position.y = 0.14 + drsOpenAmount * 0.04;
    },
    setCockpitView(isCockpit: boolean) {
      helmetGroup.visible = !isCockpit;
      if (!isCockpit) {
        helmetGroup.position.set(0, 0.605, 0.065);
        helmetGroup.scale.set(1, 1, 1);
        helmetGroup.rotation.set(0, 0, 0);
      }
    },
    setTcamHelmetView(
      visible: boolean,
      posY = 0.605,
      posZ = 0.065,
      scale = 1,
      yawRad = 0,
      pitchRad = 0
    ) {
      helmetGroup.visible = visible;
      if (visible) {
        helmetGroup.position.set(0, posY, posZ);
        helmetGroup.scale.set(scale, scale, scale);
        helmetGroup.rotation.set(pitchRad, yawRad, 0);
      }
    },
    setTcamRearCulled(culled: boolean) {
      if (tcamRearGroup) {
        tcamRearGroup.visible = !culled;
      }
    },
    setHaloVisible(visible: boolean) {
      haloGroup.visible = visible;
    },
    setMirrorsVisible(visible: boolean) {
      mirrorsGroup.visible = visible;
    },
    setMirrorTexture(tex: THREE.Texture | null) {
      if (!tex) {
        if (mirrorGlass.material !== shared.mirrorGlassMat) {
          mirrorGlass.material = shared.mirrorGlassMat;
        }
        return;
      }
      if (!ownMirrorMat) {
        ownMirrorMat = new THREE.MeshBasicMaterial({
          map: tex,
          color: 0xf1f5f9,
        });
      } else if (ownMirrorMat.map !== tex) {
        ownMirrorMat.map = tex;
        ownMirrorMat.needsUpdate = true;
      }
      if (mirrorGlass.material !== ownMirrorMat) {
        mirrorGlass.material = ownMirrorMat;
      }
    },
    setDashboardActive(active: boolean) {
      if (active) {
        if (ensureLiveDashboard() && ownScreenMat && wheelScreen.material !== ownScreenMat) {
          wheelScreen.material = ownScreenMat;
        }
        wheelScreen.renderOrder = 6;
      } else if (shared.idleScreenMat && wheelScreen.material !== shared.idleScreenMat) {
        wheelScreen.material = shared.idleScreenMat;
        wheelScreen.renderOrder = 0;
      }
    },
    setDashboardTelemetry(gear: number, speedKph: number, rpm: number) {
      if (!ensureLiveDashboard() || !liveDashCtx || !liveDashTex) return;
      if (ownScreenMat && wheelScreen.material !== ownScreenMat) {
        wheelScreen.material = ownScreenMat;
      }
      const clampedKph = Math.max(0, Math.round(speedKph));
      const rpmNorm = THREE.MathUtils.clamp((rpm - 3800) / 8900, 0, 1);
      const rpmBucket = Math.round(rpmNorm * DASH_LED_COUNT);
      const nowMs = performance.now();
      const isShiftZone = rpmBucket > DASH_RED_END;
      const shiftFlash = isShiftZone ? Math.floor(nowMs / 110) % 2 : 0;
      if (
        gear === lastDashGear &&
        clampedKph === lastDashSpeed &&
        rpmBucket === lastDashRpmBucket &&
        shiftFlash === lastDashShiftFlash
      ) {
        return;
      }
      if (gear === lastDashGear && nowMs - lastDashUpdateMs < 95) {
        return;
      }
      lastDashUpdateMs = nowMs;
      lastDashGear = gear;
      lastDashSpeed = clampedKph;
      lastDashRpmBucket = rpmBucket;
      lastDashShiftFlash = shiftFlash;
      drawWheelDashboard(liveDashCtx, gear, clampedKph, rpmBucket, shiftFlash === 1);
      liveDashTex.needsUpdate = true;
    },
    setCastShadow(enabled: boolean) {
      if (!enableShadows || lastCastShadow === enabled) return;
      lastCastShadow = enabled;
      for (let i = 0; i < shadowCasterMeshes.length; i++) {
        shadowCasterMeshes[i].castShadow = enabled;
      }
    },
    dispose() {
      if (liveDashTex) {
        liveDashTex.dispose();
        liveDashTex = null;
      }
      ownScreenMat?.dispose();
      ownMirrorMat?.dispose();
      contactMat?.dispose();
      primaryMat.dispose();
      haloPrimaryMat.dispose();
      secondaryMat.dispose();
      haloSecondaryMat.dispose();
      accentMat.dispose();
      haloStripeMat.dispose();
      rimMat.dispose();
      helmetMat.dispose();
      numberMat.dispose();
    },
  };
}
