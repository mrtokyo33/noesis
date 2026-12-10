// Renders the vector isotype into PWA / touch icons. Usage: node scripts/generate-icons.mjs
// Requires `sharp` (npm i -D sharp) — kept optional so the app has no native deps.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { default: sharp } = await import('sharp');
const svg = readFileSync(join(root, 'public/favicon.svg'), 'utf8');
// Full-bleed variant (maskable safe zone: logo within the central 80 %).
const full = svg.replace('<rect width="24" height="24" rx="6" fill="#121316"/>', '<rect width="24" height="24" fill="#121316"/>')
  .replace('translate(1.2 1.6) scale(0.9)', 'translate(3.6 3.9) scale(0.7)');
for (const [file, size, src] of [['pwa-192.png', 192, full], ['pwa-512.png', 512, full], ['apple-touch-icon.png', 180, full]]) {
  await sharp(Buffer.from(src), { density: 2400 }).resize(size, size).png().toFile(join(root, 'public', file));
  console.log('wrote', file);
}
