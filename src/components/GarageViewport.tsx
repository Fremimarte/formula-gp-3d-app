import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { DEFAULT_TEAMS, isLockedNoseTipLayer } from '../data/teams';
import {
  createF1CarRig,
  CarRig,
  markSharedCarTexturesDirty,
  rebuildSharedNumberTextures,
  setCarTextureAnisotropy,
  setF1RainLightLit,
} from '../game/carModel';
import {
  getLayerMirrorPose,
  getLayerWorldHalfSize,
  hitTestLayerAtZoneUv,
  hitTestSingleLayer,
  isInsideCockpitTubLocal,
  markAllLiveryTexturesDirty,
  projectLocalHitToLiveryZone,
  rebuildLiveryTextTextures,
  zoneUvToLocalAxes,
} from '../game/liveryCanvas';
import {
  afterDraw,
  applyRoomEnvironment,
  createContactShadowTexture,
  createStudioRenderer,
  detectSoftwareWebGL,
  resolveTargetPixelRatio,
} from '../game/rendererUtils';
import {
  DriverConfig,
  GraphicsConfig,
  LiveryLayer,
  LiveryZone,
  TeamConfig,
  TireCompoundId,
} from '../types/game';

export type GarageCameraViewPreset =
  | 'front'
  | 'left'
  | 'right'
  | 'rear'
  | 'top'
  | 'halo'
  | 'reset';

export interface GarageCameraViewRequest {
  view: GarageCameraViewPreset;
  nonce: number;
}

export interface CameraPlacementTarget {
  zone: LiveryZone;
  x: number;
  y: number;
}

interface GarageViewportProps {
  team: TeamConfig;
  driver: DriverConfig;
  tireCompound?: TireCompoundId;
  haloEnabled?: boolean;
  mirrorsEnabled?: boolean;
  graphics?: GraphicsConfig;
  isCssRotated?: boolean;
  paused?: boolean;
  liveryEditorActive?: boolean;
  garagePanelCollapsed?: boolean;
  cameraPanMode?: boolean;
  cameraViewRequest?: GarageCameraViewRequest | null;
  selectedLayerId?: string | null;
  snapCenterEnabled?: boolean;
  snapAngleEnabled?: boolean;
  onSelectLayer?: (layerId: string | null) => void;
  onPatchLayer?: (
    layerId: string,
    patch: Partial<LiveryLayer>,
    options?: { recordHistory?: boolean; coalesceKey?: string }
  ) => void;
  onRegisterPlacementResolver?: (resolver: (() => CameraPlacementTarget) | null) => void;
  idleAfterWarmup?: boolean;
  onReady?: () => void;
  onInitError?: () => void;
}

function createConcreteFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#8b939f';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle polished epoxy concrete mottling
    for (let i = 0; i < 950; i++) {
      const x = (i * 73) % 512;
      const y = (i * 137) % 512;
      const r = 8 + (i % 22);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.032)' : 'rgba(15,23,42,0.038)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Clean concrete slab expansion joints
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.24)';
    ctx.lineWidth = 2;
    for (let g = 0; g <= 512; g += 128) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, 512);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, g);
      ctx.lineTo(512, g);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 6);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createPitBoxLinesTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 1024, 1024);

    // Subtle darkened center pad inside the pit box
    ctx.fillStyle = 'rgba(30, 41, 59, 0.08)';
    ctx.fillRect(184, 90, 656, 820);

    // Crisp white outer pit-box perimeter (wrapping front and sides)
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 24;
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    ctx.moveTo(118, 92);
    ctx.lineTo(118, 932);
    ctx.lineTo(906, 932);
    ctx.lineTo(906, 92);
    ctx.stroke();

    // Inner parallel red pit-box guide rails alongside the car
    ctx.fillStyle = '#d62424';
    ctx.fillRect(194, 92, 26, 742);
    ctx.fillRect(804, 92, 26, 742);

    // Front corner red end-caps returning inward slightly
    ctx.fillRect(194, 814, 108, 22);
    ctx.fillRect(722, 814, 108, 22);

    // Dark-slate front corner alignment tick blocks (3 marks left + 3 marks right)
    ctx.fillStyle = '#334155';
    for (let i = 0; i < 3; i++) {
      const y = 782 + i * 32;
      ctx.fillRect(140, y, 42, 16);
      ctx.fillRect(842, y, 42, 16);
    }

    // Subtle dashed front centerline wheel-stop guide
    ctx.fillStyle = 'rgba(248, 250, 252, 0.55)';
    ctx.fillRect(390, 868, 244, 8);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function drawNeutralLemoboMark(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = '700 34px Georgia, Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('Lemobo', x, y);
  ctx.restore();
}

function createLeftBackWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Clean light architectural wall panel
    ctx.fillStyle = '#d8dfe8';
    ctx.fillRect(0, 0, 1024, 512);

    // Upper header & dado baseboard
    ctx.fillStyle = '#c0c8d4';
    ctx.fillRect(0, 0, 1024, 24);
    ctx.fillStyle = '#9aa5b5';
    ctx.fillRect(0, 476, 1024, 36);

    // Subtle vertical panel joints
    ctx.strokeStyle = '#bec6d2';
    ctx.lineWidth = 3;
    for (const x of [256, 512, 768]) {
      ctx.beginPath();
      ctx.moveTo(x, 24);
      ctx.lineTo(x, 476);
      ctx.stroke();
    }

    // Horizontal dark-navy & red technical ribbon along the wall
    ctx.fillStyle = '#182438';
    ctx.fillRect(0, 324, 1024, 18);
    ctx.fillStyle = '#d62424';
    ctx.fillRect(0, 312, 1024, 12);

    // Bold diagonal navy/white/red graphic sweep flanking the open bay door (no team text)
    ctx.fillStyle = '#1d2b44';
    ctx.beginPath();
    ctx.moveTo(760, 512);
    ctx.lineTo(895, 24);
    ctx.lineTo(1024, 24);
    ctx.lineTo(1024, 512);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(720, 512);
    ctx.lineTo(855, 24);
    ctx.lineTo(895, 24);
    ctx.lineTo(760, 512);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#d62424';
    ctx.beginPath();
    ctx.moveTo(676, 512);
    ctx.lineTo(811, 24);
    ctx.lineTo(855, 24);
    ctx.lineTo(720, 512);
    ctx.closePath();
    ctx.fill();

    // Subtle neutral technical sponsor mark on the dark panel (zero team names)
    drawNeutralLemoboMark(ctx, 845, 210, 'rgba(248, 250, 252, 0.24)');
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createRightWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Crisp bright architectural pit-box wall (strictly neutral — zero team logos or "Scuderia Rossa")
    ctx.fillStyle = '#e5eaf0';
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle top molding & lower plinth
    ctx.fillStyle = '#cad2dc';
    ctx.fillRect(0, 0, 1024, 22);
    ctx.fillStyle = '#9aa5b5';
    ctx.fillRect(0, 480, 1024, 32);

    // Panel joints
    ctx.strokeStyle = '#cbd3de';
    ctx.lineWidth = 2.5;
    for (const x of [220, 460, 740]) {
      ctx.beginPath();
      ctx.moveTo(x, 22);
      ctx.lineTo(x, 480);
      ctx.stroke();
    }

    // Horizontal red & dark-navy racing dado stripe running toward the open bay
    ctx.fillStyle = '#d62424';
    ctx.fillRect(0, 322, 1024, 14);
    ctx.fillStyle = '#182438';
    ctx.fillRect(0, 336, 1024, 22);
    ctx.fillStyle = '#cfd7e2';
    ctx.fillRect(0, 358, 1024, 122);

    // Diagonal corner graphic on the far back end (x = 0..190) next to the open bay
    ctx.fillStyle = '#1d2b44';
    ctx.beginPath();
    ctx.moveTo(0, 22);
    ctx.lineTo(132, 22);
    ctx.lineTo(44, 336);
    ctx.lineTo(0, 336);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#d62424';
    ctx.beginPath();
    ctx.moveTo(136, 22);
    ctx.lineTo(166, 22);
    ctx.lineTo(78, 336);
    ctx.lineTo(48, 336);
    ctx.closePath();
    ctx.fill();

    // Small framed neutral technical plaques (BOTEX / MZG / Lemobo — NO team branding)
    const drawPlaque = (px: number, py: number, label: string) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(px, py, 118, 44);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, py, 118, 44);
      ctx.fillStyle = '#d62424';
      ctx.fillRect(px, py, 7, 44);
      ctx.fillStyle = '#1e293b';
      ctx.font = 'italic 800 18px Arial, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, px + 18, py + 23);
    };
    drawPlaque(250, 96, 'BOTEX');
    drawPlaque(250, 156, 'MZG');
    drawPlaque(250, 216, 'Lemobo');
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createTelemetryScreenTexture(variant: 0 | 1, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0c1624';
    ctx.fillRect(0, 0, 512, 256);

    // Header strip
    ctx.fillStyle = '#152438';
    ctx.fillRect(0, 0, 512, 28);
    ctx.fillStyle = variant === 0 ? '#38bdf8' : '#22c55e';
    ctx.fillRect(10, 9, 64, 10);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(454, 9, 44, 10);

    // Grid lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    for (let x = 24; x < 500; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 34);
      ctx.lineTo(x, 242);
      ctx.stroke();
    }
    for (let y = 52; y < 240; y += 38) {
      ctx.beginPath();
      ctx.moveTo(14, y);
      ctx.lineTo(498, y);
      ctx.stroke();
    }

    // Telemetry waveform curves
    const drawWave = (color: string, yBase: number, amp: number, freq: number, phase: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 18; x <= 340; x += 6) {
        const t = (x - 18) / 322;
        const y =
          yBase +
          Math.sin(t * Math.PI * freq + phase) * amp +
          Math.cos(t * Math.PI * freq * 2.3 + phase) * (amp * 0.35);
        if (x === 18) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };

    if (variant === 0) {
      drawWave('#38bdf8', 92, 28, 3.6, 0.4);
      drawWave('#22c55e', 162, 22, 4.5, 1.3);
      drawWave('#f97316', 206, 14, 2.8, 2.1);
    } else {
      drawWave('#22c55e', 88, 26, 4.2, 1.1);
      drawWave('#f59e0b', 152, 24, 3.1, 0.2);
      drawWave('#38bdf8', 208, 16, 5.2, 2.5);
    }

    // Right-hand telemetry bar histograms
    const barColors = ['#38bdf8', '#22c55e', '#f59e0b', '#ef4444', '#38bdf8', '#22c55e'];
    for (let i = 0; i < 6; i++) {
      const bx = 368 + i * 21;
      const bh = 38 + ((i * 37 + variant * 29) % 135);
      ctx.fillStyle = barColors[i];
      ctx.fillRect(bx, 226 - bh, 14, bh);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createTrackBackdropTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Crisp daytime circuit sky outside the open garage door
    const sky = ctx.createLinearGradient(0, 0, 0, 290);
    sky.addColorStop(0, '#93c5fd');
    sky.addColorStop(0.55, '#dbeafe');
    sky.addColorStop(1, '#f1f5f9');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1024, 290);

    // Soft clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    for (const [cx, cy, rx, ry] of [
      [180, 96, 120, 26],
      [540, 74, 150, 30],
      [840, 114, 110, 22],
    ]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant grandstands & pit-straight canopy silhouette
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, 212, 1024, 78);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(60, 184, 420, 30);
    ctx.fillRect(540, 194, 430, 24);
    // Canopy roof & colorful crowd dots
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(50, 174, 440, 12);
    for (let x = 75; x < 470; x += 14) {
      ctx.fillStyle = x % 28 === 0 ? '#ef4444' : x % 42 === 0 ? '#3b82f6' : '#e2e8f0';
      ctx.fillRect(x, 222 + (x % 18), 7, 7);
    }

    // Catch-fence poles & mesh lines
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.55)';
    ctx.lineWidth = 3;
    for (let x = 20; x < 1024; x += 68) {
      ctx.beginPath();
      ctx.moveTo(x, 198);
      ctx.lineTo(x, 336);
      ctx.stroke();
    }
    ctx.lineWidth = 1.2;
    for (let y = 212; y <= 324; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1024, y);
      ctx.stroke();
    }

    // Concrete track barrier wall + FIA red/white curb strip
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 314, 1024, 34);
    for (let x = 0; x < 1024; x += 48) {
      ctx.fillStyle = (x / 48) % 2 === 0 ? '#d62424' : '#f8fafc';
      ctx.fillRect(x, 348, 48, 12);
    }

    // Bright sunlit asphalt straight & pit apron
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 360, 1024, 92);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, 452, 1024, 60);
    // Pit lane white divider line
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 444, 1024, 6);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function GarageViewport({
  team,
  driver,
  tireCompound = 'soft',
  haloEnabled = true,
  mirrorsEnabled = true,
  graphics,
  isCssRotated = false,
  paused = false,
  liveryEditorActive = false,
  garagePanelCollapsed = false,
  cameraPanMode = false,
  cameraViewRequest = null,
  selectedLayerId = null,
  snapCenterEnabled = true,
  snapAngleEnabled = true,
  onSelectLayer,
  onPatchLayer,
  onRegisterPlacementResolver,
  idleAfterWarmup = false,
  onReady,
  onInitError,
}: GarageViewportProps) {
  const [hasFirstFrame, setHasFirstFrame] = useState(false);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const carRigRef = useRef<CarRig | null>(null);
  const teamRef = useRef(team);
  const driverRef = useRef(driver);
  const tireCompoundRef = useRef<TireCompoundId>(tireCompound);
  const haloEnabledRef = useRef(haloEnabled);
  const graphicsRef = useRef<GraphicsConfig | undefined>(graphics);
  graphicsRef.current = graphics;
  const mirrorsEnabledRef = useRef(mirrorsEnabled);
  const isCssRotatedRef = useRef(isCssRotated);
  const pausedRef = useRef(paused);
  const liveryEditorActiveRef = useRef(liveryEditorActive);
  const garagePanelCollapsedRef = useRef(garagePanelCollapsed);
  const cameraPanModeRef = useRef(cameraPanMode);
  const selectedLayerIdRef = useRef<string | null>(selectedLayerId);
  const snapCenterEnabledRef = useRef(snapCenterEnabled);
  const snapAngleEnabledRef = useRef(snapAngleEnabled);
  const onSelectLayerRef = useRef(onSelectLayer);
  const onPatchLayerRef = useRef(onPatchLayer);
  const onRegisterPlacementResolverRef = useRef(onRegisterPlacementResolver);
  const idleAfterWarmupRef = useRef(idleAfterWarmup);
  const onReadyRef = useRef(onReady);
  const onInitErrorRef = useRef(onInitError);
  const resumeLoopRef = useRef<(() => void) | null>(null);
  const refreshGarageRef = useRef<((forceRebuildEnv?: boolean) => void) | null>(null);
  const prevPausedRef = useRef(paused);
  const refitFramingRef = useRef<(() => void) | null>(null);
  const focusLayerFnRef = useRef<((layerId: string) => void) | null>(null);
  const suppressNextFocusRef = useRef(false);
  const lastFocusedLayerIdRef = useRef<string | null>(null);
  const isSmoothCameraMoveRef = useRef(false);
  const initialGarageYaw = Math.PI - 0.14;
  const dragTargetYawRef = useRef(initialGarageYaw);
  const currentYawRef = useRef(initialGarageYaw);
  const isDraggingRef = useRef(false);
  const userHasRotatedRef = useRef(false);
  const lastPointerXRef = useRef(0);

  // Direct 3D livery gizmo SVG refs (updated in tick without React re-renders)
  const gizmoSvgRef = useRef<SVGSVGElement | null>(null);
  const gizmoPolyRef = useRef<SVGPolygonElement | null>(null);
  const gizmoStemRef = useRef<SVGLineElement | null>(null);
  const gizmoRotCircleRef = useRef<SVGCircleElement | null>(null);
  const gizmoRotIconRef = useRef<SVGPathElement | null>(null);
  const gizmoCenterRef = useRef<SVGCircleElement | null>(null);
  const gizmoCornerRefs = useRef<Array<SVGCircleElement | null>>([null, null, null, null]);
  const gizmoEdgeRefs = useRef<Array<SVGCircleElement | null>>([null, null, null, null]);
  const centerGuideRef = useRef<SVGPolylineElement | null>(null);
  const gizmoAngleGroupRef = useRef<SVGGElement | null>(null);
  const gizmoAngleRectRef = useRef<SVGRectElement | null>(null);
  const gizmoAngleTextRef = useRef<SVGTextElement | null>(null);

  // Free spherical orbit + pan target camera state for Livery Editor
  const defaultOrbitTargetX = 0;
  const defaultOrbitTargetY = 0.44;
  const defaultOrbitTargetZ = 0.22;
  const orbitTargetXRef = useRef(defaultOrbitTargetX);
  const orbitTargetYRef = useRef(defaultOrbitTargetY);
  const orbitTargetZRef = useRef(defaultOrbitTargetZ);
  const orbitDesiredTargetXRef = useRef(defaultOrbitTargetX);
  const orbitDesiredTargetYRef = useRef(defaultOrbitTargetY);
  const orbitDesiredTargetZRef = useRef(defaultOrbitTargetZ);
  const orbitThetaRef = useRef(0.38);
  const orbitPhiRef = useRef(1.24);
  const orbitRadiusRef = useRef(5.85);
  const orbitTargetThetaRef = useRef(0.38);
  const orbitTargetPhiRef = useRef(1.24);
  const orbitTargetRadiusRef = useRef(5.85);
  const lastPresetNonceRef = useRef<number | null>(null);

  isCssRotatedRef.current = isCssRotated;
  pausedRef.current = paused;
  liveryEditorActiveRef.current = liveryEditorActive;
  garagePanelCollapsedRef.current = garagePanelCollapsed;
  cameraPanModeRef.current = cameraPanMode;
  selectedLayerIdRef.current = selectedLayerId;
  snapCenterEnabledRef.current = snapCenterEnabled;
  snapAngleEnabledRef.current = snapAngleEnabled;
  onSelectLayerRef.current = onSelectLayer;
  onPatchLayerRef.current = onPatchLayer;
  onRegisterPlacementResolverRef.current = onRegisterPlacementResolver;
  idleAfterWarmupRef.current = idleAfterWarmup;
  onReadyRef.current = onReady;
  onInitErrorRef.current = onInitError;

  useEffect(() => {
    if (liveryEditorActive) {
      // Enter free orbit mode cleanly from front-3/4 without snapping harshly
      orbitDesiredTargetXRef.current = defaultOrbitTargetX;
      orbitDesiredTargetYRef.current = defaultOrbitTargetY;
      orbitDesiredTargetZRef.current = defaultOrbitTargetZ;
      orbitTargetThetaRef.current = 0.32;
      orbitTargetPhiRef.current = 1.22;
      orbitTargetRadiusRef.current = 5.45;
      isSmoothCameraMoveRef.current = true;
    } else {
      // Restore classic garage front-facing showcase
      userHasRotatedRef.current = false;
      dragTargetYawRef.current = initialGarageYaw;
      lastFocusedLayerIdRef.current = null;
    }
    refitFramingRef.current?.();
  }, [liveryEditorActive, initialGarageYaw]);

  useEffect(() => {
    refitFramingRef.current?.();
  }, [garagePanelCollapsed]);

  useEffect(() => {
    if (!cameraViewRequest || cameraViewRequest.nonce === lastPresetNonceRef.current) return;
    lastPresetNonceRef.current = cameraViewRequest.nonce;
    const shortestDelta = (target: number, current: number) => {
      let d = (target - current) % (Math.PI * 2);
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      return d;
    };
    const presets: Record<
      GarageCameraViewPreset,
      { theta: number; phi: number; radius: number; tx: number; ty: number; tz: number }
    > = {
      front: { theta: 0, phi: 1.22, radius: 4.15, tx: 0, ty: 0.4, tz: 0.92 },
      left: { theta: Math.PI / 2, phi: 1.26, radius: 5.5, tx: 0, ty: 0.46, tz: 0.22 },
      right: { theta: -Math.PI / 2, phi: 1.26, radius: 5.5, tx: 0, ty: 0.46, tz: 0.22 },
      rear: { theta: Math.PI, phi: 1.22, radius: 4.35, tx: 0, ty: 0.48, tz: -0.52 },
      top: { theta: 0, phi: 0.14, radius: 5.6, tx: 0, ty: 0.44, tz: 0.34 },
      halo: { theta: 0.42, phi: 0.96, radius: 2.35, tx: 0, ty: 0.78, tz: 0.2 },
      reset: { theta: 0.38, phi: 1.22, radius: 5.55, tx: 0, ty: 0.44, tz: 0.22 },
    };
    const p = presets[cameraViewRequest.view];
    orbitTargetThetaRef.current =
      orbitTargetThetaRef.current + shortestDelta(p.theta, orbitTargetThetaRef.current);
    orbitTargetPhiRef.current = p.phi;
    orbitTargetRadiusRef.current = p.radius;
    orbitDesiredTargetXRef.current = p.tx;
    orbitDesiredTargetYRef.current = p.ty;
    orbitDesiredTargetZRef.current = p.tz;
    isSmoothCameraMoveRef.current = true;
    resumeLoopRef.current?.();
  }, [cameraViewRequest]);

  useEffect(() => {
    if (!liveryEditorActive || !selectedLayerId || isLockedNoseTipLayer({ id: selectedLayerId })) {
      if (!selectedLayerId || (selectedLayerId && isLockedNoseTipLayer({ id: selectedLayerId }))) {
        lastFocusedLayerIdRef.current = null;
      }
      return;
    }
    if (selectedLayerId === lastFocusedLayerIdRef.current) return;
    lastFocusedLayerIdRef.current = selectedLayerId;
    if (suppressNextFocusRef.current) {
      suppressNextFocusRef.current = false;
      return;
    }
    focusLayerFnRef.current?.(selectedLayerId);
  }, [liveryEditorActive, selectedLayerId]);

  useEffect(() => {
    const returningFromPause = prevPausedRef.current && !paused;
    prevPausedRef.current = paused;
    if (!paused) {
      if (returningFromPause && refreshGarageRef.current) {
        // Yield a frame so the main menu paints immediately before checking/re-uploading GPU assets
        const rafId = requestAnimationFrame(() => {
          refreshGarageRef.current?.(false);
        });
        return () => cancelAnimationFrame(rafId);
      }
      resumeLoopRef.current?.();
    }
  }, [paused]);

  useEffect(() => {
    if (!idleAfterWarmup && !pausedRef.current) {
      resumeLoopRef.current?.();
    }
  }, [idleAfterWarmup]);

  useEffect(() => {
    teamRef.current = team;
    driverRef.current = driver;
    tireCompoundRef.current = tireCompound;
    haloEnabledRef.current = haloEnabled;
    mirrorsEnabledRef.current = mirrorsEnabled;
    if (carRigRef.current) {
      carRigRef.current.updateLivery(team, driver);
      carRigRef.current.setTireCompound(tireCompound);
      carRigRef.current.setHaloVisible(haloEnabled);
      carRigRef.current.setMirrorsVisible(mirrorsEnabled);
    }
  }, [team, driver, tireCompound, haloEnabled, mirrorsEnabled]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = createStudioRenderer(
        container,
        isSoftwareGl,
        graphicsRef.current?.preset !== 'low'
      );
    } catch (err) {
      console.error('Garage WebGL init failed:', err);
      onInitErrorRef.current?.();
      return;
    }
    container.appendChild(renderer.domElement);

    let disposed = false;
    let contextLost = false;
    let retryTimerId: number | null = null;
    let reuploadAllGarageTexturesFn: ((forceRebuildEnv?: boolean) => void) | null = null;
    const clearRetryTimer = () => {
      if (retryTimerId !== null) {
        window.clearTimeout(retryTimerId);
        retryTimerId = null;
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      clearRetryTimer();
    };
    const onContextRestored = () => {
      if (disposed) return;
      contextLost = false;
      try {
        renderer.state.reset();
      } catch {
        // ignore if context is still settling
      }
      reuploadAllGarageTexturesFn?.(true);
      if (!pausedRef.current) {
        resumeLoopRef.current?.();
      }
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    renderer.toneMappingExposure = 0.88;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xcbd5e1);
    scene.fog = new THREE.Fog(0xdbe4ef, 18, 44);

    let envTex = applyRoomEnvironment(scene, renderer);
    scene.environmentIntensity = 0.38;
    const maxAniso = renderer.capabilities.getMaxAnisotropy?.() ?? 4;
    setCarTextureAnisotropy(maxAniso);

    const disposeGeos: THREE.BufferGeometry[] = [];
    const disposeMats: THREE.Material[] = [];
    const disposeTexs: THREE.Texture[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      disposeGeos.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      disposeMats.push(m);
      return m;
    };
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      disposeTexs.push(t);
      return t;
    };

    const camera = new THREE.PerspectiveCamera(
      34,
      (container.clientWidth || 800) / (container.clientHeight || 450),
      0.1,
      65
    );
    const defaultCamPos = new THREE.Vector3(0.28, 1.32, 6.15);
    const defaultLookTarget = new THREE.Vector3(0, 0.54, -0.45);
    const orbitTarget = new THREE.Vector3(
      orbitTargetXRef.current,
      orbitTargetYRef.current,
      orbitTargetZRef.current
    );
    const desiredCamPos = new THREE.Vector3();
    const currentLookTarget = defaultLookTarget.clone();
    const MIN_ORBIT_PHI = 0.09;
    const MAX_ORBIT_PHI = 1.48; // strictly above garage floor
    const MIN_ORBIT_RADIUS = 1.65;
    const MAX_ORBIT_RADIUS = 8.4;
    const clampOrbitTarget = (x: number, y: number, z: number) => ({
      x: THREE.MathUtils.clamp(x, -2.2, 2.2),
      y: THREE.MathUtils.clamp(y, 0.16, 1.45),
      z: THREE.MathUtils.clamp(z, -2.7, 3.0),
    });

    camera.position.copy(defaultCamPos);
    camera.lookAt(defaultLookTarget);

    const getSafeViewportRect = (w: number, h: number) => {
      if (liveryEditorActiveRef.current && garagePanelCollapsedRef.current) {
        const top = window.innerWidth >= 640 ? 48 : 42;
        const bottom = window.innerWidth >= 640 ? 54 : 48;
        return { left: 10, right: 10, top, bottom };
      }
      const sidebarRaw = liveryEditorActiveRef.current
        ? Math.min(345, Math.max(245, w * 0.34))
        : window.innerWidth >= 640
          ? 258
          : 215;
      const left = Math.min(sidebarRaw, w * 0.5);
      if (!liveryEditorActiveRef.current) {
        return { left, right: 0, top: 0, bottom: 0 };
      }
      const top = window.innerWidth >= 640 ? 48 : 42;
      const bottom = window.innerWidth >= 640 ? 54 : 48;
      const right = 12;
      return { left, right, top, bottom };
    };

    const applyCameraFraming = (w: number, h: number) => {
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      const safe = getSafeViewportRect(w, h);
      const baseTan = Math.tan(THREE.MathUtils.degToRad(34) * 0.5);
      if (liveryEditorActiveRef.current) {
        const freeW = Math.max(180, w - safe.left - safe.right);
        const freeH = Math.max(160, h - safe.top - safe.bottom);
        const freeAspect = freeW / freeH;
        const heightScale = Math.min(1.48, h / freeH);
        const aspectScale = freeAspect < 1.38 ? 1.38 / freeAspect : 1;
        camera.fov = Math.min(56, THREE.MathUtils.radToDeg(2 * Math.atan(baseTan * heightScale * aspectScale)));
        const freeCenterX = safe.left + freeW * 0.5;
        const freeCenterY = safe.top + freeH * 0.5;
        const viewOffsetX = w * 0.5 - freeCenterX;
        const viewOffsetY = h * 0.5 - freeCenterY;
        camera.setViewOffset(w, h, viewOffsetX, viewOffsetY, w, h);
      } else {
        const freeW = Math.max(200, w - safe.left);
        const freeAspect = freeW / h;
        camera.fov =
          freeAspect < 1.38
            ? Math.min(54, THREE.MathUtils.radToDeg(2 * Math.atan(baseTan * (1.38 / freeAspect))))
            : 34;
        const offsetY = Math.round(Math.min(26, h * 0.042));
        camera.setViewOffset(w, h, -safe.left * 0.5, offsetY, w, h);
      }
    };
    applyCameraFraming(container.clientWidth || 800, container.clientHeight || 450);

    // Calibrated F1 Pit-Garage Lighting: moderate intensity for rich, saturated car paint & crisp facet depth
    const hemi = new THREE.HemisphereLight(0xf1f5f9, 0x2d3748, 0.56);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffaf3, 1.32);
    keyLight.position.set(2.4, 6.6, 4.5);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 22;
      keyLight.shadow.camera.left = -6;
      keyLight.shadow.camera.right = 6;
      keyLight.shadow.camera.top = 6;
      keyLight.shadow.camera.bottom = -6;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const bayDaylight = new THREE.DirectionalLight(0xe0f2fe, 0.52);
    bayDaylight.position.set(0.1, 3.2, -9.0);
    scene.add(bayDaylight);

    const frontFillLight = new THREE.DirectionalLight(0xf1f5f9, 0.28);
    frontFillLight.position.set(-3.2, 2.8, 5.2);
    scene.add(frontFillLight);

    // Procedural Textures
    const floorTex = trackTex(createConcreteFloorTexture(maxAniso));
    const pitBoxTex = trackTex(createPitBoxLinesTexture(maxAniso));
    const leftWallTex = trackTex(createLeftBackWallTexture(maxAniso));
    const rightWallTex = trackTex(createRightWallTexture(maxAniso));
    const telemetryTexA = trackTex(createTelemetryScreenTexture(0, maxAniso));
    const telemetryTexB = trackTex(createTelemetryScreenTexture(1, maxAniso));
    const trackBackdropTex = trackTex(createTrackBackdropTexture(maxAniso));

    // Polished Grey Concrete Garage Floor + Outer Pit Apron (subtle bounce keeps floor bright & clean while preserving car shadows)
    const floorGeo = trackGeo(new THREE.PlaneGeometry(36, 28));
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: floorTex,
        color: 0xffffff,
        emissive: 0xffffff,
        emissiveMap: floorTex,
        emissiveIntensity: 0.3,
        roughness: 0.4,
        metalness: 0.08,
      })
    );
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = !isSoftwareGl;
    scene.add(floor);

    // Crisp Red & White Pit-Box Floor Marking Decal centered beneath the car (polygonOffset prevents Z-fighting)
    const pitBoxGeo = trackGeo(new THREE.PlaneGeometry(5.5, 6.6));
    pitBoxGeo.rotateX(-Math.PI / 2);
    const pitBoxMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: pitBoxTex,
        emissive: 0xffffff,
        emissiveMap: pitBoxTex,
        emissiveIntensity: 0.22,
        transparent: true,
        roughness: 0.44,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const pitBoxDecal = new THREE.Mesh(pitBoxGeo, pitBoxMat);
    pitBoxDecal.position.set(0, 0.005, 0.15);
    pitBoxDecal.receiveShadow = !isSoftwareGl;
    scene.add(pitBoxDecal);

    // Sunlit Exterior Pit Lane Apron & Open-Door Track Backdrop
    const outerApronMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xa1acb9,
        emissive: 0xa1acb9,
        emissiveIntensity: 0.28,
        roughness: 0.72,
        metalness: 0.06,
      })
    );
    const outerApron = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(28, 12)),
      outerApronMat
    );
    outerApron.rotation.x = -Math.PI / 2;
    outerApron.position.set(0, 0.003, -10.9);
    scene.add(outerApron);

    const trackBackdropMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: trackBackdropTex,
        toneMapped: false,
      })
    );
    const trackBackdrop = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(24, 9.6)),
      trackBackdropMat
    );
    trackBackdrop.position.set(0.4, 3.3, -16.5);
    scene.add(trackBackdrop);

    // Architectural Garage Walls Framing the Open Central Bay Door (balanced indirect bounce keeps walls bright & crisp)
    const leftWallMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: leftWallTex,
        emissive: 0xffffff,
        emissiveMap: leftWallTex,
        emissiveIntensity: 0.34,
        roughness: 0.62,
        metalness: 0.08,
      })
    );
    const leftBackWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.2, 4.1, 0.28)),
      leftWallMat
    );
    leftBackWall.position.set(-4.85, 2.05, -4.85);
    leftBackWall.receiveShadow = !isSoftwareGl;
    scene.add(leftBackWall);

    const neutralWallMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        emissive: 0xd8dfe8,
        emissiveIntensity: 0.32,
        roughness: 0.64,
        metalness: 0.08,
      })
    );
    const leftSideWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 4.6, 11.2)),
      neutralWallMat
    );
    leftSideWall.position.set(-6.0, 2.3, 0.4);
    scene.add(leftSideWall);

    // Right back corner pier + secondary open service doorway to the right
    const rightBackPier = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.15, 4.1, 0.28)),
      neutralWallMat
    );
    rightBackPier.position.set(3.32, 2.05, -4.85);
    rightBackPier.receiveShadow = !isSoftwareGl;
    scene.add(rightBackPier);

    // Overhead lintel header above the open central pit door & secondary bay
    const headerWallMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd0d8e3,
        emissive: 0xc2cbd7,
        emissiveIntensity: 0.3,
        roughness: 0.68,
        metalness: 0.12,
      })
    );
    const backHeader = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(17.5, 1.55, 0.3)),
      headerWallMat
    );
    backHeader.position.set(0.6, 4.28, -4.85);
    scene.add(backHeader);

    // Right architectural wall (clean grey/white + red/navy waist stripe + neutral plaques, ZERO team names)
    const rightWallMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: rightWallTex,
        emissive: 0xffffff,
        emissiveMap: rightWallTex,
        emissiveIntensity: 0.24,
        roughness: 0.6,
        metalness: 0.08,
      })
    );
    const rightWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 4.35, 9.6)),
      rightWallMat
    );
    rightWall.position.set(4.36, 2.175, -0.15);
    rightWall.receiveShadow = !isSoftwareGl;
    scene.add(rightWall);

    // Rolled-up Shutter Door Housing & Steel Guide Rails at the Open Back Bay (x = -2.25 .. +2.25)
    const darkMetalMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0x1e293b, emissiveIntensity: 0.14, roughness: 0.46, metalness: 0.48 })
    );
    const steelMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x64748b, emissive: 0x64748b, emissiveIntensity: 0.2, roughness: 0.42, metalness: 0.48 })
    );
    const shutterMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, emissive: 0x94a3b8, emissiveIntensity: 0.24, roughness: 0.48, metalness: 0.38 })
    );

    for (const dx of [-2.26, 2.26]) {
      const doorPost = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.14, 3.55, 0.34)),
        darkMetalMat
      );
      doorPost.position.set(dx, 1.775, -4.83);
      scene.add(doorPost);
    }
    const shutterDrum = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 4.6, 16)),
      shutterMat
    );
    shutterDrum.rotation.z = Math.PI / 2;
    shutterDrum.position.set(0, 3.42, -4.78);
    scene.add(shutterDrum);

    // Overhead Ceiling Deck, Open-Web Steel Trusses & Linear LED Panel Fixtures
    const ceilingMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2c394d, emissive: 0x1e293b, emissiveIntensity: 0.18, roughness: 0.85, metalness: 0.15 })
    );
    const ceiling = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(24, 18)), ceilingMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, 5.05, -0.5);
    scene.add(ceiling);

    const ledMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xf8fafc,
        emissiveIntensity: 2.1,
      })
    );

    const buildRoofTruss = (tz: number) => {
      const truss = new THREE.Group();
      truss.position.set(0, 0, tz);
      const topChord = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14.5, 0.1, 0.12)), steelMat);
      topChord.position.y = 4.68;
      const botChord = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14.5, 0.09, 0.12)), steelMat);
      botChord.position.y = 4.18;
      truss.add(topChord, botChord);

      const postGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.52, 0.06));
      const diagGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.72, 0.05));
      for (let i = -6; i <= 6; i++) {
        const px = i * 1.1;
        const post = new THREE.Mesh(postGeo, steelMat);
        post.position.set(px, 4.43, 0);
        truss.add(post);
        if (i < 6) {
          const diag = new THREE.Mesh(diagGeo, steelMat);
          diag.position.set(px + 0.55, 4.43, 0);
          diag.rotation.z = i % 2 === 0 ? 0.72 : -0.72;
          truss.add(diag);
        }
      }
      scene.add(truss);
    };
    buildRoofTruss(-2.2);
    buildRoofTruss(0.7);

    // Suspended rectangular LED light panels flanking the car bay
    for (const [lx, lz] of [
      [-1.55, -2.5],
      [1.55, -2.5],
      [-1.55, 0.25],
      [1.55, 0.25],
      [-1.55, 2.7],
      [1.55, 2.7],
    ]) {
      const housing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.07, 0.26)), darkMetalMat);
      housing.position.set(lx, 4.86, lz);
      const diffuser = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.62, 0.04, 0.18)), ledMat);
      diffuser.position.set(lx, 4.82, lz);
      scene.add(housing, diffuser);
    }

    // Shared Workshop Prop Materials (balanced indirect fill so tools & cabinets remain bright & crisp)
    const darkRubberMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1b1f26, emissive: 0x111827, emissiveIntensity: 0.14, roughness: 0.84, metalness: 0.08 })
    );
    const lightMetalMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xa4b0bf, emissive: 0x94a3b8, emissiveIntensity: 0.22, roughness: 0.36, metalness: 0.46 })
    );
    const slateMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x475569, emissive: 0x3b485b, emissiveIntensity: 0.22, roughness: 0.52, metalness: 0.32 })
    );
    const blueCabinetMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x264b73, emissive: 0x264b73, emissiveIntensity: 0.28, roughness: 0.4, metalness: 0.35 })
    );
    const redMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.16, roughness: 0.36, metalness: 0.22 })
    );
    const yellowStripeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xeab308, emissive: 0xca8a04, emissiveIntensity: 0.16, roughness: 0.46, metalness: 0.12 })
    );
    const blueStripeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1d4ed8, emissiveIntensity: 0.16, roughness: 0.46, metalness: 0.12 })
    );

    // 1. Back-Left Wall Telemetry Monitors (2 screens side by side)
    const monitorFrameGeo = trackGeo(new THREE.BoxGeometry(0.98, 0.56, 0.05));
    const monitorScreenGeo = trackGeo(new THREE.PlaneGeometry(0.9, 0.48));
    const screenMatA = trackMat(
      new THREE.MeshStandardMaterial({
        map: telemetryTexA,
        emissiveMap: telemetryTexA,
        emissive: 0xffffff,
        emissiveIntensity: 0.8,
        roughness: 0.22,
      })
    );
    const screenMatB = trackMat(
      new THREE.MeshStandardMaterial({
        map: telemetryTexB,
        emissiveMap: telemetryTexB,
        emissive: 0xffffff,
        emissiveIntensity: 0.8,
        roughness: 0.22,
      })
    );
    for (const [mx, mat] of [
      [-3.55, screenMatA],
      [-2.42, screenMatB],
    ] as const) {
      const bezel = new THREE.Mesh(monitorFrameGeo, darkMetalMat);
      bezel.position.set(mx, 2.38, -4.67);
      const display = new THREE.Mesh(monitorScreenGeo, mat);
      display.position.set(mx, 2.38, -4.64);
      scene.add(bezel, display);
    }

    // 2. Back-Left Engineering Workstation + Open Telemetry Laptop
    const bench = new THREE.Group();
    bench.position.set(-2.98, 0, -4.18);
    const benchTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.72, 0.08, 0.66)), slateMat);
    benchTop.position.y = 0.92;
    benchTop.castShadow = !isSoftwareGl;
    const benchCabinet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.62, 0.86, 0.6)), lightMetalMat);
    benchCabinet.position.y = 0.44;
    benchCabinet.castShadow = !isSoftwareGl;
    const laptopBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.03, 0.28)), darkMetalMat);
    laptopBase.position.set(-0.22, 0.975, 0.05);
    const laptopScreen = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.26, 0.02)), darkMetalMat);
    laptopScreen.position.set(-0.22, 1.1, -0.09);
    laptopScreen.rotation.x = -0.22;
    const laptopDisplay = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.36, 0.22)), screenMatA);
    laptopDisplay.position.set(-0.22, 1.1, -0.075);
    laptopDisplay.rotation.x = -0.22;
    bench.add(benchTop, benchCabinet, laptopBase, laptopScreen, laptopDisplay);
    scene.add(bench);

    // Red Fire Extinguisher beside the left workbench
    const extGroup = new THREE.Group();
    extGroup.position.set(-4.02, 0, -3.72);
    const extTank = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.64, 14)), redMat);
    extTank.position.y = 0.32;
    extTank.castShadow = !isSoftwareGl;
    const extHead = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.11, 0.15)), darkMetalMat);
    extHead.position.set(0, 0.68, 0.02);
    extGroup.add(extTank, extHead);
    scene.add(extGroup);

    // 3. Back-Left Floor Tire Stacks + 2-Tier Tire Rack
    const tireGeo = trackGeo(new THREE.CylinderGeometry(0.35, 0.35, 0.25, 20));
    const tireBandGeo = trackGeo(new THREE.TorusGeometry(0.24, 0.017, 6, 20));
    const rimCapGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.26, 16));

    // 4-tire stack on far left
    for (let i = 0; i < 4; i++) {
      const t = new THREE.Mesh(tireGeo, darkRubberMat);
      t.position.set(-4.35, 0.125 + i * 0.255, -2.75);
      t.castShadow = !isSoftwareGl;
      const band = new THREE.Mesh(tireBandGeo, i % 2 === 0 ? blueStripeMat : yellowStripeMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(-4.35, 0.24 + i * 0.255, -2.75);
      scene.add(t, band);
    }

    // 2-tire stack next to bench
    for (let i = 0; i < 2; i++) {
      const t = new THREE.Mesh(tireGeo, darkRubberMat);
      t.position.set(-2.55, 0.125 + i * 0.255, -3.15);
      t.castShadow = !isSoftwareGl;
      const band = new THREE.Mesh(tireBandGeo, yellowStripeMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(-2.55, 0.24 + i * 0.255, -3.15);
      scene.add(t, band);
    }

    // 2-tier steel tire rack holding upright tires near the left bay edge
    const rack = new THREE.Group();
    rack.position.set(-1.55, 0, -4.2);
    const rackPostGeo = trackGeo(new THREE.BoxGeometry(0.06, 1.56, 0.06));
    for (const rx of [-0.62, 0.62]) {
      for (const rz of [-0.24, 0.24]) {
        const post = new THREE.Mesh(rackPostGeo, darkMetalMat);
        post.position.set(rx, 0.78, rz);
        rack.add(post);
      }
    }
    const rackBarGeo = trackGeo(new THREE.BoxGeometry(1.3, 0.05, 0.05));
    for (const ry of [0.35, 1.15, 1.54]) {
      const barF = new THREE.Mesh(rackBarGeo, darkMetalMat);
      barF.position.set(0, ry, 0.24);
      const barB = new THREE.Mesh(rackBarGeo, darkMetalMat);
      barB.position.set(0, ry, -0.24);
      rack.add(barF, barB);
    }
    for (let tIdx = 0; tIdx < 3; tIdx++) {
      const rt = new THREE.Mesh(tireGeo, darkRubberMat);
      rt.rotation.z = Math.PI / 2;
      rt.position.set(-0.34 + tIdx * 0.34, 1.38, 0);
      const rRim = new THREE.Mesh(rimCapGeo, darkMetalMat);
      rRim.rotation.z = Math.PI / 2;
      rRim.position.set(-0.34 + tIdx * 0.34, 1.38, 0);
      const rBand = new THREE.Mesh(tireBandGeo, yellowStripeMat);
      rBand.rotation.y = Math.PI / 2;
      rBand.position.set(-0.34 + tIdx * 0.34, 1.38, 0.13);
      rack.add(rt, rRim, rBand);
    }
    scene.add(rack);

    // 4. Right Side Mechanic Tool Cabinets, Pneumatic Hose & Power Umbilicals
    // Rolling grey pneumatic/diagnostic cart near back-right pier
    const airCart = new THREE.Group();
    airCart.position.set(3.25, 0, -3.55);
    const cartFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 1.24, 0.56)), slateMat);
    cartFrame.position.y = 0.66;
    cartFrame.castShadow = !isSoftwareGl;
    const cartShelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.66, 0.05, 0.6)), lightMetalMat);
    cartShelf.position.y = 1.28;
    airCart.add(cartFrame, cartShelf);
    scene.add(airCart);

    // Coiled black pneumatic hose hanging on the right wall
    const hosePts: THREE.Vector3[] = [];
    for (let s = 0; s <= 40; s++) {
      const t = s / 40;
      const a = t * Math.PI * 10;
      hosePts.push(new THREE.Vector3(4.12 + Math.cos(a) * 0.06, 1.75 - t * 0.72, -2.95 + Math.sin(a) * 0.16));
    }
    const hoseCurve = new THREE.CatmullRomCurve3(hosePts);
    const hoseGeo = trackGeo(new THREE.TubeGeometry(hoseCurve, 44, 0.018, 6, false));
    const hoseMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 }));
    scene.add(new THREE.Mesh(hoseGeo, hoseMat));

    // Blue 6-drawer rolling mechanic tool cabinet
    const blueCabinet = new THREE.Group();
    blueCabinet.position.set(3.45, 0, -1.95);
    blueCabinet.rotation.y = -Math.PI / 2;
    const bcBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.96, 0.58)), blueCabinetMat);
    bcBody.position.y = 0.55;
    bcBody.castShadow = !isSoftwareGl;
    const bcTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.22, 0.06, 0.62)), darkMetalMat);
    bcTop.position.y = 1.06;
    blueCabinet.add(bcBody, bcTop);
    const casterGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 10));
    for (const cx of [-0.5, 0.5]) {
      for (const cz of [-0.22, 0.22]) {
        const caster = new THREE.Mesh(casterGeo, darkRubberMat);
        caster.rotation.z = Math.PI / 2;
        caster.position.set(cx, 0.05, cz);
        blueCabinet.add(caster);
      }
    }
    const drawerGeo = trackGeo(new THREE.BoxGeometry(1.06, 0.11, 0.03));
    const handleGeo = trackGeo(new THREE.BoxGeometry(0.84, 0.025, 0.02));
    for (let d = 0; d < 6; d++) {
      const drw = new THREE.Mesh(drawerGeo, slateMat);
      drw.position.set(0, 0.2 + d * 0.135, 0.29);
      const hdl = new THREE.Mesh(handleGeo, lightMetalMat);
      hdl.position.set(0, 0.22 + d * 0.135, 0.31);
      blueCabinet.add(drw, hdl);
    }
    const bottle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.05, 0.22, 10)), redMat);
    bottle.position.set(-0.34, 1.2, 0.05);
    blueCabinet.add(bottle);
    scene.add(blueCabinet);

    // Wall electrical/telemetry junction boxes with thick draped black floor cables
    const jBoxGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.26, 0.22));
    for (const [jz, floorTargetZ] of [
      [-0.78, -0.95],
      [-0.25, -0.35],
    ] as const) {
      const jBox = new THREE.Mesh(jBoxGeo, steelMat);
      jBox.position.set(4.16, 1.65, jz);
      scene.add(jBox);

      const cableCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(4.12, 1.54, jz),
        new THREE.Vector3(3.96, 0.72, jz + 0.08),
        new THREE.Vector3(3.72, 0.035, floorTargetZ),
        new THREE.Vector3(2.95, 0.03, floorTargetZ - 0.18),
      ]);
      const cableGeo = trackGeo(new THREE.TubeGeometry(cableCurve, 22, 0.02, 6, false));
      scene.add(new THREE.Mesh(cableGeo, hoseMat));
    }

    // Secondary right workbench visible near the open right side bay
    const sideBench = new THREE.Group();
    sideBench.position.set(3.75, 0, 0.95);
    const sbBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.92, 1.38)), slateMat);
    sbBody.position.y = 0.46;
    sbBody.castShadow = !isSoftwareGl;
    const sbTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.66, 0.06, 1.44)), lightMetalMat);
    sbTop.position.y = 0.95;
    sideBench.add(sbBody, sbTop);
    scene.add(sideBench);

    // 5. Foreground Right-Edge Spare Front Wing Stand & Wheel Trolley (framing right edge only)
    const spareWing = new THREE.Group();
    spareWing.position.set(3.05, 0, 1.95);
    spareWing.rotation.y = -0.52;
    const standRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.88, 0.04, 0.56)), lightMetalMat);
    standRail.position.y = 0.22;
    const noseStub = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.12, 0.65)), redMat);
    noseStub.position.set(0, 0.3, 0.05);
    const wingFlap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.12, 0.04, 0.32)), darkMetalMat);
    wingFlap.position.set(0, 0.25, 0.26);
    const endPlateL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.24, 0.38)), slateMat);
    endPlateL.position.set(-0.56, 0.32, 0.26);
    const endPlateR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.24, 0.38)), slateMat);
    endPlateR.position.set(0.56, 0.32, 0.26);
    spareWing.add(standRail, noseStub, wingFlap, endPlateL, endPlateR);
    scene.add(spareWing);

    const fgWheel = new THREE.Group();
    fgWheel.position.set(3.55, 0.36, 2.75);
    fgWheel.rotation.y = -0.35;
    const fgTire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.34, 20)), darkRubberMat);
    fgTire.rotation.z = Math.PI / 2;
    fgTire.castShadow = !isSoftwareGl;
    const fgRim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.21, 0.21, 0.35, 16)), darkMetalMat);
    fgRim.rotation.z = Math.PI / 2;
    const fgStripe = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.26, 0.018, 6, 20)), yellowStripeMat);
    fgStripe.rotation.y = Math.PI / 2;
    fgStripe.position.x = -0.17;
    fgWheel.add(fgTire, fgRim, fgStripe);
    scene.add(fgWheel);

    // Hero F1 Car centered inside the red/white floor pit box (with safe fallback car if active team asset fails)
    const shadowTex = trackTex(createContactShadowTexture());
    let carRig: CarRig;
    try {
      carRig = createF1CarRig(
        teamRef.current,
        driverRef.current,
        shadowTex,
        !isSoftwareGl,
        false,
        tireCompoundRef.current,
        haloEnabledRef.current,
        mirrorsEnabledRef.current
      );
    } catch (carErr) {
      console.warn('Garage active car rig failed, using fallback car:', carErr);
      const fallbackTeam = DEFAULT_TEAMS[0];
      const fallbackDriver = fallbackTeam.drivers[0];
      carRig = createF1CarRig(
        fallbackTeam,
        fallbackDriver,
        shadowTex,
        !isSoftwareGl,
        false,
        'medium',
        true,
        true
      );
    }
    carRig.root.position.set(0, 0, 0.22);
    carRig.root.rotation.y = currentYawRef.current;
    scene.add(carRig.root);
    carRigRef.current = carRig;
    setF1RainLightLit(false);

    const rebuildGarageEnvAndLights = () => {
      try {
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.88;
        const oldEnv = envTex;
        envTex = applyRoomEnvironment(scene, renderer);
        scene.environmentIntensity = 0.38;
        if (oldEnv && oldEnv !== envTex) {
          oldEnv.dispose();
        }
        hemi.intensity = 0.56;
        keyLight.intensity = 1.32;
        bayDaylight.intensity = 0.52;
        frontFillLight.intensity = 0.28;
        const wantShadows = !isSoftwareGl && (graphicsRef.current?.shadowsEnabled ?? true);
        renderer.shadowMap.enabled = wantShadows;
        renderer.shadowMap.autoUpdate = wantShadows;
        keyLight.castShadow = wantShadows;
        if (wantShadows) {
          keyLight.shadow.needsUpdate = true;
        }
      } catch (err) {
        console.warn('Garage environment restore warning:', err);
      }
    };

    const reuploadAllGarageTextures = (forceRebuildEnv = false) => {
      if (disposed || contextLost) return;
      if (forceRebuildEnv || !scene.environment) {
        rebuildGarageEnvAndLights();
      }
      for (let i = 0; i < disposeTexs.length; i++) {
        disposeTexs[i].needsUpdate = true;
      }
      markAllLiveryTexturesDirty();
      markSharedCarTexturesDirty();
      const ready =
        carRigRef.current?.refreshTextures(teamRef.current, driverRef.current) ?? true;
      if (!isSoftwareGl && forceRebuildEnv) {
        try {
          renderer.compile(scene, camera);
        } catch (err) {
          console.warn('Garage shader recompile warning:', err);
        }
      }
      if (!ready && retryTimerId === null && !disposed) {
        retryTimerId = window.setTimeout(() => {
          retryTimerId = null;
          if (disposed || contextLost) return;
          markAllLiveryTexturesDirty();
          markSharedCarTexturesDirty();
          carRigRef.current?.refreshTextures(teamRef.current, driverRef.current);
          if (!pausedRef.current) {
            resumeLoopRef.current?.();
          }
        }, 250);
      }
    };

    reuploadAllGarageTexturesFn = reuploadAllGarageTextures;
    refreshGarageRef.current = (forceRebuildEnv = false) => {
      if (disposed || contextLost) return;
      if (!pausedRef.current) {
        resumeLoopRef.current?.();
      }
      window.setTimeout(() => {
        if (disposed || contextLost || pausedRef.current) return;
        reuploadAllGarageTextures(forceRebuildEnv);
      }, 0);
    };

    const onVisibilityChange = () => {
      if (!document.hidden && !disposed && !pausedRef.current && !contextLost) {
        reuploadAllGarageTextures(false);
        resumeLoopRef.current?.();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    // Guarantee crisp racing numbers and text decals once webfonts settle
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready
        .then(() => {
          if (disposed) return;
          rebuildSharedNumberTextures();
          rebuildLiveryTextTextures();
          if (!contextLost) {
            carRigRef.current?.refreshTextures(teamRef.current, driverRef.current);
            if (idleAfterWarmupRef.current) {
              try {
                carRig.root.updateMatrixWorld(true);
                camera.updateMatrixWorld(true);
                renderer.render(scene, camera);
              } catch {
                // ignore warmup font refresh render error
              }
            } else if (!pausedRef.current) {
              resumeLoopRef.current?.();
            }
          }
        })
        .catch(() => {
          // ignore font readiness rejections
        });
    }

    // Retry once automatically if initial car mount didn't have ready livery/number canvases
    if (!carRig.hasReadyTextures() && retryTimerId === null) {
      retryTimerId = window.setTimeout(() => {
        retryTimerId = null;
        if (disposed || contextLost) return;
        reuploadAllGarageTextures(false);
      }, 250);
    }

    if (!isSoftwareGl) {
      try {
        renderer.compile(scene, camera);
      } catch (err) {
        console.warn('Garage shader compile warning:', err);
      }
    }

    const handleResize = () => {
      if (!container) return;
      const fallbackW = isCssRotatedRef.current ? window.innerHeight : window.innerWidth;
      const fallbackH = isCssRotatedRef.current ? window.innerWidth : window.innerHeight;
      const w = container.clientWidth || fallbackW;
      const h = container.clientHeight || fallbackH;
      if (w <= 0 || h <= 0) return;
      const wantPr = resolveTargetPixelRatio(
        isSoftwareGl,
        window.innerWidth <= 900,
        graphicsRef.current?.resolutionScale ?? 'normal'
      );
      if (Math.abs(renderer.getPixelRatio() - wantPr) > 0.01) {
        renderer.setPixelRatio(wantPr);
      }
      applyCameraFraming(w, h);
      renderer.setSize(w, h);
    };
    refitFramingRef.current = handleResize;
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);

    // Interactive direct 3D livery manipulation + free camera orbit + pinch/wheel zoom
    const dom = renderer.domElement;
    dom.style.touchAction = 'none';
    const activePointers = new Map<number, { x: number; y: number; lx: number; ly: number }>();
    let prevPinchDist: number | null = null;
    let prevPinchAngle: number | null = null;

    const raycaster = new THREE.Raycaster();
    const ndcTmp = new THREE.Vector2();
    const localPtTmp = new THREE.Vector3();
    const localNrmTmp = new THREE.Vector3();
    const normMatTmp = new THREE.Matrix3();
    const worldPtTmp = new THREE.Vector3();
    const worldNrmTmp = new THREE.Vector3();
    const rayDirTmp = new THREE.Vector3();
    const planeTmp = new THREE.Plane();
    const planeHitTmp = new THREE.Vector3();
    const projTmp = new THREE.Vector3();
    const cornerWorldTmp = [
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
    ];
    const centerWorldTmp = new THREE.Vector3();
    const uAxisTmp = new THREE.Vector3();
    const vAxisTmp = new THREE.Vector3();
    const surfaceRay = new THREE.Raycaster();

    const camRightTmp = new THREE.Vector3();
    const camUpTmp = new THREE.Vector3();
    const shortestAngleDelta = (target: number, current: number) => {
      let d = (target - current) % (Math.PI * 2);
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      return d;
    };

    type GestureMode =
      | 'idle'
      | 'orbit'
      | 'pan'
      | 'move'
      | 'scale'
      | 'scale_x'
      | 'scale_y'
      | 'rotate'
      | 'pinch_decal'
      | 'pinch_orbit';
    let gestureMode: GestureMode = 'idle';
    let activeLayerId: string | null = null;
    let dragZone: LiveryZone = 'right';
    let dragIsMirror = false;
    let grabOffsetU = 0;
    let grabOffsetV = 0;
    let lastValidLocalHit = new THREE.Vector3(0, 0.45, 0);
    let lastValidLocalNrm = new THREE.Vector3(0, 1, 0);
    let startCenterX = 0;
    let startCenterY = 0;
    let startDist = 1;
    let startAxisDist = 1;
    let startAxisDirX = 1;
    let startAxisDirY = 0;
    let startAngle = 0;
    let startScale = 0.5;
    let startScaleX = 1;
    let startScaleY = 1;
    let startUseIndep = false;
    let startRotation = 0;
    let lastRotSnapped = false;
    let dragCoalesceKey = '';
    let dragDirty = false;
    let dragMovedAny = false;
    let cachedGizmo: {
      visible: boolean;
      layerId: string | null;
      isMirror: boolean;
      cx: number;
      cy: number;
      handleCx: number;
      handleCy: number;
      rotX: number;
      rotY: number;
      corners: Array<{ x: number; y: number }>;
      handleCorners: Array<{ x: number; y: number }>;
      // Edge midpoints: 0=Top (Y), 1=Right (X), 2=Bottom (Y), 3=Left (X)
      edges: Array<{ x: number; y: number }>;
      handleEdges: Array<{ x: number; y: number }>;
    } = {
      visible: false,
      layerId: null,
      isMirror: false,
      cx: 0,
      cy: 0,
      handleCx: 0,
      handleCy: 0,
      rotX: 0,
      rotY: 0,
      corners: [
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 0, y: 0 },
      ],
      handleCorners: [
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 0, y: 0 },
      ],
      edges: [
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 0, y: 0 },
      ],
      handleEdges: [
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 0, y: 0 },
      ],
    };

    const isObjVisible = (obj: THREE.Object3D | null): boolean => {
      let cur = obj;
      while (cur) {
        if (!cur.visible) return false;
        cur = cur.parent;
      }
      return true;
    };

    const getVisiblePaintableMeshes = (): THREE.Mesh[] =>
      carRig.paintableMeshes.filter(isObjVisible);

    const hideGizmo = () => {
      cachedGizmo.visible = false;
      const svg = gizmoSvgRef.current;
      if (svg && svg.style.display !== 'none') {
        svg.style.display = 'none';
      }
    };

    const getPointerCoords = (e: PointerEvent) => {
      const rect = dom.getBoundingClientRect();
      const x = isCssRotatedRef.current ? e.clientY : e.clientX;
      const y = isCssRotatedRef.current ? -e.clientX : e.clientY;
      const lx = isCssRotatedRef.current ? e.clientY - rect.top : e.clientX - rect.left;
      const ly = isCssRotatedRef.current ? rect.right - e.clientX : e.clientY - rect.top;
      return { x, y, lx, ly };
    };

    const getPinchMetrics = () => {
      const pts = Array.from(activePointers.values());
      if (pts.length < 2) return null;
      const dx = pts[1].lx - pts[0].lx;
      const dy = pts[1].ly - pts[0].ly;
      return {
        dist: Math.hypot(dx, dy),
        angle: Math.atan2(dy, dx),
        midX: (pts[0].lx + pts[1].lx) * 0.5,
        midY: (pts[0].ly + pts[1].ly) * 0.5,
      };
    };
    let prevPinchMidX: number | null = null;
    let prevPinchMidY: number | null = null;

    const isPointInQuad = (px: number, py: number, q: Array<{ x: number; y: number }>) => {
      let pos = 0;
      let neg = 0;
      for (let i = 0; i < 4; i++) {
        const a = q[i];
        const b = q[(i + 1) % 4];
        const cross = (b.x - a.x) * (py - a.y) - (b.y - a.y) * (px - a.x);
        if (cross >= 0) pos++;
        if (cross <= 0) neg++;
      }
      return pos === 4 || neg === 4;
    };

    const raycastExteriorCarNdc = (ndcX: number, ndcY: number) => {
      ndcTmp.set(ndcX, ndcY);
      raycaster.setFromCamera(ndcTmp, camera);
      const targets = getVisiblePaintableMeshes();
      if (targets.length === 0) return null;
      let hits: THREE.Intersection[] = [];
      try {
        hits = raycaster.intersectObjects(targets, false);
      } catch {
        return null;
      }
      for (let i = 0; i < hits.length; i++) {
        const hit = hits[i];
        const mesh = hit.object as THREE.Mesh;
        const face = hit.face;
        if (!face || !mesh.geometry) continue;
        const maskAttr = mesh.geometry.getAttribute('aLiveryMask');
        if (maskAttr && maskAttr.getX(face.a) < 0.5) continue;
        localPtTmp.copy(hit.point);
        carRig.root.worldToLocal(localPtTmp);
        normMatTmp.getNormalMatrix(mesh.matrixWorld).invert();
        localNrmTmp.copy(face.normal).normalize();
        if (isInsideCockpitTubLocal(localPtTmp, localNrmTmp)) continue;
        return { localPt: localPtTmp.clone(), localNrm: localNrmTmp.clone() };
      }
      return null;
    };

    const raycastExteriorCar = (lx: number, ly: number) => {
      const cw = dom.clientWidth || 1;
      const ch = dom.clientHeight || 1;
      return raycastExteriorCarNdc((lx / cw) * 2 - 1, -(ly / ch) * 2 + 1);
    };

    const resolvePlacementForCamera = (): CameraPlacementTarget => {
      carRig.root.updateMatrixWorld(true);
      camera.updateMatrixWorld(true);
      const cw = dom.clientWidth || 800;
      const ch = dom.clientHeight || 450;
      const safe = getSafeViewportRect(cw, ch);
      const safeCenterNdcX = ((safe.left + (cw - safe.left - safe.right) * 0.5) / cw) * 2 - 1;
      const safeCenterNdcY = -((safe.top + (ch - safe.top - safe.bottom) * 0.5) / ch) * 2 + 1;
      // Sample exact visual center of orbitTarget if inside safe rect, else center of safe rect
      projTmp.copy(orbitTarget).project(camera);
      const rawCx = Number.isFinite(projTmp.x) ? projTmp.x : safeCenterNdcX;
      const rawCy = Number.isFinite(projTmp.y) ? projTmp.y : safeCenterNdcY;
      const cx = Math.abs(rawCx - safeCenterNdcX) < 0.35 ? rawCx : safeCenterNdcX;
      const cy = Math.abs(rawCy - safeCenterNdcY) < 0.35 ? rawCy : safeCenterNdcY;
      const samples: ReadonlyArray<[number, number]> = [
        [cx, cy],
        [cx, cy + 0.08],
        [cx, cy - 0.08],
        [cx + 0.08, cy],
        [cx - 0.08, cy],
        [cx, cy + 0.16],
        [cx, cy - 0.16],
      ];
      for (let i = 0; i < samples.length; i++) {
        const hit = raycastExteriorCarNdc(samples[i][0], samples[i][1]);
        if (!hit) continue;
        const proj = projectLocalHitToLiveryZone(hit.localPt, hit.localNrm, null);
        if (!proj) continue;
        let y = Math.max(0.05, Math.min(0.95, proj.v));
        if (proj.zone === 'top' && snapCenterEnabledRef.current && Math.abs(y - 0.5) < 0.055) {
          y = 0.5;
        }
        return {
          zone: proj.zone,
          x: Math.round(Math.max(0.05, Math.min(0.95, proj.u)) * 1000) / 1000,
          y: Math.round(y * 1000) / 1000,
        };
      }

      // Camera-direction fallback when center rays miss car silhouette
      const invCar = new THREE.Matrix4().copy(carRig.root.matrixWorld).invert();
      const camLocal = camera.position.clone().applyMatrix4(invCar);
      camLocal.y -= 0.44;
      const ax = Math.abs(camLocal.x);
      const ay = Math.abs(camLocal.y);
      const az = Math.abs(camLocal.z);
      if (ay >= ax && ay >= az && camLocal.y > 0) {
        return { zone: 'top', x: 0.088, y: 0.5 };
      }
      if (ax >= az) {
        return camLocal.x >= 0
          ? { zone: 'right', x: 0.48, y: 0.7 }
          : { zone: 'left', x: 0.52, y: 0.7 };
      }
      return camLocal.z <= 0
        ? { zone: 'front', x: 0.5, y: 0.72 }
        : { zone: 'rear', x: 0.5, y: 0.58 };
    };
    onRegisterPlacementResolverRef.current?.(resolvePlacementForCamera);

    const snapZoneUvToLocalSurface = (zone: LiveryZone, u: number, v: number) => {
      const axes = zoneUvToLocalAxes(zone, u, v);
      const carMat = carRig.root.matrixWorld;
      const invMat = new THREE.Matrix4().copy(carMat).invert();
      worldPtTmp.copy(axes.rayOrigin).applyMatrix4(carMat);
      rayDirTmp.copy(axes.rayDir).transformDirection(carMat).normalize();
      surfaceRay.set(worldPtTmp, rayDirTmp);
      surfaceRay.near = 0.01;
      surfaceRay.far = 5.5;
      try {
        const hits = surfaceRay.intersectObjects(getVisiblePaintableMeshes(), false);
        for (let i = 0; i < hits.length; i++) {
          const hit = hits[i];
          const face = hit.face;
          const mesh = hit.object as THREE.Mesh;
          if (!face) continue;
          const maskAttr = mesh.geometry.getAttribute('aLiveryMask');
          if (maskAttr && maskAttr.getX(face.a) < 0.5) continue;
          localPtTmp.copy(hit.point).applyMatrix4(invMat);
          localNrmTmp.copy(face.normal).normalize();
          if (isInsideCockpitTubLocal(localPtTmp, localNrmTmp)) continue;
          if (localNrmTmp.dot(axes.normal) < 0.15) continue;
          return {
            pos: localPtTmp.clone().addScaledVector(localNrmTmp, 0.012),
            right: axes.right,
            down: axes.down,
            normal: axes.normal,
          };
        }
      } catch {
        // Fallback smoothly to analytical anchor
      }
      return {
        pos: axes.anchor.clone().addScaledVector(axes.normal, 0.012),
        right: axes.right,
        down: axes.down,
        normal: axes.normal,
      };
    };

    const getLayerWorldFocusInfo = (layer: LiveryLayer) => {
      carRig.root.updateMatrixWorld(true);
      const carMat = carRig.root.matrixWorld;
      const primaryAxes = zoneUvToLocalAxes(layer.zone, layer.x, layer.y);
      const primaryNrm = primaryAxes.normal.clone().transformDirection(carMat).normalize();
      const primaryWorld = snapZoneUvToLocalSurface(layer.zone, layer.x, layer.y).pos.applyMatrix4(
        carMat
      );
      const camDirPrimary = camera.position.clone().sub(primaryWorld).normalize();
      if (layer.mirror && primaryNrm.dot(camDirPrimary) < 0.05) {
        const mPose = getLayerMirrorPose(layer);
        const mirrorAxes = zoneUvToLocalAxes(mPose.zone, mPose.u, mPose.v);
        const mirrorNrm = mirrorAxes.normal.clone().transformDirection(carMat).normalize();
        const mirrorWorld = snapZoneUvToLocalSurface(mPose.zone, mPose.u, mPose.v).pos.applyMatrix4(
          carMat
        );
        const camDirMirror = camera.position.clone().sub(mirrorWorld).normalize();
        if (mirrorNrm.dot(camDirMirror) >= primaryNrm.dot(camDirPrimary)) {
          return { worldPos: mirrorWorld, worldNrm: mirrorNrm, zone: mPose.zone };
        }
      }
      return { worldPos: primaryWorld, worldNrm: primaryNrm, zone: layer.zone };
    };

    const focusLayerSmoothly = (layerId: string) => {
      if (!liveryEditorActiveRef.current) return;
      const layers = teamRef.current.liveryLayers ?? [];
      const layer = layers.find((l) => l.id === layerId);
      if (!layer || isLockedNoseTipLayer(layer)) return;
      const info = getLayerWorldFocusInfo(layer);
      const clamped = clampOrbitTarget(info.worldPos.x, info.worldPos.y, info.worldPos.z);
      const camDir = camera.position.clone().sub(info.worldPos).normalize();
      const facingDot = info.worldNrm.dot(camDir);

      // Check if layer is already comfortably inside the safe rect & facing camera
      const cw = dom.clientWidth || 800;
      const ch = dom.clientHeight || 450;
      const safe = getSafeViewportRect(cw, ch);
      projTmp.copy(info.worldPos).project(camera);
      const sx = (projTmp.x * 0.5 + 0.5) * cw;
      const sy = (-projTmp.y * 0.5 + 0.5) * ch;
      const padX = Math.max(36, (cw - safe.left - safe.right) * 0.14);
      const padY = Math.max(32, (ch - safe.top - safe.bottom) * 0.14);
      const inInnerSafe =
        projTmp.z >= -1 &&
        projTmp.z <= 1 &&
        sx >= safe.left + padX &&
        sx <= cw - safe.right - padX &&
        sy >= safe.top + padY &&
        sy <= ch - safe.bottom - padY;

      // Always glide smoothly if facing away or outside comfortable inner safe rect
      if (facingDot < 0.25 || !inInnerSafe) {
        orbitDesiredTargetXRef.current = clamped.x;
        orbitDesiredTargetYRef.current = clamped.y;
        orbitDesiredTargetZRef.current = clamped.z;
        isSmoothCameraMoveRef.current = true;
      }
      if (facingDot < 0.18) {
        const targetTheta = Math.atan2(info.worldNrm.x, info.worldNrm.z);
        orbitTargetThetaRef.current =
          orbitTargetThetaRef.current + shortestAngleDelta(targetTheta, orbitTargetThetaRef.current);
        const horiz = Math.hypot(info.worldNrm.x, info.worldNrm.z);
        const idealPhi = THREE.MathUtils.clamp(
          Math.atan2(horiz, Math.max(0.05, info.worldNrm.y)) * 0.72 + 0.32,
          MIN_ORBIT_PHI,
          1.34
        );
        if (info.zone === 'top') {
          orbitTargetPhiRef.current = 0.28;
        } else {
          orbitTargetPhiRef.current = idealPhi;
        }
        isSmoothCameraMoveRef.current = true;
      }
      resumeLoopRef.current?.();
    };
    focusLayerFnRef.current = focusLayerSmoothly;

    const applyMirrorInverse = (
      layerZone: LiveryZone,
      hitZone: LiveryZone,
      u: number,
      v: number
    ): { zone: LiveryZone; x: number; y: number } => {
      if (hitZone === 'right') {
        return {
          zone: 'left',
          x: Math.max(0.01, Math.min(0.99, 1 - u)),
          y: Math.max(0.01, Math.min(0.99, v)),
        };
      }
      if (hitZone === 'left') {
        return {
          zone: 'right',
          x: Math.max(0.01, Math.min(0.99, 1 - u)),
          y: Math.max(0.01, Math.min(0.99, v)),
        };
      }
      if (hitZone === 'top') {
        return {
          zone: 'top',
          x: Math.max(0.01, Math.min(0.99, u)),
          y: Math.max(0.01, Math.min(0.99, 1 - v)),
        };
      }
      return {
        zone: layerZone,
        x: Math.max(0.01, Math.min(0.99, 1 - u)),
        y: Math.max(0.01, Math.min(0.99, v)),
      };
    };

    const updateGizmoOverlay = () => {
      const svg = gizmoSvgRef.current;
      if (!svg || !liveryEditorActiveRef.current) {
        hideGizmo();
        return;
      }
      const selId = selectedLayerIdRef.current;
      const layers = teamRef.current.liveryLayers ?? [];
      const layer = selId ? layers.find((l) => l.id === selId) : null;
      if (!layer || isLockedNoseTipLayer(layer) || !layer.visible || layer.opacity <= 0.01) {
        hideGizmo();
        return;
      }
      const cw = dom.clientWidth;
      const ch = dom.clientHeight;
      if (cw <= 0 || ch <= 0) {
        hideGizmo();
        return;
      }

      // If camera is looking at the mirrored side while mirror is enabled, place gizmo on the visible side
      const carMat = carRig.root.matrixWorld;
      const primaryAxes = zoneUvToLocalAxes(layer.zone, layer.x, layer.y);
      worldNrmTmp.copy(primaryAxes.normal).transformDirection(carMat).normalize();
      const camDirPrimary = new THREE.Vector3()
        .copy(camera.position)
        .sub(worldPtTmp.copy(primaryAxes.anchor).applyMatrix4(carMat))
        .normalize();
      let useMirrorGizmo = false;
      if (layer.mirror && worldNrmTmp.dot(camDirPrimary) < 0.05) {
        const mPose = getLayerMirrorPose(layer);
        const mirrorAxes = zoneUvToLocalAxes(mPose.zone, mPose.u, mPose.v);
        const mNrm = mirrorAxes.normal.clone().transformDirection(carMat).normalize();
        const camDirMirror = new THREE.Vector3()
          .copy(camera.position)
          .sub(mirrorAxes.anchor.clone().applyMatrix4(carMat))
          .normalize();
        if (mNrm.dot(camDirMirror) > 0.05) {
          useMirrorGizmo = true;
        }
      }
      if (
        gestureMode === 'move' ||
        gestureMode === 'scale' ||
        gestureMode === 'scale_x' ||
        gestureMode === 'scale_y' ||
        gestureMode === 'rotate' ||
        gestureMode === 'pinch_decal'
      ) {
        useMirrorGizmo = dragIsMirror && layer.mirror;
      }

      const pose = useMirrorGizmo
        ? getLayerMirrorPose(layer)
        : { zone: layer.zone, u: layer.x, v: layer.y, rotation: layer.rotation };

      const snapped = snapZoneUvToLocalSurface(pose.zone, pose.u, pose.v);
      const { halfRight, halfDown } = getLayerWorldHalfSize(layer, pose.zone);
      const rad = (pose.rotation * Math.PI) / 180;
      const cosR = Math.cos(rad);
      const sinR = Math.sin(rad);

      uAxisTmp
        .copy(snapped.right)
        .multiplyScalar(cosR)
        .addScaledVector(snapped.down, sinR);
      vAxisTmp
        .copy(snapped.right)
        .multiplyScalar(-sinR)
        .addScaledVector(snapped.down, cosR);

      centerWorldTmp.copy(snapped.pos).applyMatrix4(carMat);
      projTmp.copy(centerWorldTmp).project(camera);
      if (!Number.isFinite(projTmp.x) || !Number.isFinite(projTmp.y) || projTmp.z > 1 || projTmp.z < -1) {
        hideGizmo();
        return;
      }
      const cx = (projTmp.x * 0.5 + 0.5) * cw;
      const cy = (-projTmp.y * 0.5 + 0.5) * ch;

      // Safe visible handle region (right of sidebar, below header, above bottom view bar)
      const safe = getSafeViewportRect(cw, ch);
      const handleMinX = Math.min(cw - 24, safe.left + 16);
      const handleMaxX = Math.max(handleMinX + 8, cw - safe.right - 16);
      const handleMinY = Math.min(ch - 24, safe.top + 16);
      const handleMaxY = Math.max(handleMinY + 8, ch - safe.bottom - 16);
      const clampPt = (px: number, py: number) => ({
        x: THREE.MathUtils.clamp(px, handleMinX, handleMaxX),
        y: THREE.MathUtils.clamp(py, handleMinY, handleMaxY),
      });

      // Project 4 corners: TL, TR, BR, BL
      const signs: ReadonlyArray<[number, number]> = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ];
      const screenCorners: Array<{ x: number; y: number }> = [];
      for (let i = 0; i < 4; i++) {
        const [su, sv] = signs[i];
        cornerWorldTmp[i]
          .copy(snapped.pos)
          .addScaledVector(uAxisTmp, su * halfRight)
          .addScaledVector(vAxisTmp, sv * halfDown)
          .applyMatrix4(carMat);
        projTmp.copy(cornerWorldTmp[i]).project(camera);
        if (!Number.isFinite(projTmp.x) || !Number.isFinite(projTmp.y)) {
          hideGizmo();
          return;
        }
        screenCorners.push({
          x: (projTmp.x * 0.5 + 0.5) * cw,
          y: (-projTmp.y * 0.5 + 0.5) * ch,
        });
      }

      // Compute 4 edge midpoints: 0=Top (Y), 1=Right (X), 2=Bottom (Y), 3=Left (X)
      const screenEdges: Array<{ x: number; y: number }> = [
        {
          x: (screenCorners[0].x + screenCorners[1].x) * 0.5,
          y: (screenCorners[0].y + screenCorners[1].y) * 0.5,
        },
        {
          x: (screenCorners[1].x + screenCorners[2].x) * 0.5,
          y: (screenCorners[1].y + screenCorners[2].y) * 0.5,
        },
        {
          x: (screenCorners[2].x + screenCorners[3].x) * 0.5,
          y: (screenCorners[2].y + screenCorners[3].y) * 0.5,
        },
        {
          x: (screenCorners[3].x + screenCorners[0].x) * 0.5,
          y: (screenCorners[3].y + screenCorners[0].y) * 0.5,
        },
      ];

      const handleCenter = clampPt(cx, cy);
      const handleCorners = screenCorners.map((c) => clampPt(c.x, c.y));
      const handleEdges = screenEdges.map((e) => clampPt(e.x, e.y));

      // Compute rotate handle 30px outward from top edge midpoint, clamped inside safe rect
      const topMidX = handleEdges[0].x;
      const topMidY = handleEdges[0].y;
      let outX = screenEdges[0].x - cx;
      let outY = screenEdges[0].y - cy;
      const outLen = Math.hypot(outX, outY);
      if (outLen < 1) {
        outX = 0;
        outY = -1;
      } else {
        outX /= outLen;
        outY /= outLen;
      }
      let rotPt = clampPt(topMidX + outX * 30, topMidY + outY * 30);
      // If clamped handle collapses right onto top edge (e.g. near top border), nudge inward cleanly
      if (Math.hypot(rotPt.x - topMidX, rotPt.y - topMidY) < 12) {
        rotPt = clampPt(topMidX - outX * 26, topMidY - outY * 26);
      }

      cachedGizmo = {
        visible: true,
        layerId: layer.id,
        isMirror: useMirrorGizmo,
        cx,
        cy,
        handleCx: handleCenter.x,
        handleCy: handleCenter.y,
        rotX: rotPt.x,
        rotY: rotPt.y,
        corners: screenCorners,
        handleCorners,
        edges: screenEdges,
        handleEdges,
      };

      svg.style.display = 'block';
      svg.setAttribute('viewBox', `0 0 ${cw} ${ch}`);

      // Nose top centerline guide (X = 0) when editing/dragging on top zone near center
      const guideEl = centerGuideRef.current;
      if (guideEl) {
        const showGuide =
          layer.zone === 'top' &&
          (gestureMode === 'move' || Math.abs(layer.y - 0.5) < 0.08);
        if (showGuide) {
          const noseZPts = [-2.4, -2.0, -1.5, -1.0, -0.52];
          const noseYPts = [0.242, 0.358, 0.464, 0.526, 0.57];
          const polyPts: string[] = [];
          let guideValid = true;
          for (let i = 0; i < noseZPts.length; i++) {
            worldPtTmp.set(0, noseYPts[i], noseZPts[i]).applyMatrix4(carMat);
            projTmp.copy(worldPtTmp).project(camera);
            if (!Number.isFinite(projTmp.x) || !Number.isFinite(projTmp.y) || projTmp.z > 1) {
              guideValid = false;
              break;
            }
            const gx = (projTmp.x * 0.5 + 0.5) * cw;
            const gy = (-projTmp.y * 0.5 + 0.5) * ch;
            polyPts.push(`${gx.toFixed(1)},${gy.toFixed(1)}`);
          }
          if (guideValid && polyPts.length >= 2) {
            const isExactCenter = Math.abs(layer.y - 0.5) < 0.002;
            guideEl.setAttribute('points', polyPts.join(' '));
            guideEl.setAttribute('stroke', isExactCenter ? '#38bdf8' : 'rgba(255,255,255,0.65)');
            guideEl.setAttribute('stroke-width', isExactCenter ? '2' : '1.25');
            guideEl.style.display = 'inline';
          } else {
            guideEl.style.display = 'none';
          }
        } else {
          guideEl.style.display = 'none';
        }
      }

      gizmoPolyRef.current?.setAttribute(
        'points',
        handleCorners.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ')
      );
      gizmoStemRef.current?.setAttribute('x1', topMidX.toFixed(1));
      gizmoStemRef.current?.setAttribute('y1', topMidY.toFixed(1));
      gizmoStemRef.current?.setAttribute('x2', rotPt.x.toFixed(1));
      gizmoStemRef.current?.setAttribute('y2', rotPt.y.toFixed(1));
      gizmoRotCircleRef.current?.setAttribute('cx', rotPt.x.toFixed(1));
      gizmoRotCircleRef.current?.setAttribute('cy', rotPt.y.toFixed(1));
      if (gizmoRotIconRef.current) {
        gizmoRotIconRef.current.setAttribute(
          'transform',
          `translate(${rotPt.x.toFixed(1)}, ${rotPt.y.toFixed(1)})`
        );
      }
      gizmoCenterRef.current?.setAttribute('cx', handleCenter.x.toFixed(1));
      gizmoCenterRef.current?.setAttribute('cy', handleCenter.y.toFixed(1));
      for (let i = 0; i < 4; i++) {
        const el = gizmoCornerRefs.current[i];
        if (el) {
          el.setAttribute('cx', handleCorners[i].x.toFixed(1));
          el.setAttribute('cy', handleCorners[i].y.toFixed(1));
        }
        const edgeEl = gizmoEdgeRefs.current[i];
        if (edgeEl) {
          edgeEl.setAttribute('cx', handleEdges[i].x.toFixed(1));
          edgeEl.setAttribute('cy', handleEdges[i].y.toFixed(1));
        }
      }

      // Live rotation angle badge (visible during rotation / pinch-twist), clamped inside safe area
      const angleGroup = gizmoAngleGroupRef.current;
      if (angleGroup) {
        if (gestureMode === 'rotate' || gestureMode === 'pinch_decal') {
          const degStr = `${Number.isInteger(layer.rotation) ? layer.rotation.toFixed(0) : layer.rotation.toFixed(1)}°`;
          const bx = THREE.MathUtils.clamp(rotPt.x + 18, safe.left + 8, Math.max(safe.left + 8, cw - safe.right - 56));
          const by = THREE.MathUtils.clamp(rotPt.y - 11, safe.top + 8, Math.max(safe.top + 8, ch - safe.bottom - 28));
          angleGroup.setAttribute('transform', `translate(${bx.toFixed(1)}, ${by.toFixed(1)})`);
          angleGroup.style.display = 'inline';
          if (gizmoAngleTextRef.current) {
            gizmoAngleTextRef.current.textContent = degStr;
          }
          if (gizmoAngleRectRef.current) {
            gizmoAngleRectRef.current.setAttribute(
              'stroke',
              lastRotSnapped ? '#38bdf8' : 'rgba(255,255,255,0.45)'
            );
          }
        } else {
          angleGroup.style.display = 'none';
        }
      }
    };

    const applyScreenPanDelta = (dx: number, dy: number) => {
      const ch = dom.clientHeight || 450;
      const frustumH =
        2 * orbitRadiusRef.current * Math.tan(THREE.MathUtils.degToRad(camera.fov) * 0.5);
      const unitsPerPx = frustumH / ch;
      camRightTmp.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
      camUpTmp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
      const next = clampOrbitTarget(
        orbitDesiredTargetXRef.current - camRightTmp.x * dx * unitsPerPx + camUpTmp.x * dy * unitsPerPx,
        orbitDesiredTargetYRef.current - camRightTmp.y * dx * unitsPerPx + camUpTmp.y * dy * unitsPerPx,
        orbitDesiredTargetZRef.current - camRightTmp.z * dx * unitsPerPx + camUpTmp.z * dy * unitsPerPx
      );
      orbitDesiredTargetXRef.current = next.x;
      orbitDesiredTargetYRef.current = next.y;
      orbitDesiredTargetZRef.current = next.z;
      isSmoothCameraMoveRef.current = false;
    };

    const onContextMenu = (e: MouseEvent) => {
      if (liveryEditorActiveRef.current) {
        e.preventDefault();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const pt = getPointerCoords(e);
      activePointers.set(e.pointerId, pt);
      try {
        dom.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore capture errors on synthetic pointers
      }

      if (activePointers.size === 2 && liveryEditorActiveRef.current) {
        const pm = getPinchMetrics();
        prevPinchDist = pm?.dist ?? null;
        prevPinchAngle = pm?.angle ?? null;
        prevPinchMidX = pm?.midX ?? null;
        prevPinchMidY = pm?.midY ?? null;
        const layers = teamRef.current.liveryLayers ?? [];
        const selLayer = activeLayerId ? layers.find((l) => l.id === activeLayerId) : null;
        if (
          selLayer &&
          !isLockedNoseTipLayer(selLayer) &&
          (gestureMode === 'move' || gestureMode === 'scale' || gestureMode === 'rotate')
        ) {
          gestureMode = 'pinch_decal';
          startScale = selLayer.scale;
          startScaleX = selLayer.scaleX;
          startScaleY = selLayer.scaleY;
          startUseIndep = selLayer.useIndependentScale;
          startRotation = selLayer.rotation;
          dragCoalesceKey = `pinch3d:${selLayer.id}:${Date.now()}`;
        } else {
          gestureMode = 'pinch_orbit';
          isSmoothCameraMoveRef.current = false;
        }
        return;
      }

      if (activePointers.size !== 1) return;
      isDraggingRef.current = true;
      lastPointerXRef.current = pt.x;
      dragDirty = false;
      dragMovedAny = false;

      if (!liveryEditorActiveRef.current) {
        userHasRotatedRef.current = true;
        gestureMode = 'orbit';
        return;
      }

      // Dedicated Pan tool OR right/middle mouse drag OR Shift+drag -> real camera target pan
      if (
        cameraPanModeRef.current ||
        e.button === 1 ||
        e.button === 2 ||
        e.shiftKey
      ) {
        gestureMode = 'pan';
        activeLayerId = null;
        isSmoothCameraMoveRef.current = false;
        return;
      }

      const layers = teamRef.current.liveryLayers ?? [];

      // 1. Check active gizmo handles first (using clamped handle positions so edge handles remain grabbable)
      if (cachedGizmo.visible && cachedGizmo.layerId) {
        const selLayer = layers.find(
          (l) => l.id === cachedGizmo.layerId && !isLockedNoseTipLayer(l)
        );
        if (selLayer) {
          const distRot = Math.hypot(pt.lx - cachedGizmo.rotX, pt.ly - cachedGizmo.rotY);
          if (distRot <= 22) {
            gestureMode = 'rotate';
            activeLayerId = selLayer.id;
            dragIsMirror = cachedGizmo.isMirror;
            startCenterX = cachedGizmo.cx;
            startCenterY = cachedGizmo.cy;
            startAngle = Math.atan2(pt.ly - cachedGizmo.cy, pt.lx - cachedGizmo.cx);
            startRotation = selLayer.rotation;
            lastRotSnapped = false;
            dragCoalesceKey = `rot3d:${selLayer.id}:${Date.now()}`;
            return;
          }
          for (let i = 0; i < 4; i++) {
            const c = cachedGizmo.handleCorners[i];
            if (Math.hypot(pt.lx - c.x, pt.ly - c.y) <= 20) {
              gestureMode = 'scale';
              activeLayerId = selLayer.id;
              dragIsMirror = cachedGizmo.isMirror;
              startCenterX = cachedGizmo.cx;
              startCenterY = cachedGizmo.cy;
              startDist = Math.max(12, Math.hypot(pt.lx - cachedGizmo.cx, pt.ly - cachedGizmo.cy));
              startScale = selLayer.scale;
              startScaleX = selLayer.scaleX;
              startScaleY = selLayer.scaleY;
              startUseIndep = selLayer.useIndependentScale;
              dragCoalesceKey = `scale3d:${selLayer.id}:${Date.now()}`;
              return;
            }
          }
          for (let i = 0; i < 4; i++) {
            const em = cachedGizmo.handleEdges[i];
            if (Math.hypot(pt.lx - em.x, pt.ly - em.y) <= 18) {
              const rawEm = cachedGizmo.edges[i];
              const dx = rawEm.x - cachedGizmo.cx;
              const dy = rawEm.y - cachedGizmo.cy;
              const len = Math.max(10, Math.hypot(dx, dy));
              gestureMode = i === 1 || i === 3 ? 'scale_x' : 'scale_y';
              activeLayerId = selLayer.id;
              dragIsMirror = cachedGizmo.isMirror;
              startCenterX = cachedGizmo.cx;
              startCenterY = cachedGizmo.cy;
              startAxisDirX = dx / len;
              startAxisDirY = dy / len;
              startAxisDist = Math.max(
                10,
                (pt.lx - cachedGizmo.cx) * (dx / len) + (pt.ly - cachedGizmo.cy) * (dy / len)
              );
              startScaleX = selLayer.useIndependentScale ? selLayer.scaleX : selLayer.scale;
              startScaleY = selLayer.useIndependentScale ? selLayer.scaleY : selLayer.scale;
              startUseIndep = true;
              dragCoalesceKey = `scaleXY3d:${selLayer.id}:${Date.now()}`;
              return;
            }
          }
        }
      }

      // 2. Raycast exterior car bodywork for direct decal tap / drag-to-move
      const carHit = raycastExteriorCar(pt.lx, pt.ly);
      if (carHit) {
        const proj = projectLocalHitToLiveryZone(carHit.localPt, carHit.localNrm, null);
        if (proj) {
          const editableLayers = layers.filter((l) => !isLockedNoseTipLayer(l));
          const selLayer =
            selectedLayerIdRef.current && !isLockedNoseTipLayer({ id: selectedLayerIdRef.current })
              ? editableLayers.find((l) => l.id === selectedLayerIdRef.current)
              : null;
          let picked: { layer: LiveryLayer; isMirror: boolean } | null = null;
          if (selLayer) {
            const hitSel = hitTestSingleLayer(selLayer, proj.zone, proj.u, proj.v);
            if (hitSel) picked = { layer: selLayer, isMirror: hitSel.isMirror };
          }
          if (!picked) {
            picked = hitTestLayerAtZoneUv(editableLayers, proj.zone, proj.u, proj.v);
          }

          if (picked) {
            const l = picked.layer;
            const pose = picked.isMirror
              ? getLayerMirrorPose(l)
              : { zone: l.zone, u: l.x, v: l.y, rotation: l.rotation };
            if (selectedLayerIdRef.current !== l.id) {
              suppressNextFocusRef.current = true;
            }
            onSelectLayerRef.current?.(l.id);
            gestureMode = 'move';
            activeLayerId = l.id;
            dragIsMirror = picked.isMirror;
            dragZone = pose.zone;
            grabOffsetU = pose.u - proj.u;
            grabOffsetV = pose.v - proj.v;
            lastValidLocalHit.copy(carHit.localPt);
            lastValidLocalNrm.copy(carHit.localNrm);
            dragCoalesceKey = `move3d:${l.id}:${Date.now()}`;
            return;
          }
        }
      }

      // 3. Fallback: if user grabbed directly inside the projected selection quad (or clamped center handle), start moving it
      if (
        cachedGizmo.visible &&
        cachedGizmo.layerId &&
        (isPointInQuad(pt.lx, pt.ly, cachedGizmo.handleCorners) ||
          Math.hypot(pt.lx - cachedGizmo.handleCx, pt.ly - cachedGizmo.handleCy) <= 18)
      ) {
        const selLayer = layers.find((l) => l.id === cachedGizmo.layerId);
        if (selLayer) {
          const pose = cachedGizmo.isMirror
            ? getLayerMirrorPose(selLayer)
            : { zone: selLayer.zone, u: selLayer.x, v: selLayer.y, rotation: selLayer.rotation };
          gestureMode = 'move';
          activeLayerId = selLayer.id;
          dragIsMirror = cachedGizmo.isMirror;
          dragZone = pose.zone;
          grabOffsetU = 0;
          grabOffsetV = 0;
          dragCoalesceKey = `move3d:${selLayer.id}:${Date.now()}`;
          return;
        }
      }

      // 4. Empty area or background -> orbit camera freely (floor clamp stays active)
      gestureMode = 'orbit';
      activeLayerId = null;
      isSmoothCameraMoveRef.current = false;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!activePointers.has(e.pointerId)) return;
      const prev = activePointers.get(e.pointerId)!;
      const pt = getPointerCoords(e);
      activePointers.set(e.pointerId, pt);

      if (liveryEditorActiveRef.current && activePointers.size >= 2) {
        const pm = getPinchMetrics();
        if (pm) {
          if (gestureMode === 'pinch_decal' && activeLayerId) {
            if (prevPinchDist !== null && prevPinchDist > 8) {
              const factor = pm.dist / prevPinchDist;
              startScale = Math.max(0.08, Math.min(2.5, startScale * factor));
              startScaleX = Math.max(0.2, Math.min(3.0, startScaleX * factor));
              startScaleY = Math.max(0.2, Math.min(3.0, startScaleY * factor));
              let patch: Partial<LiveryLayer> = startUseIndep
                ? {
                    scaleX: Math.round(startScaleX * 100) / 100,
                    scaleY: Math.round(startScaleY * 100) / 100,
                  }
                : { scale: Math.round(startScale * 100) / 100 };
              if (prevPinchAngle !== null) {
                const dAngle = ((pm.angle - prevPinchAngle) * 180) / Math.PI;
                startRotation =
                  (((startRotation + (dragIsMirror ? -dAngle : dAngle)) % 360) + 360) % 360;
                let outRot = Math.round(startRotation * 2) / 2;
                lastRotSnapped = false;
                if (snapAngleEnabledRef.current) {
                  const nearest = Math.round(outRot / 45) * 45;
                  if (Math.abs(outRot - nearest) <= 3.5) {
                    outRot = nearest % 360;
                    lastRotSnapped = true;
                  }
                }
                patch = { ...patch, rotation: outRot };
              }
              dragMovedAny = true;
              onPatchLayerRef.current?.(activeLayerId, patch, {
                recordHistory: !dragDirty,
                coalesceKey: dragCoalesceKey,
              });
              dragDirty = true;
            }
          } else {
            // 2-finger simultaneous pinch-zoom + drag-to-pan camera target
            if (prevPinchDist !== null && prevPinchDist > 8) {
              const delta = prevPinchDist - pm.dist;
              orbitTargetRadiusRef.current = THREE.MathUtils.clamp(
                orbitTargetRadiusRef.current + delta * 0.014,
                MIN_ORBIT_RADIUS,
                MAX_ORBIT_RADIUS
              );
            }
            if (prevPinchMidX !== null && prevPinchMidY !== null) {
              applyScreenPanDelta(pm.midX - prevPinchMidX, pm.midY - prevPinchMidY);
            }
          }
        }
        prevPinchDist = pm?.dist ?? null;
        prevPinchAngle = pm?.angle ?? null;
        prevPinchMidX = pm?.midX ?? null;
        prevPinchMidY = pm?.midY ?? null;
        return;
      }

      if (!isDraggingRef.current || activePointers.size !== 1) return;
      const dx = pt.x - prev.x;
      const dy = pt.y - prev.y;
      lastPointerXRef.current = pt.x;

      if (!liveryEditorActiveRef.current) {
        dragTargetYawRef.current += dx * 0.01;
        return;
      }

      if (gestureMode === 'pan') {
        applyScreenPanDelta(dx, dy);
        return;
      }

      if (gestureMode === 'orbit') {
        orbitTargetThetaRef.current -= dx * 0.0078;
        orbitTargetPhiRef.current = THREE.MathUtils.clamp(
          orbitTargetPhiRef.current - dy * 0.0068,
          MIN_ORBIT_PHI,
          MAX_ORBIT_PHI
        );
        return;
      }

      if (!activeLayerId) return;
      const layers = teamRef.current.liveryLayers ?? [];
      const layer = layers.find((l) => l.id === activeLayerId);
      if (!layer) return;

      if (gestureMode === 'scale') {
        const curDist = Math.max(8, Math.hypot(pt.lx - startCenterX, pt.ly - startCenterY));
        const ratio = curDist / startDist;
        const patch: Partial<LiveryLayer> = startUseIndep
          ? {
              scaleX: Math.round(Math.max(0.2, Math.min(3.0, startScaleX * ratio)) * 100) / 100,
              scaleY: Math.round(Math.max(0.2, Math.min(3.0, startScaleY * ratio)) * 100) / 100,
            }
          : {
              scale: Math.round(Math.max(0.08, Math.min(2.5, startScale * ratio)) * 100) / 100,
            };
        dragMovedAny = true;
        onPatchLayerRef.current?.(activeLayerId, patch, {
          recordHistory: !dragDirty,
          coalesceKey: dragCoalesceKey,
        });
        dragDirty = true;
        return;
      }

      if (gestureMode === 'scale_x' || gestureMode === 'scale_y') {
        const projDist = Math.max(
          8,
          (pt.lx - startCenterX) * startAxisDirX + (pt.ly - startCenterY) * startAxisDirY
        );
        const ratio = projDist / startAxisDist;
        const patch: Partial<LiveryLayer> =
          gestureMode === 'scale_x'
            ? {
                useIndependentScale: true,
                scaleX: Math.round(Math.max(0.2, Math.min(3.0, startScaleX * ratio)) * 100) / 100,
                scaleY: Math.round(Math.max(0.2, Math.min(3.0, startScaleY)) * 100) / 100,
              }
            : {
                useIndependentScale: true,
                scaleX: Math.round(Math.max(0.2, Math.min(3.0, startScaleX)) * 100) / 100,
                scaleY: Math.round(Math.max(0.2, Math.min(3.0, startScaleY * ratio)) * 100) / 100,
              };
        dragMovedAny = true;
        onPatchLayerRef.current?.(activeLayerId, patch, {
          recordHistory: !dragDirty,
          coalesceKey: dragCoalesceKey,
        });
        dragDirty = true;
        return;
      }

      if (gestureMode === 'rotate') {
        const curAngle = Math.atan2(pt.ly - startCenterY, pt.lx - startCenterX);
        const deltaDeg = ((curAngle - startAngle) * 180) / Math.PI;
        const rawRot =
          (((startRotation + (dragIsMirror ? -deltaDeg : deltaDeg)) % 360) + 360) % 360;
        let outRot = Math.round(rawRot * 2) / 2;
        lastRotSnapped = false;
        if (snapAngleEnabledRef.current) {
          const nearest = Math.round(outRot / 45) * 45;
          if (Math.abs(outRot - nearest) <= 3.5) {
            outRot = nearest % 360;
            lastRotSnapped = true;
          }
        }
        dragMovedAny = true;
        onPatchLayerRef.current?.(
          activeLayerId,
          { rotation: outRot },
          { recordHistory: !dragDirty, coalesceKey: dragCoalesceKey }
        );
        dragDirty = true;
        return;
      }

      if (gestureMode === 'move') {
        const carHit = raycastExteriorCar(pt.lx, pt.ly);
        let nextZone = dragZone;
        let targetU = layer.x;
        let targetV = layer.y;

        if (carHit) {
          const proj = projectLocalHitToLiveryZone(carHit.localPt, carHit.localNrm, dragZone);
          if (proj) {
            nextZone = proj.zone;
            dragZone = proj.zone;
            targetU = proj.u + grabOffsetU;
            targetV = proj.v + grabOffsetV;
            lastValidLocalHit.copy(carHit.localPt);
            lastValidLocalNrm.copy(carHit.localNrm);
          }
        } else {
          // Smooth plane fallback when dragging slightly off the car silhouette
          const cw = dom.clientWidth || 1;
          const ch = dom.clientHeight || 1;
          ndcTmp.set((pt.lx / cw) * 2 - 1, -(pt.ly / ch) * 2 + 1);
          raycaster.setFromCamera(ndcTmp, camera);
          const carMat = carRig.root.matrixWorld;
          const invMat = new THREE.Matrix4().copy(carMat).invert();
          worldPtTmp.copy(lastValidLocalHit).applyMatrix4(carMat);
          worldNrmTmp.copy(lastValidLocalNrm).transformDirection(carMat).normalize();
          planeTmp.setFromNormalAndCoplanarPoint(worldNrmTmp, worldPtTmp);
          if (raycaster.ray.intersectPlane(planeTmp, planeHitTmp)) {
            localPtTmp.copy(planeHitTmp).applyMatrix4(invMat);
            const fallbackProj = projectLocalHitToLiveryZone(
              localPtTmp,
              lastValidLocalNrm,
              dragZone
            );
            if (fallbackProj) {
              targetU = fallbackProj.u + grabOffsetU;
              targetV = fallbackProj.v + grabOffsetV;
            }
          }
        }

        const clampedU = Math.max(0.01, Math.min(0.99, targetU));
        let clampedV = Math.max(0.01, Math.min(0.99, targetV));
        // Magnetic snap to exact nose/car centerline (X = 0 -> v = 0.5) on top surface
        if (nextZone === 'top' && snapCenterEnabledRef.current && Math.abs(clampedV - 0.5) < 0.028) {
          clampedV = 0.5;
        }
        let patch: Partial<LiveryLayer>;
        if (dragIsMirror && layer.mirror) {
          const inv = applyMirrorInverse(layer.zone, nextZone, clampedU, clampedV);
          patch = {
            zone: inv.zone,
            x: Math.round(inv.x * 1000) / 1000,
            y: Math.round(inv.y * 1000) / 1000,
          };
        } else {
          patch = {
            zone: nextZone,
            x: Math.round(clampedU * 1000) / 1000,
            y: Math.round(clampedV * 1000) / 1000,
          };
        }
        if (
          Math.abs((patch.x ?? layer.x) - layer.x) > 0.001 ||
          Math.abs((patch.y ?? layer.y) - layer.y) > 0.001 ||
          patch.zone !== layer.zone
        ) {
          dragMovedAny = true;
          onPatchLayerRef.current?.(activeLayerId, patch, {
            recordHistory: !dragDirty,
            coalesceKey: dragCoalesceKey,
          });
          dragDirty = true;
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) {
        prevPinchDist = null;
        prevPinchAngle = null;
        prevPinchMidX = null;
        prevPinchMidY = null;
      }
      if (activePointers.size === 0) {
        const finishedMode = gestureMode;
        const finishedLayerId = activeLayerId;
        isDraggingRef.current = false;
        gestureMode = 'idle';
        activeLayerId = null;
        dragDirty = false;
        if (dragMovedAny) {
          dragMovedAny = false;
          // After moving a layer, gently reframe target only if released outside safe area
          if (finishedMode === 'move' && finishedLayerId && liveryEditorActiveRef.current) {
            const layers = teamRef.current.liveryLayers ?? [];
            const l = layers.find((it) => it.id === finishedLayerId);
            if (l) {
              const info = getLayerWorldFocusInfo(l);
              const cw = dom.clientWidth || 800;
              const ch = dom.clientHeight || 450;
              const safe = getSafeViewportRect(cw, ch);
              projTmp.copy(info.worldPos).project(camera);
              const sx = (projTmp.x * 0.5 + 0.5) * cw;
              const sy = (-projTmp.y * 0.5 + 0.5) * ch;
              if (
                sx < safe.left + 26 ||
                sx > cw - safe.right - 26 ||
                sy < safe.top + 26 ||
                sy > ch - safe.bottom - 26
              ) {
                const clamped = clampOrbitTarget(info.worldPos.x, info.worldPos.y, info.worldPos.z);
                orbitDesiredTargetXRef.current = clamped.x;
                orbitDesiredTargetYRef.current = clamped.y;
                orbitDesiredTargetZRef.current = clamped.z;
                isSmoothCameraMoveRef.current = true;
              }
            }
          }
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!liveryEditorActiveRef.current) return;
      e.preventDefault();
      orbitTargetRadiusRef.current = THREE.MathUtils.clamp(
        orbitTargetRadiusRef.current + e.deltaY * 0.0045,
        MIN_ORBIT_RADIUS,
        MAX_ORBIT_RADIUS
      );
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('contextmenu', onContextMenu);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    let frameId = 0;
    let loopRunning = false;
    const clock = new THREE.Clock();
    let elapsed = 0;

    let lastAppliedGaragePr = renderer.getPixelRatio();
    let lastAppliedGarageShadows = !isSoftwareGl;
    let lastGarageTickMs = 0;
    let firstFrameReadySignaled = false;

    const tick = () => {
      if (disposed) return;
      if (pausedRef.current || contextLost) {
        loopRunning = false;
        return;
      }
      loopRunning = true;

      const gfx = graphicsRef.current;
      const fpsLimit = gfx?.fpsLimit ?? 60;
      if (!isSoftwareGl && fpsLimit === 30) {
        const nowTick = performance.now();
        if (nowTick - lastGarageTickMs < 32.0) {
          frameId = requestAnimationFrame(tick);
          return;
        }
        lastGarageTickMs = nowTick;
      } else {
        lastGarageTickMs = performance.now();
      }

      // Live graphics sync (pixelRatio + shadows) without recreating WebGL context
      const wantPr = resolveTargetPixelRatio(
        isSoftwareGl,
        window.innerWidth <= 900,
        gfx?.resolutionScale ?? 'normal'
      );
      if (Math.abs(wantPr - lastAppliedGaragePr) > 0.01) {
        lastAppliedGaragePr = wantPr;
        renderer.setPixelRatio(wantPr);
        renderer.setSize(
          container.clientWidth || window.innerWidth,
          container.clientHeight || window.innerHeight
        );
      }
      const wantShadows = !isSoftwareGl && (gfx?.shadowsEnabled ?? true);
      if (wantShadows !== lastAppliedGarageShadows) {
        lastAppliedGarageShadows = wantShadows;
        renderer.shadowMap.enabled = wantShadows;
        renderer.shadowMap.autoUpdate = wantShadows;
        keyLight.castShadow = wantShadows;
        if (wantShadows) {
          keyLight.shadow.needsUpdate = true;
        }
      }

      try {
        const dt = Math.min(clock.getDelta(), 0.05);
        elapsed += dt;
        if (liveryEditorActiveRef.current) {
          // Align car cleanly front-facing (+Z) so preset angles (Front/Left/Right/Rear/Top) are exact
          currentYawRef.current = THREE.MathUtils.damp(currentYawRef.current, Math.PI, 8, dt);
          carRig.root.rotation.y = currentYawRef.current;

          const dampLambda = isSmoothCameraMoveRef.current ? 7.5 : 13;
          orbitTargetXRef.current = THREE.MathUtils.damp(
            orbitTargetXRef.current,
            orbitDesiredTargetXRef.current,
            dampLambda,
            dt
          );
          orbitTargetYRef.current = THREE.MathUtils.damp(
            orbitTargetYRef.current,
            orbitDesiredTargetYRef.current,
            dampLambda,
            dt
          );
          orbitTargetZRef.current = THREE.MathUtils.damp(
            orbitTargetZRef.current,
            orbitDesiredTargetZRef.current,
            dampLambda,
            dt
          );
          orbitTarget.set(
            orbitTargetXRef.current,
            orbitTargetYRef.current,
            orbitTargetZRef.current
          );

          orbitThetaRef.current = THREE.MathUtils.damp(
            orbitThetaRef.current,
            orbitTargetThetaRef.current,
            dampLambda,
            dt
          );
          orbitPhiRef.current = THREE.MathUtils.damp(
            orbitPhiRef.current,
            orbitTargetPhiRef.current,
            dampLambda,
            dt
          );
          orbitRadiusRef.current = THREE.MathUtils.damp(
            orbitRadiusRef.current,
            orbitTargetRadiusRef.current,
            dampLambda,
            dt
          );

          const sinPhi = Math.sin(orbitPhiRef.current);
          desiredCamPos.set(
            orbitTarget.x + orbitRadiusRef.current * sinPhi * Math.sin(orbitThetaRef.current),
            Math.max(0.22, orbitTarget.y + orbitRadiusRef.current * Math.cos(orbitPhiRef.current)),
            orbitTarget.z + orbitRadiusRef.current * sinPhi * Math.cos(orbitThetaRef.current)
          );
          const posAlpha = 1 - Math.exp(-(isSmoothCameraMoveRef.current ? 10 : 18) * dt);
          camera.position.lerp(desiredCamPos, posAlpha);
          camera.position.y = Math.max(0.22, camera.position.y);
          currentLookTarget.lerp(orbitTarget, posAlpha);
          camera.lookAt(currentLookTarget);
        } else {
          if (!isDraggingRef.current) {
            if (userHasRotatedRef.current) {
              dragTargetYawRef.current += dt * 0.16;
            } else {
              // Subtle breathing showcase around the centered front-facing pit-bay stance
              dragTargetYawRef.current = initialGarageYaw + Math.sin(elapsed * 0.35) * 0.06;
            }
          }
          currentYawRef.current = THREE.MathUtils.damp(
            currentYawRef.current,
            dragTargetYawRef.current,
            8,
            dt
          );
          carRig.root.rotation.y = currentYawRef.current;
          camera.position.lerp(defaultCamPos, Math.min(1, dt * 7));
          currentLookTarget.lerp(defaultLookTarget, Math.min(1, dt * 7));
          camera.lookAt(currentLookTarget);
        }
        carRig.root.updateMatrixWorld(true);
        camera.updateMatrixWorld(true);
        renderer.render(scene, camera);
        updateGizmoOverlay();
        if (!firstFrameReadySignaled && !renderer.getContext().isContextLost()) {
          firstFrameReadySignaled = true;
          setHasFirstFrame(true);
          onReadyRef.current?.();
        }
        if (idleAfterWarmupRef.current) {
          loopRunning = false;
          return;
        }
      } catch (err) {
        console.error('Garage render tick error:', err);
        if (!firstFrameReadySignaled) {
          onInitErrorRef.current?.();
        }
      }

      if (isSoftwareGl) {
        afterDraw(renderer, tick, (id) => {
          frameId = id;
        });
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    resumeLoopRef.current = () => {
      if (disposed || loopRunning || pausedRef.current || contextLost) return;
      clock.getDelta();
      loopRunning = true;
      tick();
    };

    if (!pausedRef.current) {
      tick();
    }

    return () => {
      disposed = true;
      clearRetryTimer();
      resumeLoopRef.current = null;
      refreshGarageRef.current = null;
      refitFramingRef.current = null;
      focusLayerFnRef.current = null;
      onRegisterPlacementResolverRef.current?.(null);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      resizeObserver?.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('contextmenu', onContextMenu);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('webglcontextlost', onContextLost);
      dom.removeEventListener('webglcontextrestored', onContextRestored);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      if (dom.parentElement === container) {
        container.removeChild(dom);
      }

      const geosToDispose = disposeGeos.slice();
      const matsToDispose = disposeMats.slice();
      const texsToDispose = disposeTexs.slice();
      const envToDispose = envTex;
      const rendererToDispose = renderer;
      const runDeferredDispose = () => {
        for (let i = 0; i < geosToDispose.length; i++) geosToDispose[i].dispose();
        for (let i = 0; i < matsToDispose.length; i++) matsToDispose[i].dispose();
        for (let i = 0; i < texsToDispose.length; i++) texsToDispose[i].dispose();
        envToDispose?.dispose();
        rendererToDispose.dispose();
      };
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => {
          window.setTimeout(runDeferredDispose, 0);
        });
      } else {
        window.setTimeout(runDeferredDispose, 0);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#16191d]">
      {!hasFirstFrame && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#16191d] bg-[radial-gradient(circle_at_50%_44%,#22262b_0%,#171a1e_55%,#101215_100%)]"
        >
          <span className="w-8 h-8 rounded-full border-2 border-white/15 border-t-white/80 animate-spin" />
        </div>
      )}
      <div
        ref={mountRef}
        className={`w-full h-full ${
          liveryEditorActive && cameraPanMode
            ? 'cursor-move active:cursor-grabbing'
            : 'cursor-grab active:cursor-grabbing'
        }`}
      />
      <svg
        ref={gizmoSvgRef}
        aria-hidden="true"
        style={{ display: 'none' }}
        className="absolute inset-0 w-full h-full pointer-events-none select-none overflow-visible"
      >
        {/* Nose centerline guide (X = 0) */}
        <polyline
          ref={centerGuideRef}
          fill="none"
          stroke="rgba(255,255,255,0.65)"
          strokeWidth="1.25"
          strokeDasharray="4 4"
          style={{ display: 'none' }}
        />
        <polygon
          ref={gizmoPolyRef}
          fill="rgba(239, 68, 68, 0.08)"
          stroke="#ffffff"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        <line
          ref={gizmoStemRef}
          stroke="#ffffff"
          strokeWidth="1.5"
        />
        <circle
          ref={gizmoCenterRef}
          r="3.2"
          fill="#ef4444"
          stroke="#ffffff"
          strokeWidth="1.2"
        />
        {/* 4 Edge-midpoint handles for independent X / Y scaling */}
        {[0, 1, 2, 3].map((i) => (
          <circle
            key={`edge-${i}`}
            ref={(el) => {
              gizmoEdgeRefs.current[i] = el;
            }}
            r="4.6"
            fill="#0ea5e9"
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        ))}
        {/* 4 Corner handles for uniform / proportional scaling */}
        {[0, 1, 2, 3].map((i) => (
          <circle
            key={`corner-${i}`}
            ref={(el) => {
              gizmoCornerRefs.current[i] = el;
            }}
            r="6"
            fill="#ffffff"
            stroke="#dc2626"
            strokeWidth="2"
          />
        ))}
        <circle
          ref={gizmoRotCircleRef}
          r="9"
          fill="#dc2626"
          stroke="#ffffff"
          strokeWidth="1.8"
        />
        <path
          ref={gizmoRotIconRef}
          d="M -3.5 -1 A 3.6 3.6 0 1 1 -1 3.4 M -4.2 -3.6 L -3.5 -0.8 L -0.7 -1.5"
          fill="none"
          stroke="#ffffff"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Live rotation angle readout badge */}
        <g ref={gizmoAngleGroupRef} style={{ display: 'none' }}>
          <rect
            ref={gizmoAngleRectRef}
            x="0"
            y="0"
            width="48"
            height="20"
            rx="4"
            fill="rgba(12, 18, 30, 0.92)"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="1.2"
          />
          <text
            ref={gizmoAngleTextRef}
            x="24"
            y="13.5"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="11"
            fontWeight="700"
            fontFamily='"Chakra Petch", sans-serif'
          >
            0°
          </text>
        </g>
      </svg>
    </div>
  );
}
