/**
 * Celebration effects ("juice"). Pure canvas, no dependencies. Every effect is a
 * no-op unless the player chose full animations and the OS does not ask for
 * reduced motion — never shown during a measured task.
 */

export type MotionLevel = 'full' | 'calm' | 'off';

export function motionLevel(): MotionLevel {
  if (typeof document === 'undefined') return 'off';
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'off';
  const c = document.documentElement.classList;
  if (c.contains('reduce-motion')) return 'off';
  return c.contains('motion-calm') ? 'calm' : 'full';
}

const COLORS = ['#9cc4b0', '#ddb67c', '#9db6cf', '#d89a94', '#f2f3f5', '#b4abd9'];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  size: number;
  color: string;
  shape: 0 | 1 | 2; // rect, circle, strip
  life: number;
}

let canvas: HTMLCanvasElement | null = null;
let particles: Particle[] = [];
let raf = 0;

function ensureCanvas(): CanvasRenderingContext2D | null {
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, {
      position: 'fixed',
      inset: '0',
      width: '100vw',
      height: '100vh',
      pointerEvents: 'none',
      zIndex: '200',
    });
    document.body.appendChild(canvas);
  }
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== window.innerWidth * dpr) {
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
  }
  const ctx = canvas.getContext('2d');
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function loop() {
  const ctx = ensureCanvas();
  if (!ctx || !canvas) return;
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  particles = particles.filter((p) => p.life > 0 && p.y < window.innerHeight + 40);
  for (const p of particles) {
    p.vy += 0.32; // gravity
    p.vx *= 0.985;
    p.vy *= 0.985;
    p.x += p.vx;
    p.y += p.vy;
    p.rot += p.vr;
    p.life -= 1;
    ctx.save();
    ctx.globalAlpha = Math.min(1, p.life / 30);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    if (p.shape === 1) {
      ctx.beginPath();
      ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.shape === 2) ctx.fillRect(-p.size / 2, -1.5, p.size, 3);
    else ctx.fillRect(-p.size / 2, -p.size / 3, p.size, (p.size * 2) / 3);
    ctx.restore();
  }
  if (particles.length) raf = requestAnimationFrame(loop);
  else {
    canvas.remove();
    canvas = null;
    raf = 0;
  }
}

function emit(x: number, y: number, count: number, power: number, spread: number, up: number) {
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * spread;
    const v = power * (0.45 + Math.random() * 0.75);
    particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - up,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.4,
      size: 6 + Math.random() * 6,
      color: COLORS[Math.floor(Math.random() * COLORS.length)] as string,
      shape: (Math.floor(Math.random() * 3) % 3) as 0 | 1 | 2,
      life: 70 + Math.random() * 50,
    });
  }
  if (!raf) raf = requestAnimationFrame(loop);
}

/** Big celebration from the bottom corners (battery complete, level up). */
export function confetti(intensity = 1): void {
  if (motionLevel() !== 'full') return;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const n = Math.round(70 * intensity);
  emit(w * 0.15, h * 0.95, n, 17, 0.9, 4);
  emit(w * 0.85, h * 0.95, n, 17, 0.9, 4);
}

/** Small burst around an element (unlock, friend accepted, saved). */
export function sparkle(target: Element | null | undefined, count = 22): void {
  if (!target || motionLevel() !== 'full') return;
  const r = target.getBoundingClientRect();
  emit(r.left + r.width / 2, r.top + r.height / 2, count, 9, Math.PI * 2, 2);
}
