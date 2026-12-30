import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  FlipHorizontal2,
  Layers,
  Link2,
  Magnet,
  Redo2,
  RotateCcw,
  Shapes,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Unlink2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { isLockedNoseTipLayer } from '../../data/teams';
import { drawSponsorLogo, SPONSOR_CATALOG, SponsorBrand } from '../../game/sponsors';
import {
  LiveryFontId,
  LiveryLayer,
  LiveryShapeType,
  LiveryZone,
} from '../../types/game';
import type { CameraPlacementTarget, GarageCameraViewPreset } from '../GarageViewport';

const MAX_LAYERS = 40;

const SHAPE_OPTIONS: ReadonlyArray<{ id: LiveryShapeType; label: string }> = [
  { id: 'square', label: 'Cuadrado' },
  { id: 'circle', label: 'Círculo' },
  { id: 'triangle', label: 'Triángulo' },
  { id: 'rectangle', label: 'Rectángulo' },
  { id: 'star', label: 'Estrella' },
  { id: 'pentagon', label: 'Pentágono' },
  { id: 'hexagon', label: 'Hexágono' },
  { id: 'diamond', label: 'Rombo' },
  { id: 'stripe', label: 'Franja' },
];

const FONT_OPTIONS: ReadonlyArray<{ id: LiveryFontId; label: string; css: string }> = [
  { id: 'chakra', label: 'Chakra', css: '"Chakra Petch", sans-serif' },
  { id: 'impact', label: 'Racing', css: 'Impact, "Arial Black", sans-serif' },
  { id: 'sans', label: 'Limpia', css: '"Plus Jakarta Sans", Arial, sans-serif' },
  { id: 'serif', label: 'Clásica', css: 'Georgia, "Times New Roman", serif' },
  { id: 'mono', label: 'Tech', css: '"Courier New", monospace' },
];

const ZONE_OPTIONS: ReadonlyArray<{
  id: LiveryZone;
  label: string;
  camera: GarageCameraViewPreset;
}> = [
  { id: 'right', label: 'Der', camera: 'right' },
  { id: 'left', label: 'Izq', camera: 'left' },
  { id: 'top', label: 'Sup', camera: 'top' },
  { id: 'front', label: 'Frente', camera: 'front' },
  { id: 'rear', label: 'Atrás', camera: 'rear' },
];

const QUICK_SWATCHES = [
  '#FFFFFF',
  '#111827',
  '#DC1E28',
  '#FF6B00',
  '#FACC15',
  '#14B8A6',
  '#2563EB',
  '#6E9DCE',
  '#EC4899',
  '#A3E635',
];

function parseHex(raw: string): string | null {
  const cleaned = raw.trim().toUpperCase();
  if (!cleaned) return null;
  const match = cleaned.match(/^#?([0-9A-F]{6})$/);
  return match ? `#${match[1]}` : null;
}

function MiniHexField({
  value,
  label,
  onChange,
}: {
  value: string;
  label: string;
  onChange: (hex: string) => void;
}) {
  const normalized = value.toUpperCase();
  const [draft, setDraft] = useState(normalized);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused || parseHex(draft) !== normalized) {
      setDraft(normalized);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [normalized]);

  const isInvalid = draft.length > 0 && parseHex(draft) === null;

  return (
    <div
      className={`inline-flex items-center gap-1 rounded bg-[#0c121e] border px-1.5 py-0.5 shrink-0 ${
        isInvalid
          ? 'border-red-400/90'
          : focused
            ? 'border-white/60'
            : 'border-white/15 hover:border-white/30'
      }`}
    >
      <label className="flex items-center shrink-0 cursor-pointer" title={label}>
        <input
          type="color"
          value={normalized}
          aria-label={label}
          onChange={(e) => {
            const next = e.target.value.toUpperCase();
            setDraft(next);
            onChange(next);
          }}
          className="w-4 h-4 rounded border-0 bg-transparent p-0 cursor-pointer"
        />
      </label>
      <input
        type="text"
        value={draft}
        maxLength={7}
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="characters"
        placeholder="#RRGGBB"
        aria-label={`${label} HEX`}
        aria-invalid={isInvalid}
        onFocus={(e) => {
          setFocused(true);
          e.currentTarget.select();
        }}
        onChange={(e) => {
          const next = e.target.value.trim().toUpperCase().slice(0, 7);
          setDraft(next);
          const parsed = parseHex(next);
          if (parsed) onChange(parsed);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          else if (e.key === 'Escape') {
            setDraft(normalized);
            e.currentTarget.blur();
          }
        }}
        onBlur={() => {
          setFocused(false);
          const parsed = parseHex(draft);
          if (parsed) {
            setDraft(parsed);
            if (parsed !== normalized) onChange(parsed);
          } else {
            setDraft(normalized);
          }
        }}
        className={`w-[56px] bg-transparent text-[10px] font-display font-bold uppercase tabular-nums focus:outline-none ${
          isInvalid ? 'text-red-300' : 'text-white/90'
        }`}
      />
    </div>
  );
}

