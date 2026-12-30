import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export function resolveTargetPixelRatio(
  isSoftwareGl: boolean,
  isMobileViewport: boolean,
  resolutionScale: 'low' | 'normal' | 'high' = 'normal'
): number {
  if (isSoftwareGl) return 1;
  const nativeDpr = window.devicePixelRatio || 1;
  if (resolutionScale === 'low') {
    return Math.max(0.75, Math.min(nativeDpr * 0.75, 1.0));
  }
  if (resolutionScale === 'high') {
    return Math.min(nativeDpr, 1.5);
  }
  // 'normal' (Medium default): crisp yet mobile-friendly resolution capped at 1.5x
  return Math.min(nativeDpr, isMobileViewport ? 1.25 : 1.5);
}

export function createStudioRenderer(
  container: HTMLElement,
  isSoftwareGl: boolean,
  preferAntialias = true
): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl && preferAntialias,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.setClearColor(0x090b10, 1);
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.backgroundColor = '#090b10';
  return renderer;
}

export function applyRoomEnvironment(scene: THREE.Scene, renderer: THREE.WebGLRenderer): THREE.Texture | null {
  try {
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomScene = new RoomEnvironment();
    const envTex = pmremGenerator.fromScene(roomScene, 0.04).texture;
    scene.environment = envTex;
    roomScene.dispose();
    pmremGenerator.dispose();
    return envTex;
  } catch {
    return null;
  }
}

export function applyOutdoorEnvironment(scene: THREE.Scene, renderer: THREE.WebGLRenderer, nightMode = false): THREE.Texture | null {
  try {
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();

    // Soft, glare-free outdoor sky-to-ground gradient (eliminates RoomEnvironment white HDR lightbox flashes)
    const domeGeo = new THREE.SphereGeometry(20, 16, 12);
    const pos = domeGeo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    const cZenith = new THREE.Color(nightMode ? 0x0a1326 : 0x2f78c8);
    const cHorizon = new THREE.Color(nightMode ? 0x3f5370 : 0x8bc4f4);
    const cGround = new THREE.Color(nightMode ? 0x33281d : 0x1f3d1c);
    for (let i = 0; i < pos.count; i++) {
      const ny = THREE.MathUtils.clamp(pos.getY(i) / 20, -1, 1);
      if (ny >= 0) {
        c.copy(cHorizon).lerp(cZenith, ny);
      } else {
        c.copy(cHorizon).lerp(cGround, Math.min(1, -ny * 1.4));
      }
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    domeGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const domeMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
    });
    const dome = new THREE.Mesh(domeGeo, domeMat);
    envScene.add(dome);

    const envTex = pmremGenerator.fromScene(envScene, 0.06).texture;
    scene.environment = envTex;
    domeGeo.dispose();
    domeMat.dispose();
    pmremGenerator.dispose();
    return envTex;
  } catch {
    return null;
  }
}

export function afterDraw(renderer: THREE.WebGLRenderer, cb: () => void, setTimerId: (id: number) => void): void {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  if (!gl || typeof gl.fenceSync !== 'function') {
    setTimerId(window.setTimeout(cb, 80));
    return;
  }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = () => {
    const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
    if (state === gl.UNSIGNALED) {
      setTimerId(window.setTimeout(poll, 5));
    } else {
      if (sync) gl.deleteSync(sync);
      setTimerId(window.setTimeout(cb, 80));
    }
  };
  setTimerId(window.setTimeout(poll, 5));
}

