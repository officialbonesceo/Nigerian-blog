import { defineMiddleware } from 'astro:middleware';

/**
 * Shoes storefront mode.
 * - Homepage = shoes shop
 * - Old news URLs → soft redirect to home (no article UI)
 */
const WA = 'https://whatsapp.com/channel/0029Vb99qfRJZg451r58zq00';

function goneNewsHtml(): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Moved — 9jaSteps Shoes</title>
<meta http-equiv="refresh" content="0;url=/"/>
<meta name="robots" content="noindex"/>
<style>body{font-family:system-ui;background:#0b1220;color:#e5e7eb;display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center;padding:24px}a{color:#25D366;font-weight:800}</style></head>
<body><div><h1>This page is gone</h1><p>We no longer publish news. Shop shoes on the new storefront.</p>
<p><a href="/">Go to 9jaSteps</a> · <a href="${WA}">WhatsApp</a></p></div></body></html>`;
}

export const onRequest = defineMiddleware(async ({ request, url, redirect }, next) => {
  const host = (request.headers.get('host') || url.hostname).toLowerCase().split(':')[0];
  const pathname = url.pathname;
  const isLocal = host === 'localhost' || host === '127.0.0.1' || host.includes('.run.app');

  if (!isLocal) {
    if (host === '9jabeacon.name.ng' || host.endsWith('.pages.dev')) {
      const cleanPath = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
      return redirect(`https://www.9jabeacon.name.ng${cleanPath}${url.search}`, 301);
    }
  }

  // Block old news surfaces
  const isNewsSurface =
    pathname.startsWith('/news') ||
    pathname.startsWith('/category') ||
    pathname.startsWith('/page/') ||
    pathname.startsWith('/topic') ||
    pathname.startsWith('/topics') ||
    pathname.startsWith('/search') ||
    pathname.startsWith('/presenters') ||
    pathname.startsWith('/videos') ||
    pathname === '/rss.xml' ||
    pathname === '/news-sitemap.xml' ||
    pathname === '/scooper-feed.xml' ||
    pathname === '/market-rates';

  if (isNewsSurface) {
    return new Response(goneNewsHtml(), {
      status: 410,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  }

  return next();
});
