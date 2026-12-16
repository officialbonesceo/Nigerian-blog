/**
 * Hook-style fallback cards (kept for any residual image helpers).
 * Big first-line hook, category chip, accent strip — built for CTR.
 */

export interface FallbackImageOptions {
  title?: string;
  category?: string;
  width?: number;
  height?: number;
}

function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '"')
    .replace(/'/g, '&#39;');
}

function wrapLines(text: string, maxLen = 26, maxLines = 3): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w;
    if (next.length <= maxLen) cur = next;
    else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\.*$/, '') + '…';
  }
  return lines.length ? lines : [text.slice(0, maxLen)];
}

function categoryLabel(raw?: string): string {
  const c = (raw || 'SHOES').toUpperCase();
  if (c.includes('MEN')) return 'MEN';
  if (c.includes('WOMEN')) return 'WOMEN';
  if (c.includes('KID')) return 'KIDS';
  if (c.includes('SPORT') || c.includes('RUN')) return 'SPORT';
  return c.replace(/^CAT_/, '').replace(/_/g, ' ').slice(0, 28);
}

export function generateBrandedSvg(options: FallbackImageOptions = {}): string {
  const width = options.width || 1200;
  const height = options.height || 675;
  const rawTitle = options.title?.trim() || 'Quality shoes for Nigerians';
  const category = categoryLabel(options.category);
  const lines = wrapLines(rawTitle, 28, 3);
  const escapedCat = escapeXml(category);

  const lineEls = lines
    .map((line, i) => {
      const y = 268 + i * 70;
      const size = i === 0 ? 58 : 48;
      const fill = i === 0 ? '#facc15' : '#f8fafc';
      return `<text x="72" y="${y}" font-family="system-ui,Segoe UI,Arial,sans-serif" font-size="${size}" font-weight="900" fill="${fill}" letter-spacing="-1.2">${escapeXml(line)}</text>`;
    })
    .join('\n  ');

  const chipW = Math.min(360, 48 + category.length * 12);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#05080a"/>
      <stop offset="45%" stop-color="#1e293b"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </linearGradient>
    <linearGradient id="bar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#f59e0b"/>
      <stop offset="50%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="#f59e0b"/>
    </linearGradient>
    <linearGradient id="chip" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#f59e0b"/>
      <stop offset="100%" stop-color="#d97706"/>
    </linearGradient>
    <radialGradient id="glow" cx="85%" cy="15%" r="55%">
      <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#000" stop-opacity="0"/>
    </radialGradient>
    <pattern id="dots" width="28" height="28" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.2" fill="#f59e0b" opacity="0.12"/>
    </pattern>
  </defs>

  <rect width="${width}" height="${height}" fill="url(#bg)"/>
  <rect width="${width}" height="${height}" fill="url(#glow)"/>
  <rect width="${width}" height="${height}" fill="url(#dots)"/>

  <rect x="0" y="0" width="${width}" height="10" fill="url(#bar)"/>
  <rect x="0" y="10" width="10" height="${height - 10}" fill="#f59e0b"/>

  <text x="72" y="78" font-family="system-ui,Segoe UI,Arial,sans-serif" font-size="30" font-weight="900" fill="#ffffff">9ja<tspan fill="#f59e0b">Steps</tspan></text>
  <text x="72" y="104" font-family="system-ui,Segoe UI,Arial,sans-serif" font-size="13" font-weight="700" fill="#94a3b8" letter-spacing="2">SHOES FOR NIGERIA</text>

  <rect x="72" y="140" width="${chipW}" height="36" rx="8" fill="url(#chip)"/>
  <circle cx="90" cy="158" r="5" fill="#fef08a"/>
  <text x="104" y="163" font-family="system-ui,Segoe UI,Arial,sans-serif" font-size="15" font-weight="800" fill="#422006" letter-spacing="1.2">${escapedCat}</text>

  ${lineEls}

  <rect x="0" y="${height - 78}" width="${width}" height="78" fill="#000000" opacity="0.55"/>
  <rect x="72" y="${height - 52}" width="48" height="10" rx="2" fill="#f59e0b"/>
  <rect x="124" y="${height - 52}" width="48" height="10" rx="2" fill="#ffffff"/>
  <rect x="176" y="${height - 52}" width="48" height="10" rx="2" fill="#f59e0b"/>
  <text x="240" y="${height - 42}" font-family="system-ui,Segoe UI,Arial,sans-serif" font-size="18" font-weight="700" fill="#e2e8f0">www.9jabeacon.name.ng  ·  Order on WhatsApp</text>
</svg>`;
}

export const DEFAULT_FALLBACK_IMAGE_URL = '/fallback-image.svg';