export function createAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Darker matte charcoal F1 tarmac (#52565e calibrated for realistic outdoor contrast without glare)
  ctx.fillStyle = '#52565e';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle aggregate grain
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = 68 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${shade}, ${shade + 3}, ${shade + 7})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Rubber racing groove in center (away from crisp 3D white lateral track lines)
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, 'rgba(18, 21, 27, 0)');
  grad.addColorStop(0.25, 'rgba(20, 23, 30, 0.16)');
  grad.addColorStop(0.5, 'rgba(16, 18, 24, 0.28)');
  grad.addColorStop(0.75, 'rgba(20, 23, 30, 0.16)');
  grad.addColorStop(1, 'rgba(18, 21, 27, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPaulRicardRunoffTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Clean dark slate paved tarmac base contrasting clearly against racing asphalt
  ctx.fillStyle = '#363d49';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle paved asphalt aggregate grain
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = 48 + Math.floor(Math.random() * 18);
    ctx.fillStyle = `rgb(${shade}, ${shade + 5}, ${shade + 12})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Symmetric light sky-blue Paul Ricard longitudinal bands & crisp lines (0..512 mirrored around x=256)
  const bands: Array<[number, number, string]> = [
    [54, 58, '#38bdf8'],
    [154, 78, '#38bdf8'],
    [280, 78, '#38bdf8'],
    [400, 58, '#38bdf8'],
  ];
  for (const [bx, bw, col] of bands) {
    ctx.fillStyle = col;
    ctx.fillRect(bx, 0, bw, 512);
    // Crisp bright sky-blue edge lines framing each band
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(bx, 0, 4, 512);
    ctx.fillRect(bx + bw - 4, 0, 4, 512);
    // Subtle deeper sky-blue inner pinstripe for high-speed visual detail
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(bx + Math.floor(bw * 0.5) - 2, 0, 4, 512);
  }

  // Crisp light-blue guide lines inside the dark tarmac lanes & outer edges
  const guideLines = [30, 134, 246, 262, 374, 478];
  ctx.fillStyle = '#7dd3fc';
  for (const gx of guideLines) {
    ctx.fillRect(gx, 0, 5, 512);
  }

  // Subtle transverse tarmac expansion joints & light grain overlay so stripes read as painted asphalt
  ctx.fillStyle = 'rgba(20, 25, 34, 0.16)';
  ctx.fillRect(0, 0, 512, 3);
  ctx.fillRect(0, 256, 512, 3);
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

export function createAbuDhabiRunoffTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Smooth painted Yas Marina sky-blue ("azul celeste") asphalt base
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle alternating sky-blue tonal bands & crisp painted guide borders
  const skyBands: Array<[number, number, string]> = [
    [0, 64, '#0ea5e9'],
    [138, 92, '#5cc8fa'],
    [282, 92, '#5cc8fa'],
    [448, 64, '#0ea5e9'],
  ];
  for (const [bx, bw, col] of skyBands) {
    ctx.fillStyle = col;
    ctx.fillRect(bx, 0, bw, 512);
  }

  // Crisp light sky-blue / white longitudinal border stripes characteristic of Yas Marina runoff
  const borderStripes = [20, 64, 138, 230, 282, 374, 448, 488];
  ctx.fillStyle = '#bae6fd';
  for (const gx of borderStripes) {
    ctx.fillRect(gx, 0, 4, 512);
  }
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(253, 0, 6, 512);

  // Subtle painted asphalt aggregate micro-grain & transverse joints
  ctx.fillStyle = 'rgba(7, 42, 72, 0.12)';
  ctx.fillRect(0, 0, 512, 3);
  ctx.fillRect(0, 256, 512, 3);
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(12, 74, 110, 0.10)' : 'rgba(224, 242, 254, 0.08)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

export type CurbColorScheme = 'redWhite' | 'brazil' | 'hungary' | 'spa' | 'usa' | 'italy' | 'silverstone' | 'mexico' | 'australia' | 'spain';

export function createCurbTexture(
  maxAnisotropy: number,
  scheme: CurbColorScheme = 'brazil'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  const palette =
    scheme === 'redWhite'
      ? (['#dc2626', '#f8fafc'] as const)
      : scheme === 'spa'
        ? (['#dc2626', '#facc15'] as const)
        : scheme === 'australia'
          ? (['#00843d', '#facc15', '#f8fafc'] as const)
          : scheme === 'spain'
            ? (['#dc2626', '#facc15', '#f8fafc'] as const)
            : scheme === 'hungary' || scheme === 'italy' || scheme === 'mexico'
              ? (['#dc2626', '#f8fafc', '#15803d'] as const)
              : scheme === 'usa'
                ? (['#dc2626', '#f8fafc', '#1d4ed8'] as const)
                : scheme === 'silverstone'
                  ? (['#dc2626', '#f8fafc', '#111827'] as const)
                  : (['#00923f', '#facc15', '#f8fafc'] as const);
  const stripeHeight = 64;
  for (let i = 0; i < 6; i++) {
    const y = i * stripeHeight;
    ctx.fillStyle = palette[i % palette.length];
    ctx.fillRect(0, y, 128, stripeHeight);
    // Crisp dark joint line between curb blocks
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.fillRect(0, y, 128, 3);
  }
  // Subtle dark track-edge trim strip on inner edge for clean separation from asphalt
  ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.fillRect(0, 0, 10, 384);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createDoubleCurbTexture(
  maxAnisotropy: number,
  scheme: CurbColorScheme = 'brazil'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  if (scheme === 'redWhite' || scheme === 'spa' || scheme === 'australia' || scheme === 'spain') {
    // Double-length paired 2-color blocks (Austria: red/white, Spa/Barcelona: red/yellow, Melbourne/Australia: green/yellow)
    const palette =
      scheme === 'spa' || scheme === 'spain'
        ? (['#dc2626', '#facc15'] as const)
        : scheme === 'australia'
          ? (['#00843d', '#facc15'] as const)
          : (['#dc2626', '#f8fafc'] as const);
    const stripeHeight = 96;
    for (let i = 0; i < 4; i++) {
      const y = i * stripeHeight;
      ctx.fillStyle = palette[Math.floor(i / 2)];
      ctx.fillRect(0, y, 128, stripeHeight);
      const isColorTransition = i % 2 === 0;
      ctx.fillStyle = isColorTransition ? 'rgba(15, 23, 42, 0.28)' : 'rgba(15, 23, 42, 0.12)';
      ctx.fillRect(0, y, 128, isColorTransition ? 3 : 2);
    }
  } else {
    // Double-length paired 3-color blocks (Brazil, Hungary, Italy, Mexico, USA, Silverstone)
    const palette =
      scheme === 'hungary' || scheme === 'italy' || scheme === 'mexico'
        ? (['#dc2626', '#f8fafc', '#15803d'] as const)
        : scheme === 'usa'
          ? (['#dc2626', '#f8fafc', '#1d4ed8'] as const)
          : scheme === 'silverstone'
            ? (['#dc2626', '#f8fafc', '#111827'] as const)
            : (['#00923f', '#facc15', '#f8fafc'] as const);
    const stripeHeight = 64;
    for (let i = 0; i < 6; i++) {
      const y = i * stripeHeight;
      const colorIdx = Math.floor(i / 2);
      ctx.fillStyle = palette[colorIdx];
      ctx.fillRect(0, y, 128, stripeHeight);
      const isColorTransition = i % 2 === 0;
      ctx.fillStyle = isColorTransition ? 'rgba(15, 23, 42, 0.28)' : 'rgba(15, 23, 42, 0.12)';
      ctx.fillRect(0, y, 128, isColorTransition ? 3 : 2);
    }
  }
  // Subtle dark base trim strip matching curbTex
  ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.fillRect(0, 0, 10, 384);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createProtectionBarrierTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  // Clean light-gray FIA modular safety barrier gradient along profile (bottom front -> top shoulder)
  const grad = ctx.createLinearGradient(0, 0, 128, 0);
  grad.addColorStop(0.0, '#c2cbd5');
  grad.addColorStop(0.14, '#d8dfe7');
  grad.addColorStop(0.68, '#e3e8ef');
  grad.addColorStop(0.76, '#cbd4de');
  grad.addColorStop(1.0, '#bfc8d3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 384);

  // Subtle horizontal structural ribs / Tecpro channel lines along barrier face (zero curb/piano colors)
  ctx.fillStyle = 'rgba(100, 116, 139, 0.22)';
  ctx.fillRect(34, 0, 4, 384);
  ctx.fillRect(74, 0, 4, 384);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.fillRect(38, 0, 2, 384);
  ctx.fillRect(78, 0, 2, 384);

  // Clean vertical module block joints (4 modular blocks per 6.6m repeat)
  const blockH = 96;
  for (let i = 0; i < 4; i++) {
    const y = i * blockH;
    ctx.fillStyle = 'rgba(51, 65, 85, 0.34)';
    ctx.fillRect(0, y, 128, 3);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.30)';
    ctx.fillRect(0, y + 3, 128, 2);
  }

  // Subtle concrete/polymer matte micro-grain
  for (let i = 0; i < 700; i++) {
    const x = Math.random() * 128;
    const y = Math.random() * 384;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(15, 23, 42, 0.03)' : 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle dark lower mounting edge for clean separation from concrete plinth
  ctx.fillStyle = 'rgba(30, 41, 59, 0.28)';
  ctx.fillRect(0, 0, 9, 384);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createGrassTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#234d20';
  ctx.fillRect(0, 0, 256, 256);

  // Natural darker mowed grass stripes + subtle organic blades
  ctx.fillStyle = '#2a5422';
  for (let y = 0; y < 256; y += 32) {
    if ((y / 32) % 2 === 0) {
      ctx.fillRect(0, y, 256, 16);
    }
  }
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,20,0,0.09)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(90, 90);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCheckerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const size = 16;
  for (let y = 0; y < 64; y += size) {
    for (let x = 0; x < 256; x += size) {
      const white = ((x / size) + (y / size)) % 2 === 0;
      ctx.fillStyle = white ? '#f8fafc' : '#111827';
      ctx.fillRect(x, y, size, size);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 128, 12, 64, 128, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.3)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