function ShapeIcon({ shape }: { shape: LiveryShapeType }) {
  switch (shape) {
    case 'square':
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
          <rect x="4" y="4" width="16" height="16" />
        </svg>
      );
    case 'circle':
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
          <circle cx="12" cy="12" r="8" />
        </svg>
      );
    case 'triangle':
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
          <polygon points="12,4 21,20 3,20" />
        </svg>
      );
    case 'rectangle':
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
          <rect x="2" y="7" width="20" height="10" />
        </svg>
      );
    case 'star':
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
          <polygon points="12,2.5 14.9,8.7 21.7,9.5 16.7,14.2 18,20.9 12,17.6 6,20.9 7.3,14.2 2.3,9.5 9.1,8.7" />
        </svg>
      );
    case 'pentagon':
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
          <polygon points="12,3 21,9.5 17.6,20.2 6.4,20.2 3,9.5" />
        </svg>
      );
    case 'hexagon':
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
          <polygon points="19.5,7.7 19.5,16.3 12,20.6 4.5,16.3 4.5,7.7 12,3.4" />
        </svg>
      );
    case 'diamond':
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
          <polygon points="12,3 21,12 12,21 3,12" />
        </svg>
      );
    case 'stripe':
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
          <rect x="1.5" y="9.8" width="21" height="4.4" />
        </svg>
      );
  }
}

function SponsorPreviewCanvas({ brand }: { brand: SponsorBrand }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawSponsorLogo(ctx, brand, canvas.width, canvas.height, true);
  }, [brand]);

  return (
    <canvas
      ref={ref}
      width={160}
      height={38}
      className="w-full h-[22px] object-contain pointer-events-none"
    />
  );
}

function getLayerDisplayName(layer: LiveryLayer): string {
  if (layer.type === 'shape') {
    const found = SHAPE_OPTIONS.find((s) => s.id === layer.shape);
    return found?.label ?? 'Forma';
  }
  if (layer.type === 'text') {
    const t = (layer.text ?? '').trim();
    return t ? `"${t.slice(0, 14)}"` : 'Texto';
  }
  const sp = SPONSOR_CATALOG.find((s) => s.id === layer.sponsorId);
  return sp?.label ?? layer.sponsorId ?? 'Sponsor';
}

