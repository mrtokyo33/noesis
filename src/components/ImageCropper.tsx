import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useT } from '@/lib/i18n';
import { Icon } from './Icon';
import { Spinner } from './forms';
import './cropper.css';

/** Size of the uploaded avatar, in pixels (square). */
const OUT = 256;
const MAX_ZOOM = 4;

interface Adjust {
  brightness: number;
  contrast: number;
  saturate: number;
}
const NEUTRAL: Adjust = { brightness: 100, contrast: 100, saturate: 100 };

interface View {
  zoom: number;
  /** Pan, as a fraction of the frame size (0 = centred). */
  x: number;
  y: number;
  rot: 0 | 90 | 180 | 270;
}

/** Whether this browser applies CanvasRenderingContext2D.filter (Safari < 18 ignores it). */
function canvasFilterWorks(): boolean {
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx || !('filter' in ctx)) return false;
  ctx.filter = 'brightness(50%)';
  return ctx.filter === 'brightness(50%)';
}

/** Keeps the photo covering the whole frame: pan stops at the image edges. */
function clampView(v: View, img: { w: number; h: number }): View {
  const turned = v.rot % 180 !== 0;
  const w = turned ? img.h : img.w;
  const h = turned ? img.w : img.h;
  const cover = 1 / Math.min(w, h);
  const spanX = (w * cover * v.zoom - 1) / 2;
  const spanY = (h * cover * v.zoom - 1) / 2;
  return {
    ...v,
    x: Math.max(-spanX, Math.min(spanX, v.x)),
    y: Math.max(-spanY, Math.min(spanY, v.y)),
  };
}

function draw(
  ctx: CanvasRenderingContext2D,
  size: number,
  bmp: ImageBitmap,
  v: View,
  a: Adjust,
  filters: boolean,
) {
  const turned = v.rot % 180 !== 0;
  const w = turned ? bmp.height : bmp.width;
  const h = turned ? bmp.width : bmp.height;
  const scale = (size / Math.min(w, h)) * v.zoom;
  ctx.save();
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = '#111';
  ctx.fillRect(0, 0, size, size);
  if (filters)
    ctx.filter = `brightness(${a.brightness}%) contrast(${a.contrast}%) saturate(${a.saturate}%)`;
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(size / 2 + v.x * size, size / 2 + v.y * size);
  ctx.rotate((v.rot * Math.PI) / 180);
  ctx.scale(scale, scale);
  ctx.drawImage(bmp, -bmp.width / 2, -bmp.height / 2);
  ctx.restore();
}

/**
 * Photo editor shown after picking a picture: drag to frame it, pinch / wheel / slider to
 * zoom, rotate in quarter turns and adjust light, contrast and colour. Returns a 256×256
 * WebP (JPEG fallback) data URL.
 */
