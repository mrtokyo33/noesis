import { dayNumber } from './date';
import { translate, type Lang } from './i18n';
import { tierOf } from './psychometrics/scoring';
import { LOGO_PATHS } from '@/components/Logo';
import type { DailyState } from '@/store/useNoesis';
import type { GameId } from '@/games/types';

/** Spoiler-free text card: scores and tiers only, never the stimuli. */
export function buildShareText(daily: DailyState, lang: Lang, streak: number): string {
  const tr = (k: string, v?: Record<string, string | number>) => translate(lang, k, v);
  const lines = [`Noesis #${dayNumber(daily.date)}`];
  const rows = daily.games.map((g) => {
    const t = daily.results[g]?.psych.tScore ?? 0;
    const tier = tierOf(t);
    const bar = '▰'.repeat(tier + 1) + '▱'.repeat(4 - tier);
    return `${bar}  ${tr(`game.${g}.name`)} · T${t}`;
  });
  lines.push(...rows);
  if (daily.rewards)
    lines.push(
      `${tr('share.index')} ${daily.rewards.index} · ${tr('share.streak')} ${streak}${tr('share.days')}`,
    );
  lines.push(typeof window !== 'undefined' ? window.location.origin : 'noesis');
  return lines.join('\n');
}

const TIER_FILL = ['#a65d57', '#c29553', '#5b7b9a', '#5e8a75', '#5e8a75'];

function esc(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string,
  );
}

/** 1080×1350 vector card (portrait, social-friendly). */
export function buildShareSvg(daily: DailyState, lang: Lang, streak: number): string {
  const tr = (k: string, v?: Record<string, string | number>) => translate(lang, k, v);
  const W = 1080,
    H = 1350;
  const font = `font-family="Inter, 'SF Pro Display', 'Segoe UI', system-ui, sans-serif"`;
  const logo = (x: number, y: number, s: number) => {
    const k = s / 24;
    const under = LOGO_PATHS.UNDER.map(
      (d) => `<path d="${d}" stroke="#F2F3F5" stroke-width="1.5"/>`,
    ).join('');
    const over = LOGO_PATHS.OVER.map(
      (d, i) =>
        `<path d="${LOGO_PATHS.HALO[i]}" stroke="#1A1C20" stroke-width="3.45" stroke-linecap="butt"/><path d="${d}" stroke="#F2F3F5" stroke-width="1.5"/>`,
    ).join('');
    return `<g transform="translate(${x},${y}) scale(${k})" fill="none" stroke-linecap="round" stroke-linejoin="round">${under}${over}</g>`;
  };
  // Three rows fit the roomy layout; the 4–5 game batteries use a compact one.
  const compact = daily.games.length > 3;
  const step = compact ? 112 : 170;
  const rows = daily.games
    .map((g: GameId, i) => {
      const t = daily.results[g]?.psych.tScore ?? 0;
      const tier = tierOf(t);
      const y = (compact ? 600 : 640) + i * step;
      const pipY = compact ? y + 46 : y + 64;
      const pips = [0, 1, 2, 3, 4]
        .map(
          (k) =>
            `<rect x="${120 + k * 64}" y="${pipY}" width="52" height="10" rx="5" fill="${k <= tier ? TIER_FILL[tier] : '#24272D'}"/>`,
        )
        .join('');
      return compact
        ? `
        <text x="120" y="${y + 28}" ${font} font-size="34" font-weight="600" fill="#F2F3F5" letter-spacing="-0.5">${esc(tr(`game.${g}.name`))}</text>
        <text x="${120 + 5 * 64 + 12}" y="${y + 56}" ${font} font-size="22" fill="#9BA1A6">${esc(tr(`tier.${tier}`))}</text>
        ${pips}
        <text x="960" y="${y + 58}" ${font} font-size="64" font-weight="600" fill="#F2F3F5" text-anchor="end" letter-spacing="-2">${t}</text>`
        : `
        <text x="120" y="${y + 30}" ${font} font-size="38" font-weight="600" fill="#F2F3F5" letter-spacing="-0.5">${esc(tr(`game.${g}.name`))}</text>
        <text x="120" y="${y + 120}" ${font} font-size="24" fill="#9BA1A6">${esc(tr(`tier.${tier}`))}</text>
        ${pips}
        <text x="960" y="${y + 70}" ${font} font-size="76" font-weight="600" fill="#F2F3F5" text-anchor="end" letter-spacing="-2">${t}</text>
        <text x="960" y="${y + 112}" ${font} font-size="22" fill="#6B7177" text-anchor="end">T</text>`;
    })
    .join('');
  const index = daily.rewards?.index ?? 50;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="g" cx="50%" cy="0%" r="70%"><stop offset="0%" stop-color="#5B7B9A" stop-opacity="0.18"/><stop offset="100%" stop-color="#5B7B9A" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="#121316"/>
  <rect width="${W}" height="${H}" fill="url(#g)"/>
  <rect x="60" y="60" width="${W - 120}" height="${H - 120}" rx="56" fill="#1A1C20" stroke="rgba(255,255,255,0.08)" stroke-width="2"/>
  ${logo(120, 120, 72)}
  <text x="212" y="172" ${font} font-size="40" font-weight="600" fill="#F2F3F5" letter-spacing="-0.8">Noesis</text>
  <text x="960" y="172" ${font} font-size="32" font-weight="500" fill="#9BA1A6" text-anchor="end">#${dayNumber(daily.date)}</text>
  <text x="120" y="330" ${font} font-size="28" font-weight="600" fill="#9BA1A6" letter-spacing="3">${esc(tr('results.index').toUpperCase())}</text>
  <text x="112" y="500" ${font} font-size="200" font-weight="600" fill="#F2F3F5" letter-spacing="-8">${index}</text>
  <text x="960" y="500" ${font} font-size="30" fill="#9BA1A6" text-anchor="end">${esc(tr('share.streak'))} ${streak}${esc(tr('share.days'))}</text>
  <line x1="120" y1="570" x2="960" y2="570" stroke="rgba(255,255,255,0.08)" stroke-width="2"/>
  ${rows}
  <text x="540" y="1230" ${font} font-size="22" fill="#6B7177" text-anchor="middle">${esc(daily.date)} · ${esc(tr('app.tagline'))}</text>
</svg>`;
}

export async function svgToPng(svg: string, width = 1080, height = 1350): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error('svg render failed'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no 2d context');
    ctx.drawImage(img, 0, 0, width, height);
    return await new Promise<Blob>((res, rej) =>
      canvas.toBlob((b) => (b ? res(b) : rej(new Error('toBlob failed'))), 'image/png'),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export async function shareResult(text: string, png?: Blob): Promise<'shared' | 'copied'> {
  const file = png ? new File([png], 'noesis.png', { type: 'image/png' }) : null;
  if (navigator.share && (!file || navigator.canShare?.({ files: [file] }))) {
    try {
      await navigator.share(file ? { text, files: [file] } : { text });
      return 'shared';
    } catch {
      /* user cancelled → fall through to clipboard */
    }
  }
  await navigator.clipboard.writeText(text);
  return 'copied';
}