function makeLayerId(): string {
  return `ly_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

interface LiveryEditorTabProps {
  teamSecondaryColor: string;
  isAtDefaultLivery: boolean;
  layers: LiveryLayer[];
  selectedLayerId: string | null;
  snapCenterEnabled: boolean;
  snapAngleEnabled: boolean;
  onToggleSnapCenter: () => void;
  onToggleSnapAngle: () => void;
  onResolvePlacement: () => CameraPlacementTarget;
  onSelectLayer: (layerId: string | null) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onPatchLayer: (
    layerId: string,
    patch: Partial<LiveryLayer>,
    options?: { recordHistory?: boolean; coalesceKey?: string }
  ) => void;
  onCommitLayers: (nextLayers: LiveryLayer[]) => void;
  onRestoreDefaultLivery: () => void;
  onRequestCameraView: (view: GarageCameraViewPreset) => void;
}

function formatRotationDeg(deg: number): string {
  const norm = ((deg % 360) + 360) % 360;
  return Number.isInteger(norm) ? `${norm}°` : `${norm.toFixed(1)}°`;
}

export function LiveryEditorTab({
  teamSecondaryColor,
  isAtDefaultLivery,
  layers,
  selectedLayerId,
  snapCenterEnabled,
  snapAngleEnabled,
  onToggleSnapCenter,
  onToggleSnapAngle,
  onResolvePlacement,
  onSelectLayer,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onPatchLayer,
  onCommitLayers,
  onRestoreDefaultLivery,
  onRequestCameraView,
}: LiveryEditorTabProps) {
  const [addMode, setAddMode] = useState<'shape' | 'text' | 'sponsor'>('shape');
  const [textDraft, setTextDraft] = useState('FORMULA GP');
  const [fontDraft, setFontDraft] = useState<LiveryFontId>('chakra');
  const [showFineTune, setShowFineTune] = useState(false);
  const padRef = useRef<HTMLDivElement | null>(null);
  const padDraggingRef = useRef(false);

  const editableLayers = layers.filter((l) => !isLockedNoseTipLayer(l));
  const activeLayer = editableLayers.find((l) => l.id === selectedLayerId) ?? null;

  const getPlacement = (): CameraPlacementTarget => {
    const resolved = onResolvePlacement();
    let y = resolved.y;
    if (resolved.zone === 'top' && snapCenterEnabled && Math.abs(y - 0.5) < 0.045) {
      y = 0.5;
    }
    return { zone: resolved.zone, x: resolved.x, y };
  };

  const handleAddShape = (shape: LiveryShapeType) => {
    if (layers.length >= MAX_LAYERS) return;
    const place = getPlacement();
    const isMirrorable = place.zone === 'right' || place.zone === 'left';
    const isTopNose = place.zone === 'top';
    const nextLayer: LiveryLayer = {
      id: makeLayerId(),
      type: 'shape',
      zone: place.zone,
      x: place.x,
      y: place.y,
      scale: isTopNose ? 0.22 : shape === 'stripe' ? 0.48 : 0.36,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: isTopNose && shape !== 'circle' && shape !== 'stripe' ? 270 : 0,
      opacity: 1,
      color: parseHex(teamSecondaryColor) ?? '#FFFFFF',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: isMirrorable,
      visible: true,
      shape,
    };
    onCommitLayers([...layers, nextLayer]);
    onSelectLayer(nextLayer.id);
  };

  const handleAddText = () => {
    if (layers.length >= MAX_LAYERS) return;
    const cleanText = textDraft.trim().slice(0, 32);
    if (!cleanText) return;
    const place = getPlacement();
    const isMirrorable = place.zone === 'right' || place.zone === 'left';
    const isTop = place.zone === 'top';
    const nextLayer: LiveryLayer = {
      id: makeLayerId(),
      type: 'text',
      zone: place.zone,
      x: place.x,
      y: place.y,
      scale: isTop ? 0.28 : 0.36,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 0,
      opacity: 1,
      color: '#FFFFFF',
      gradientEnabled: false,
      color2: parseHex(teamSecondaryColor) ?? '#DC1E28',
      gradientAngle: 0,
      mirror: isMirrorable,
      visible: true,
      text: cleanText,
      font: fontDraft,
    };
    onCommitLayers([...layers, nextLayer]);
    onSelectLayer(nextLayer.id);
  };

  const handleAddSponsor = (sponsorId: SponsorBrand) => {
    if (layers.length >= MAX_LAYERS) return;
    const place = getPlacement();
    const isMirrorable = place.zone === 'right' || place.zone === 'left';
    const isTop = place.zone === 'top';
    const nextLayer: LiveryLayer = {
      id: makeLayerId(),
      type: 'sponsor',
      zone: place.zone,
      x: place.x,
      y: place.y,
      scale: isTop ? 0.24 : 0.34,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 0,
      opacity: 1,
      color: '#FFFFFF',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: isMirrorable,
      visible: true,
      sponsorId,
    };
    onCommitLayers([...layers, nextLayer]);
    onSelectLayer(nextLayer.id);
  };

  const updateActive = (patch: Partial<LiveryLayer>, coalesceKey?: string) => {
    if (!activeLayer) return;
    onPatchLayer(activeLayer.id, patch, coalesceKey ? { coalesceKey } : { recordHistory: true });
  };

  const handleDuplicate = (id: string) => {
    if (isLockedNoseTipLayer({ id }) || layers.length >= MAX_LAYERS) return;
    const idx = layers.findIndex((l) => l.id === id);
    if (idx < 0) return;
    const src = layers[idx];
    const copy: LiveryLayer = {
      ...src,
      id: makeLayerId(),
      x: Math.min(0.95, src.x + 0.04),
      y: Math.min(0.95, src.y + 0.05),
    };
    const next = [...layers.slice(0, idx + 1), copy, ...layers.slice(idx + 1)];
    onCommitLayers(next);
    onSelectLayer(copy.id);
  };

  const handleDelete = (id: string) => {
    if (isLockedNoseTipLayer({ id })) return;
    const next = layers.filter((l) => l.id !== id);
    onCommitLayers(next);
    if (selectedLayerId === id) {
      const nextEditable = next.filter((l) => !isLockedNoseTipLayer(l));
      onSelectLayer(nextEditable[nextEditable.length - 1]?.id ?? null);
    }
  };

  const handleToggleVisible = (id: string) => {
    if (isLockedNoseTipLayer({ id })) return;
    const next = layers.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l));
    onCommitLayers(next);
  };

  const handleMoveOrder = (id: string, delta: -1 | 1) => {
    if (isLockedNoseTipLayer({ id })) return;
    const editableIndices = layers
      .map((l, idx) => (isLockedNoseTipLayer(l) ? -1 : idx))
      .filter((idx) => idx >= 0);
    const pos = editableIndices.findIndex((idx) => layers[idx].id === id);
    const targetPos = pos + delta;
    if (pos < 0 || targetPos < 0 || targetPos >= editableIndices.length) return;
    const next = layers.slice();
    const fromIdx = editableIndices[pos];
    const toIdx = editableIndices[targetPos];
    const tmp = next[fromIdx];
    next[fromIdx] = next[toIdx];
    next[toIdx] = tmp;
    onCommitLayers(next);
  };

  const handleClearAll = () => {
    if (editableLayers.length === 0) return;
    const lockedLayers = layers.filter(isLockedNoseTipLayer);
    onCommitLayers(lockedLayers);
    onSelectLayer(null);
  };

  const applyPadPointer = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad || !activeLayer) return;
    const rect = pad.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const u = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    let v = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    if (activeLayer.zone === 'top' && snapCenterEnabled && Math.abs(v - 0.5) < 0.04) {
      v = 0.5;
    }
    updateActive(
      { x: Math.round(u * 1000) / 1000, y: Math.round(v * 1000) / 1000 },
      `pad:${activeLayer.id}`
    );
  };

  const nudgeRotation = (deltaDeg: number) => {
    if (!activeLayer) return;
    const raw = (((activeLayer.rotation + deltaDeg) % 360) + 360) % 360;
    const rounded = Math.round(raw * 2) / 2;
    updateActive({ rotation: rounded }, `rotNudge:${activeLayer.id}`);
  };

  const layerLimitReached = layers.length >= MAX_LAYERS;

  return (
    <div className="flex flex-col gap-2">
      {/* Top Toolbar: Undo / Redo / Count + Clear / Restore original */}
      <div className="flex flex-col gap-1.5 p-2 rounded-lg bg-[#182234] border border-white/10">
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              title="Deshacer"
              aria-label="Deshacer"
              className={`p-1.5 rounded border transition-colors ${
                canUndo
                  ? 'bg-[#101724] hover:bg-white/15 border-white/15 text-white'
                  : 'bg-white/5 border-white/5 text-white/25 cursor-default'
              }`}
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              title="Rehacer"
              aria-label="Rehacer"
              className={`p-1.5 rounded border transition-colors ${
                canRedo
                  ? 'bg-[#101724] hover:bg-white/15 border-white/15 text-white'
                  : 'bg-white/5 border-white/5 text-white/25 cursor-default'
              }`}
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <span className="inline-flex items-center gap-1 text-[10px] font-display font-bold text-white/60 tabular-nums">
            <Layers className="w-3 h-3 text-red-400" />
            <span>
              {editableLayers.length}/{MAX_LAYERS}
            </span>
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={editableLayers.length === 0}
            onClick={handleClearAll}
            title="Eliminar todas las capas actuales (se puede deshacer)"
            className={`inline-flex items-center justify-center gap-1 px-2 py-1 rounded border text-[10px] font-semibold transition-colors ${
              editableLayers.length > 0
                ? 'bg-[#101724] hover:bg-red-600/30 border-white/15 hover:border-red-400/60 text-white'
                : 'bg-white/5 border-white/5 text-white/25 cursor-default'
            }`}
          >
            <Trash2 className="w-3 h-3 shrink-0" />
            <span>Limpiar</span>
          </button>

          <button
            type="button"
            disabled={isAtDefaultLivery}
            onClick={onRestoreDefaultLivery}
            title="Restablecer colores y capas originales de fábrica de este equipo"
            className={`inline-flex items-center justify-center gap-1 px-2 py-1 rounded border text-[10px] font-semibold transition-colors ${
              !isAtDefaultLivery
                ? 'bg-[#101724] hover:bg-sky-600/30 border-white/15 hover:border-sky-400/60 text-white'
                : 'bg-white/5 border-white/5 text-white/25 cursor-default'
            }`}
          >
            <RotateCcw className="w-3 h-3 shrink-0" />
            <span className="truncate">Restaurar original</span>
          </button>
        </div>
      </div>

      {/* Add Element Section */}
      <div className="p-2 rounded-lg bg-[#182234] border border-white/10 flex flex-col gap-2">
        <div className="grid grid-cols-3 gap-1 bg-[#101724] p-0.5 rounded border border-white/10">
          <button
            type="button"
            onClick={() => setAddMode('shape')}
            className={`flex items-center justify-center gap-1 py-1 rounded text-[10px] font-display font-bold transition-colors ${
              addMode === 'shape' ? 'bg-red-600 text-white' : 'text-white/65 hover:text-white'
            }`}
          >
            <Shapes className="w-3 h-3" />
            <span>Formas</span>
          </button>
          <button
            type="button"
            onClick={() => setAddMode('text')}
            className={`flex items-center justify-center gap-1 py-1 rounded text-[10px] font-display font-bold transition-colors ${
              addMode === 'text' ? 'bg-red-600 text-white' : 'text-white/65 hover:text-white'
            }`}
          >
            <Type className="w-3 h-3" />
            <span>Texto</span>
          </button>
          <button
            type="button"
            onClick={() => setAddMode('sponsor')}
            className={`flex items-center justify-center gap-1 py-1 rounded text-[10px] font-display font-bold transition-colors ${
              addMode === 'sponsor' ? 'bg-red-600 text-white' : 'text-white/65 hover:text-white'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            <span>Sponsors</span>
          </button>
        </div>

        {addMode === 'shape' && (
          <div className="grid grid-cols-3 gap-1">
            {SHAPE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={layerLimitReached}
                onClick={() => handleAddShape(opt.id)}
                className="flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded bg-[#101724] hover:bg-[#223049] border border-white/10 hover:border-white/30 text-white/85 hover:text-white disabled:opacity-40 transition-colors"
              >
                <ShapeIcon shape={opt.id} />
                <span className="text-[9px] font-semibold leading-none truncate max-w-full">
                  {opt.label}
                </span>
              </button>
            ))}
          </div>
        )}

        {addMode === 'text' && (
          <div className="flex flex-col gap-1.5">
            <input
              type="text"
              value={textDraft}
              maxLength={32}
              placeholder="Escribe texto o sigla..."
              onChange={(e) => setTextDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddText();
              }}
              className="w-full px-2 py-1.5 rounded bg-[#101724] border border-white/15 text-xs font-display font-bold text-white focus:outline-none focus:border-red-500"
            />
            <div className="flex items-center gap-1 flex-wrap">
              {FONT_OPTIONS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFontDraft(f.id)}
                  style={{ fontFamily: f.css }}
                  className={`px-2 py-0.5 rounded border text-[10px] font-bold transition-colors ${
                    fontDraft === f.id
                      ? 'bg-[#223049] border-white text-white'
                      : 'bg-[#101724] border-white/10 text-white/65 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={layerLimitReached || !textDraft.trim()}
              onClick={handleAddText}
              className="w-full py-1.5 rounded bg-red-600 hover:bg-red-500 disabled:opacity-40 text-xs font-display font-bold tracking-wide text-white transition-colors"
            >
              Añadir texto
            </button>
          </div>
        )}

        {addMode === 'sponsor' && (
          <div className="grid grid-cols-2 gap-1 max-h-[168px] overflow-y-auto modal-scroll pr-0.5">
            {SPONSOR_CATALOG.map((sp) => (
              <button
                key={sp.id}
                type="button"
                disabled={layerLimitReached}
                onClick={() => handleAddSponsor(sp.id)}
                title={`Añadir ${sp.label}`}
                className="flex flex-col items-center gap-0.5 p-1 rounded border border-white/10 hover:border-white/40 bg-[#0d1420] hover:bg-[#1e2c44] disabled:opacity-40 transition-colors"
              >
                <div
                  className="w-full flex items-center justify-center rounded px-1 py-0.5"
                  style={{
                    backgroundImage:
                      'linear-gradient(45deg, rgba(255,255,255,0.06) 25%, transparent 25%), linear-gradient(-45deg, rgba(255,255,255,0.06) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.06) 75%), linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.06) 75%)',
                    backgroundSize: '8px 8px',
                    backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0',
                  }}
                >
                  <SponsorPreviewCanvas brand={sp.id} />
                </div>
                <span className="text-[9px] font-semibold text-white/70 truncate max-w-full">
                  {sp.label}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Active Layer Inspector */}
      {activeLayer ? (
        <div className="p-2.5 rounded-lg bg-[#182234] border border-white/10 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-display font-bold uppercase tracking-wider text-white/85 truncate">
              Capa: {getLayerDisplayName(activeLayer)}
            </span>
            <button
              type="button"
              onClick={() => updateActive({ mirror: !activeLayer.mirror })}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold transition-colors shrink-0 ${
                activeLayer.mirror
                  ? 'bg-red-600 border-red-400 text-white'
                  : 'bg-[#101724] border-white/15 text-white/70 hover:text-white'
              }`}
            >
              <FlipHorizontal2 className="w-3 h-3" />
              <span>Espejo</span>
            </button>
          </div>

          {/* Zone Picker */}
          <div className="grid grid-cols-5 gap-1">
            {ZONE_OPTIONS.map((z) => {
              const active = activeLayer.zone === z.id;
              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => {
                    updateActive({ zone: z.id });
                    onRequestCameraView(z.camera);
                  }}
                  className={`py-1 rounded border text-[10px] font-display font-bold transition-colors ${
                    active
                      ? 'bg-white text-slate-900 border-white'
                      : 'bg-[#101724] text-white/70 border-white/10 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {z.label}
                </button>
              );
            })}
          </div>

          {/* Inline Text Edit when layer is text */}
          {activeLayer.type === 'text' && (
            <div className="flex flex-col gap-1">
              <input
                type="text"
                value={activeLayer.text ?? ''}
                maxLength={32}
                onChange={(e) =>
                  updateActive({ text: e.target.value.slice(0, 32) }, `txt:${activeLayer.id}`)
                }
                className="w-full px-2 py-1 rounded bg-[#101724] border border-white/15 text-xs font-display font-bold text-white focus:outline-none focus:border-red-500"
              />
              <div className="flex items-center gap-1 flex-wrap">
                {FONT_OPTIONS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => updateActive({ font: f.id })}
                    style={{ fontFamily: f.css }}
                    className={`px-1.5 py-0.5 rounded border text-[9px] font-bold transition-colors ${
                      activeLayer.font === f.id
                        ? 'bg-[#223049] border-white text-white'
                        : 'bg-[#101724] border-white/10 text-white/60 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Subtle Direct 3D Manipulation Hint & Snap Toggles */}
          <div className="flex flex-col gap-1">
            <p className="text-[9.5px] leading-snug text-white/55 bg-[#101724]/80 border border-white/10 rounded px-2 py-1">
              Arrastra para mover · esquinas global · puntos azules X/Y · círculo rota.
            </p>
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={onToggleSnapCenter}
                title="Imán al eje central (X = 0) en la nariz superior"
                className={`inline-flex items-center justify-center gap-1 py-1 px-1.5 rounded border text-[9.5px] font-display font-bold transition-colors ${
                  snapCenterEnabled
                    ? 'bg-sky-600/35 border-sky-400/80 text-sky-100'
                    : 'bg-[#101724] border-white/15 text-white/60 hover:text-white'
                }`}
              >
                <Magnet className="w-3 h-3" />
                <span>Imán centro</span>
              </button>
              <button
                type="button"
                onClick={onToggleSnapAngle}
                title="Snap magnético cada 45° (0° / 45° / 90°)"
                className={`inline-flex items-center justify-center gap-1 py-1 px-1.5 rounded border text-[9.5px] font-display font-bold transition-colors ${
                  snapAngleEnabled
                    ? 'bg-sky-600/35 border-sky-400/80 text-sky-100'
                    : 'bg-[#101724] border-white/15 text-white/60 hover:text-white'
                }`}
              >
                <span>Snap 0°/45°/90°</span>
              </button>
            </div>
          </div>

          {/* Color & Gradient */}
          {activeLayer.type !== 'sponsor' ? (
            <div className="flex flex-col gap-1.5 pt-1 border-t border-white/10">
              <div className="flex items-center justify-between gap-1.5">
                <MiniHexField
                  value={activeLayer.color}
                  label="Color"
                  onChange={(hex) => updateActive({ color: hex }, `c1:${activeLayer.id}`)}
                />
                <button
                  type="button"
                  onClick={() => updateActive({ gradientEnabled: !activeLayer.gradientEnabled })}
                  className={`px-2 py-0.5 rounded border text-[10px] font-bold transition-colors ${
                    activeLayer.gradientEnabled
                      ? 'bg-[#223049] border-white text-white'
                      : 'bg-[#101724] border-white/15 text-white/65 hover:text-white'
                  }`}
                >
                  Degradado
                </button>
              </div>
              <div className="flex items-center gap-1 flex-wrap">
                {QUICK_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={hex}
                    onClick={() => updateActive({ color: hex })}
                    className={`w-4 h-4 rounded-full border ${
                      activeLayer.color.toUpperCase() === hex.toUpperCase()
                        ? 'border-white ring-1 ring-white/60'
                        : 'border-white/25'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              {activeLayer.gradientEnabled && (
                <div className="flex items-center gap-2">
                  <MiniHexField
                    value={activeLayer.color2}
                    label="Color 2"
                    onChange={(hex) => updateActive({ color2: hex }, `c2:${activeLayer.id}`)}
                  />
                  <label className="flex-1 flex items-center gap-1 text-[9px] text-white/60">
                    <span className="font-display tabular-nums w-7">
                      {Math.round(activeLayer.gradientAngle)}°
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={360}
                      step={1}
                      value={activeLayer.gradientAngle}
                      onChange={(e) =>
                        updateActive(
                          { gradientAngle: Number(e.target.value) },
                          `ga:${activeLayer.id}`
                        )
                      }
                      className="flex-1 accent-red-500 h-1"
                    />
                  </label>
                </div>
              )}
            </div>
          ) : (
            <div className="text-[9px] text-white/50 pt-1 border-t border-white/10">
              Logotipo oficial con fondo transparente (conserva colores del sponsor).
            </div>
          )}

          {/* Opacity */}
          <div className="pt-1 border-t border-white/10">
            <label className="flex flex-col gap-0.5 text-[9px] text-white/55">
              <div className="flex items-center justify-between">
                <span className="uppercase font-semibold">Opacidad</span>
                <span className="font-display font-bold text-white/80 tabular-nums">
                  {Math.round(activeLayer.opacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={activeLayer.opacity}
                onChange={(e) =>
                  updateActive({ opacity: Number(e.target.value) }, `op:${activeLayer.id}`)
                }
                className="accent-red-500 h-1"
              />
            </label>
          </div>

          {/* Quick Actions: Duplicate & Delete */}
          <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-white/10">
            <button
              type="button"
              disabled={layerLimitReached}
              onClick={() => handleDuplicate(activeLayer.id)}
              className="inline-flex items-center justify-center gap-1 py-1 rounded bg-[#101724] hover:bg-white/10 border border-white/15 text-[10px] font-semibold text-white/85 disabled:opacity-35 transition-colors"
            >
              <Copy className="w-3 h-3" />
              <span>Duplicar</span>
            </button>
            <button
              type="button"
              onClick={() => handleDelete(activeLayer.id)}
              className="inline-flex items-center justify-center gap-1 py-1 rounded bg-[#101724] hover:bg-red-600/30 border border-white/15 hover:border-red-400/60 text-[10px] font-semibold text-white/85 transition-colors"
            >
              <Trash2 className="w-3 h-3" />
              <span>Eliminar</span>
            </button>
          </div>

          {/* Collapsible Numeric Fine-Tune (Collapsed by default) */}
          <div className="pt-1 border-t border-white/10 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => setShowFineTune((v) => !v)}
              aria-expanded={showFineTune}
              className="flex items-center justify-between w-full px-1.5 py-1 rounded bg-[#101724] hover:bg-white/10 border border-white/10 text-[10px] font-display font-bold uppercase tracking-wide text-white/75 hover:text-white transition-colors"
            >
              <span>Ajuste fino</span>
              {showFineTune ? (
                <ChevronDown className="w-3.5 h-3.5 text-white/60" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-white/60" />
              )}
            </button>

            {showFineTune && (
              <div className="flex flex-col gap-2 pt-0.5">
                {/* 2D Interactive Position Drag Pad */}
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[9px] font-semibold text-white/55 uppercase">
                    <span>Posición</span>
                    <span className="font-display tabular-nums">
                      X {Math.round(activeLayer.x * 100)}% · Y {Math.round(activeLayer.y * 100)}%
                    </span>
                  </div>
                  <div
                    ref={padRef}
                    onPointerDown={(e) => {
                      padDraggingRef.current = true;
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {
                        // Ignore pointer capture errors
                      }
                      applyPadPointer(e.clientX, e.clientY);
                    }}
                    onPointerMove={(e) => {
                      if (!padDraggingRef.current) return;
                      applyPadPointer(e.clientX, e.clientY);
                    }}
                    onPointerUp={() => {
                      padDraggingRef.current = false;
                    }}
                    onPointerCancel={() => {
                      padDraggingRef.current = false;
                    }}
                    className="relative w-full h-[50px] rounded border border-white/20 bg-[#0d1420] cursor-crosshair touch-none overflow-hidden"
                    style={{
                      backgroundImage:
                        'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
                      backgroundSize: '25% 50%',
                    }}
                  >
                    {activeLayer.zone === 'top' && (
                      <span
                        aria-hidden="true"
                        className={`absolute inset-x-0 top-1/2 -translate-y-1/2 h-[1.5px] pointer-events-none ${
                          Math.abs(activeLayer.y - 0.5) < 0.002
                            ? 'bg-sky-400'
                            : 'bg-white/30'
                        }`}
                      />
                    )}
                    <span
                      className="absolute w-3.5 h-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-500 border-2 border-white shadow pointer-events-none"
                      style={{
                        left: `${activeLayer.x * 100}%`,
                        top: `${activeLayer.y * 100}%`,
                      }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex items-center gap-1 text-[9px] text-white/60">
                      <span className="w-3 font-bold">X</span>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.005}
                        value={activeLayer.x}
                        onChange={(e) =>
                          updateActive({ x: Number(e.target.value) }, `x:${activeLayer.id}`)
                        }
                        className="flex-1 accent-red-500 h-1"
                      />
                    </label>
                    <label className="flex items-center gap-1 text-[9px] text-white/60">
                      <span className="w-3 font-bold">Y</span>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.005}
                        value={activeLayer.y}
                        onChange={(e) => {
                          let nextY = Number(e.target.value);
                          if (
                            activeLayer.zone === 'top' &&
                            snapCenterEnabled &&
                            Math.abs(nextY - 0.5) < 0.025
                          ) {
                            nextY = 0.5;
                          }
                          updateActive({ y: nextY }, `y:${activeLayer.id}`);
                        }}
                        className="flex-1 accent-red-500 h-1"
                      />
                    </label>
                  </div>
                </div>

                {/* Size (Proportional / Independent) */}
                <div className="flex flex-col gap-1 pt-1 border-t border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-semibold text-white/55 uppercase">Tamaño</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (!activeLayer.useIndependentScale) {
                          const base = Math.max(0.2, Math.min(3.0, activeLayer.scale));
                          updateActive({
                            useIndependentScale: true,
                            scaleX: Math.round(base * 100) / 100,
                            scaleY: Math.round(base * 100) / 100,
                          });
                        } else {
                          const avg = Math.max(
                            0.08,
                            Math.min(2.5, (activeLayer.scaleX + activeLayer.scaleY) * 0.5)
                          );
                          updateActive({
                            useIndependentScale: false,
                            scale: Math.round(avg * 100) / 100,
                          });
                        }
                      }}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#101724] hover:bg-white/10 border border-white/15 text-[9px] font-bold text-white/80"
                    >
                      {activeLayer.useIndependentScale ? (
                        <>
                          <Unlink2 className="w-2.5 h-2.5" />
                          <span>Libre X/Y</span>
                        </>
                      ) : (
                        <>
                          <Link2 className="w-2.5 h-2.5" />
                          <span>Proporcional</span>
                        </>
                      )}
                    </button>
                  </div>
                  {!activeLayer.useIndependentScale ? (
                    <label className="flex items-center gap-1.5 text-[9px] text-white/60">
                      <input
                        type="range"
                        min={0.08}
                        max={2.5}
                        step={0.01}
                        value={activeLayer.scale}
                        onChange={(e) =>
                          updateActive({ scale: Number(e.target.value) }, `sc:${activeLayer.id}`)
                        }
                        className="flex-1 accent-red-500 h-1"
                      />
                      <span className="w-9 text-right font-display font-bold tabular-nums text-white/80">
                        {Math.round(activeLayer.scale * 100)}%
                      </span>
                    </label>
                  ) : (
                    <div className="flex flex-col gap-1">
                      <label className="flex items-center gap-1.5 text-[9px] text-white/60">
                        <span className="w-3 font-bold">X</span>
                        <input
                          type="range"
                          min={0.2}
                          max={3.0}
                          step={0.01}
                          value={activeLayer.scaleX}
                          onChange={(e) =>
                            updateActive({ scaleX: Number(e.target.value) }, `sx:${activeLayer.id}`)
                          }
                          className="flex-1 accent-sky-500 h-1"
                        />
                        <span className="w-9 text-right font-display font-bold tabular-nums text-white/80">
                          {Math.round(activeLayer.scaleX * 100)}%
                        </span>
                      </label>
                      <label className="flex items-center gap-1.5 text-[9px] text-white/60">
                        <span className="w-3 font-bold">Y</span>
                        <input
                          type="range"
                          min={0.2}
                          max={3.0}
                          step={0.01}
                          value={activeLayer.scaleY}
                          onChange={(e) =>
                            updateActive({ scaleY: Number(e.target.value) }, `sy:${activeLayer.id}`)
                          }
                          className="flex-1 accent-sky-500 h-1"
                        />
                        <span className="w-9 text-right font-display font-bold tabular-nums text-white/80">
                          {Math.round(activeLayer.scaleY * 100)}%
                        </span>
                      </label>
                    </div>
                  )}
                </div>

                {/* Fine Rotation (0.5° / 1° step + readout + snap) */}
                <div className="flex flex-col gap-1 text-[9px] text-white/55 pt-1 border-t border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="uppercase font-semibold">Rotación</span>
                    <span className="inline-flex items-center gap-1 font-display font-bold text-white/90 tabular-nums">
                      {formatRotationDeg(activeLayer.rotation)}
                      {activeLayer.rotation !== 0 && (
                        <button
                          type="button"
                          title="Reset 0°"
                          onClick={(e) => {
                            e.preventDefault();
                            updateActive({ rotation: 0 });
                          }}
                          className="text-white/55 hover:text-white"
                        >
                          <RotateCcw className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    step={0.5}
                    value={activeLayer.rotation}
                    onChange={(e) => {
                      let nextRot = Number(e.target.value);
                      if (snapAngleEnabled) {
                        const nearest = Math.round(nextRot / 45) * 45;
                        if (Math.abs(nextRot - nearest) <= 2.5) {
                          nextRot = nearest % 360;
                        }
                      }
                      updateActive({ rotation: Math.round(nextRot * 2) / 2 }, `rot:${activeLayer.id}`);
                    }}
                    className="accent-red-500 h-1"
                  />
                  <div className="grid grid-cols-4 gap-1 pt-0.5">
                    {([-1, -0.5, 0.5, 1] as const).map((step) => (
                      <button
                        key={step}
                        type="button"
                        onClick={() => nudgeRotation(step)}
                        className="py-0.5 rounded bg-[#101724] hover:bg-white/15 border border-white/15 text-[9px] font-display font-bold text-white/85 tabular-nums transition-colors"
                      >
                        {step > 0 ? `+${step}°` : `${step}°`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="p-3 rounded-lg bg-[#182234] border border-white/10 text-center text-[11px] text-white/55">
          Elige una forma, texto o sponsor para empezar tu diseño mate sobre el chasis.
        </div>
      )}

      {/* Layer Stack List */}
      {editableLayers.length > 0 && (
        <div className="p-2 rounded-lg bg-[#182234] border border-white/10 flex flex-col gap-1">
          <div className="text-[9px] font-semibold uppercase tracking-wider text-white/55 px-0.5">
            Capas (arriba = frente)
          </div>
          <div className="flex flex-col gap-1 max-h-[155px] overflow-y-auto modal-scroll pr-0.5">
            {[...editableLayers].reverse().map((layer, revIdx) => {
              const realIdx = editableLayers.length - 1 - revIdx;
              const isSelected = layer.id === selectedLayerId;
              const zoneLabel = ZONE_OPTIONS.find((z) => z.id === layer.zone)?.label ?? layer.zone;
              return (
                <div
                  key={layer.id}
                  onClick={() => onSelectLayer(layer.id)}
                  className={`flex items-center gap-1 px-1.5 py-1 rounded border cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#24344f] border-white/60 text-white'
                      : 'bg-[#101724] border-white/10 text-white/75 hover:bg-white/10'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-sm border border-white/30 shrink-0"
                    style={{
                      background:
                        layer.type === 'sponsor'
                          ? '#334155'
                          : layer.gradientEnabled
                            ? `linear-gradient(${layer.gradientAngle}deg, ${layer.color}, ${layer.color2})`
                            : layer.color,
                    }}
                  />
                  <span className="flex-1 min-w-0 text-[10px] font-semibold truncate">
                    {getLayerDisplayName(layer)}
                  </span>
                  <span className="text-[8px] font-display uppercase px-1 py-0.5 rounded bg-white/10 text-white/65 shrink-0">
                    {zoneLabel}
                  </span>
                  <button
                    type="button"
                    disabled={realIdx === editableLayers.length - 1}
                    title="Subir capa"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMoveOrder(layer.id, 1);
                    }}
                    className="p-0.5 text-white/55 hover:text-white disabled:opacity-20"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={realIdx === 0}
                    title="Bajar capa"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMoveOrder(layer.id, -1);
                    }}
                    className="p-0.5 text-white/55 hover:text-white disabled:opacity-20"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={layerLimitReached}
                    title="Duplicar"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDuplicate(layer.id);
                    }}
                    className="p-0.5 text-white/55 hover:text-white disabled:opacity-20"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    title={layer.visible ? 'Ocultar' : 'Mostrar'}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleVisible(layer.id);
                    }}
                    className="p-0.5 text-white/65 hover:text-white"
                  >
                    {layer.visible ? (
                      <Eye className="w-3 h-3" />
                    ) : (
                      <EyeOff className="w-3 h-3 text-white/35" />
                    )}
                  </button>
                  <button
                    type="button"
                    title="Eliminar"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(layer.id);
                    }}
                    className="p-0.5 text-white/55 hover:text-red-400"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