export function ImageCropper({
  file,
  onCancel,
  onDone,
}: {
  file: File;
  onCancel: () => void;
  onDone: (dataUrl: string) => void | Promise<void>;
}) {
  const t = useT();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [bmp, setBmp] = useState<ImageBitmap | null>(null);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState<View>({ zoom: 1, x: 0, y: 0, rot: 0 });
  const [adj, setAdj] = useState<Adjust>(NEUTRAL);
  const [tab, setTab] = useState<'crop' | 'adjust'>('crop');
  const [saving, setSaving] = useState(false);
  const [filters] = useState(canvasFilterWorks);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);

  useEffect(() => {
    let alive = true;
    let made: ImageBitmap | null = null;
    createImageBitmap(file)
      .then((b) => {
        made = b;
        if (alive) setBmp(b);
        else b.close();
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
      made?.close();
    };
  }, [file]);

  const update = useCallback(
    (fn: (v: View) => View) =>
      setView((v) => (bmp ? clampView(fn(v), { w: bmp.width, h: bmp.height }) : v)),
    [bmp],
  );

  // Redraw the preview at device resolution.
  useEffect(() => {
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx || !bmp) return;
    const css = c.clientWidth || 280;
    const px = Math.round(css * Math.min(window.devicePixelRatio || 1, 2));
    if (c.width !== px || c.height !== px) {
      c.width = px;
      c.height = px;
    }
    draw(ctx, px, bmp, view, adj, filters);
  }, [bmp, view, adj, filters]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const frameSize = () => canvasRef.current?.clientWidth || 280;

  function onPointerDown(e: React.PointerEvent) {
    (e.target as Element).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [p, q] = [...pointers.current.values()] as [
        { x: number; y: number },
        { x: number; y: number },
      ];
      pinch.current = { dist: Math.hypot(p.x - q.x, p.y - q.y), zoom: view.zoom };
    }
  }
  function onPointerMove(e: React.PointerEvent) {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinch.current) {
      const [p, q] = [...pointers.current.values()] as [
        { x: number; y: number },
        { x: number; y: number },
      ];
      const ratio = Math.hypot(p.x - q.x, p.y - q.y) / pinch.current.dist;
      const zoom = Math.max(1, Math.min(MAX_ZOOM, pinch.current.zoom * ratio));
      update((v) => ({ ...v, zoom }));
      return;
    }
    const s = frameSize();
    update((v) => ({ ...v, x: v.x + (e.clientX - prev.x) / s, y: v.y + (e.clientY - prev.y) / s }));
  }
  function onPointerUp(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  }
  function onWheel(e: React.WheelEvent) {
    const zoom = Math.max(1, Math.min(MAX_ZOOM, view.zoom * Math.exp(-e.deltaY / 400)));
    update((v) => ({ ...v, zoom }));
  }
  function onKeyDown(e: React.KeyboardEvent) {
    const step = 0.02;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const m = moves[e.key];
    if (m) {
      e.preventDefault();
      update((v) => ({ ...v, x: v.x + m[0], y: v.y + m[1] }));
    } else if (e.key === '+' || e.key === '=') {
      update((v) => ({ ...v, zoom: Math.min(MAX_ZOOM, v.zoom * 1.1) }));
    } else if (e.key === '-') {
      update((v) => ({ ...v, zoom: Math.max(1, v.zoom / 1.1) }));
    }
  }

  async function save() {
    if (!bmp) return;
    setSaving(true);
    const out = document.createElement('canvas');
    out.width = out.height = OUT;
    const ctx = out.getContext('2d');
    if (!ctx) return setSaving(false);
    draw(ctx, OUT, bmp, view, adj, filters);
    const webp = out.toDataURL('image/webp', 0.88);
    try {
      await onDone(webp.startsWith('data:image/webp') ? webp : out.toDataURL('image/jpeg', 0.9));
    } finally {
      setSaving(false);
    }
  }

  const slider = (key: keyof Adjust, icon: string, label: string) => (
    <label className="crop-slider">
      <span className="row between tiny muted">
        <span className="row" style={{ '--gap': '6px' } as React.CSSProperties}>
          <Icon name={icon} size={14} />
          {label}
        </span>
        <span className="num">
          {adj[key] - 100 > 0 ? '+' : ''}
          {adj[key] - 100}
        </span>
      </span>
      <input
        type="range"
        min={50}
        max={150}
        value={adj[key]}
        onChange={(e) => setAdj((a) => ({ ...a, [key]: Number(e.target.value) }))}
        onDoubleClick={() => setAdj((a) => ({ ...a, [key]: 100 }))}
      />
    </label>
  );

  // Portal: page sections animate with transforms, which would trap a fixed overlay.
  return createPortal(
    <div className="crop-backdrop" onClick={onCancel}>
      <div
        className="crop-dialog pop"
        role="dialog"
        aria-modal="true"
        aria-label={t('crop.title')}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="row between">
          <h3>{t('crop.title')}</h3>
          <button
            type="button"
            className="btn ghost sm icon"
            onClick={onCancel}
            aria-label={t('crop.cancel')}
          >
            <Icon name="x" size={18} />
          </button>
        </header>

        <div className="crop-stage">
          {failed ? (
            <p className="small muted" style={{ padding: 24, textAlign: 'center' }}>
              {t('err.invalid_image')}
            </p>
          ) : !bmp ? (
            <Spinner size={24} />
          ) : null}
          <canvas
            ref={canvasRef}
            className="crop-canvas"
            tabIndex={0}
            aria-label={t('crop.dragHint')}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onWheel={onWheel}
            onKeyDown={onKeyDown}
            style={{ visibility: bmp ? 'visible' : 'hidden' }}
          />
          <div className="crop-mask" aria-hidden="true" />
          <div className="crop-grid" aria-hidden="true" />
        </div>
        <p className="tiny dim" style={{ textAlign: 'center' }}>
          {t('crop.dragHint')}
        </p>

        {filters && (
          <div className="seg crop-tabs" role="tablist">
            {(['crop', 'adjust'] as const).map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                className={tab === k ? 'on' : ''}
                onClick={() => setTab(k)}
              >
                <Icon name={k === 'crop' ? 'crop' : 'sun'} size={15} />
                {t(`crop.tab.${k}`)}
              </button>
            ))}
          </div>
        )}

        {tab === 'crop' || !filters ? (
          <div className="stack" style={{ '--gap': '10px' } as React.CSSProperties}>
            <label className="crop-slider">
              <span className="row between tiny muted">
                <span>{t('crop.zoom')}</span>
                <span className="num">{view.zoom.toFixed(1)}×</span>
              </span>
              <input
                type="range"
                min={1}
                max={MAX_ZOOM}
                step={0.01}
                value={view.zoom}
                onChange={(e) => update((v) => ({ ...v, zoom: Number(e.target.value) }))}
              />
            </label>
            <div className="row" style={{ '--gap': '8px' } as React.CSSProperties}>
              <button
                type="button"
                className="btn sm"
                onClick={() => update((v) => ({ ...v, rot: ((v.rot + 90) % 360) as View['rot'] }))}
              >
                <Icon name="rotate" size={15} />
                {t('crop.rotate')}
              </button>
              <button
                type="button"
                className="btn sm ghost"
                onClick={() => {
                  setView({ zoom: 1, x: 0, y: 0, rot: 0 });
                  setAdj(NEUTRAL);
                }}
              >
                <Icon name="refresh" size={15} />
                {t('crop.reset')}
              </button>
            </div>
          </div>
        ) : (
          <div className="stack" style={{ '--gap': '10px' } as React.CSSProperties}>
            {slider('brightness', 'sun', t('crop.brightness'))}
            {slider('contrast', 'contrast', t('crop.contrast'))}
            {slider('saturate', 'palette', t('crop.saturate'))}
          </div>
        )}

        <footer
          className="row"
          style={{ '--gap': '8px', justifyContent: 'flex-end' } as React.CSSProperties}
        >
          <button type="button" className="btn ghost" onClick={onCancel}>
            {t('crop.cancel')}
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={!bmp || saving}
            onClick={() => void save()}
          >
            {saving ? <Spinner /> : <Icon name="check" size={16} />}
            {t('crop.save')}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
