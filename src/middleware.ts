import { defineMiddleware } from 'astro:middleware';

/**
 * MAINTENANCE / PIVOT MODE (2026-12)
 * News publishing paused. Public site shows maintenance + WhatsApp + ads only.
 * Set MAINTENANCE_MODE=0 in Cloudflare Pages env to restore the full site.
 */
const MAINTENANCE_ON = (typeof process !== 'undefined' ? process.env.MAINTENANCE_MODE : undefined) !== '0';

// Update this to your real WhatsApp channel / group invite when ready
const WHATSAPP_URL =
  (typeof process !== 'undefined' && process.env.PUBLIC_WHATSAPP_URL) ||
  'https://whatsapp.com/channel/0029VbB9jK91HspxGq0q0q0q'; // PLACEHOLDER — replace in Cloudflare env PUBLIC_WHATSAPP_URL

const FACEBOOK_URL = 'https://facebook.com/9jabeacon';
const BLUESKY_URL = 'https://bsky.app/profile/9jabeacon.bsky.social';

function maintenanceHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>9jaBeacon — Temporarily offline</title>
  <meta name="robots" content="noindex, nofollow" />
  <meta name="description" content="9jaBeacon is under maintenance. Join our WhatsApp channel for updates." />
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0; min-height: 100vh; font-family: system-ui, Segoe UI, Roboto, sans-serif;
      background: linear-gradient(160deg, #05080a 0%, #0b1f18 50%, #022c22 100%);
      color: #e2e8f0; display: flex; flex-direction: column; align-items: center;
    }
    .wrap { width: 100%; max-width: 560px; padding: 48px 20px 32px; text-align: center; }
    .brand { font-size: 28px; font-weight: 900; letter-spacing: -0.5px; }
    .brand span { color: #34d399; }
    .badge {
      display: inline-block; margin: 18px 0 12px; padding: 6px 12px; border-radius: 999px;
      background: rgba(16,185,129,0.15); border: 1px solid rgba(52,211,153,0.35);
      color: #6ee7b7; font-size: 12px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase;
    }
    h1 { font-size: 22px; margin: 8px 0 12px; color: #fff; }
    p { font-size: 15px; line-height: 1.55; color: #94a3b8; margin: 0 0 12px; }
    .cta {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      margin: 18px 6px 8px; padding: 14px 22px; border-radius: 14px; font-weight: 800; font-size: 15px;
      text-decoration: none; color: #022c22; background: #25D366;
    }
    .cta:hover { filter: brightness(1.05); }
    .links a {
      display: inline-block; margin: 6px; padding: 8px 14px; border-radius: 10px;
      background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1);
      color: #e2e8f0; text-decoration: none; font-size: 13px; font-weight: 700;
    }
    .ad {
      width: 100%; max-width: 336px; min-height: 280px; margin: 28px auto 12px;
      border-radius: 16px; border: 1px solid rgba(52,211,153,0.2);
      background: rgba(0,0,0,0.35); display: flex; align-items: center; justify-content: center;
      color: #64748b; font-size: 12px;
    }
    footer { margin-top: auto; padding: 24px; font-size: 12px; color: #64748b; }
  </style>
  <!-- Adsterra / site ads: keep publisher scripts if you inject globally via Cloudflare or tag manager -->
</head>
<body>
  <div class="wrap">
    <div class="brand">9ja<span>Beacon</span></div>
    <div class="badge">Maintenance</div>
    <h1>We're offline for a short rebuild</h1>
    <p>
      The news desk is paused while we restructure the platform.
      No articles are being published from this site right now.
    </p>
    <p>
      For updates and community posts, use our WhatsApp channel only.
    </p>
    <a class="cta" href="${WHATSAPP_URL}" rel="noopener noreferrer" target="_blank">Open WhatsApp channel</a>
    <div class="links">
      <a href="${FACEBOOK_URL}" target="_blank" rel="noopener noreferrer">Facebook</a>
      <a href="${BLUESKY_URL}" target="_blank" rel="noopener noreferrer">Bluesky</a>
    </div>
    <div class="ad" id="ad-slot">
      <!-- Replace with your Adsterra 300x250 / 320x250 smartlink if needed -->
      <span>Sponsored space</span>
    </div>
  </div>
  <footer>© 9jaBeacon · Site under maintenance · Not a live newsroom</footer>
</body>
</html>`;
}

export const onRequest = defineMiddleware(async ({ request, url, redirect }, next) => {
  const host = (request.headers.get('host') || url.hostname).toLowerCase().split(':')[0];
  const pathname = url.pathname;
  const isLocal = host === 'localhost' || host === '127.0.0.1' || host.includes('.run.app');

  // 1. Canonical host: apex / pages.dev → www
  if (!isLocal) {
    if (host === '9jabeacon.name.ng' || host.endsWith('.pages.dev')) {
      const cleanPath = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
      return redirect(`https://www.9jabeacon.name.ng${cleanPath}${url.search}`, 301);
    }
  }

  // Allow static assets + admin tooling even in maintenance
  const allow =
    pathname.startsWith('/_astro') ||
    pathname.startsWith('/favicon') ||
    pathname.endsWith('.svg') ||
    pathname.endsWith('.png') ||
    pathname.endsWith('.jpg') ||
    pathname.endsWith('.webp') ||
    pathname.endsWith('.ico') ||
    pathname.startsWith('/bonesceo') ||
    pathname.startsWith('/api/admin');

  if (MAINTENANCE_ON && !allow) {
    // Block news HTML, feeds, sitemaps that surface articles
    return new Response(maintenanceHtml(), {
      status: 503,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8'.replace('text/plain', 'text/html'),
        'Cache-Control': 'no-store, max-age=0',
        'Retry-After': '86400',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  }

  // --- Normal site rules (only when maintenance is off) ---

  if (pathname.length > 1 && pathname.endsWith('/') && !pathname.startsWith('/_astro') && !pathname.startsWith('/api/')) {
    const cleanPath = pathname.slice(0, -1);
    return redirect(`${cleanPath}${url.search}`, 301);
  }

  const pageQ = url.searchParams.get('page');
  const isInternalRewrite = url.searchParams.get('fromPath') === '1';
  if (pageQ && /^\d+$/.test(pageQ) && !isInternalRewrite) {
    const p = Math.max(1, parseInt(pageQ, 10));
    if (pathname === '/' || pathname === '') {
      if (p <= 1) return redirect('/', 301);
      return redirect(`/page/${p}`, 301);
    }
    const cat = pathname.match(/^\/category\/([a-z0-9-]+)$/i);
    if (cat) {
      if (p <= 1) return redirect(`/category/${cat[1]}`, 301);
      return redirect(`/category/${cat[1]}/page/${p}`, 301);
    }
  }

  if (pathname === '/category/money-hustle' || pathname === '/category/money' || pathname === '/category/hustle') {
    return redirect(`/category/business${url.search}`, 301);
  }

  if (pathname === '/feed' || pathname === '/rss') {
    return redirect(`/rss.xml`, 301);
  }

  if (
    pathname === '/presenters' ||
    pathname === '/videos' ||
    pathname === '/video' ||
    pathname.startsWith('/videos/') ||
    pathname.startsWith('/video/')
  ) {
    return new Response('Gone', {
      status: 410,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=86400',
      },
    });
  }

  return next();
});
