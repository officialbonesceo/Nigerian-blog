/**
 * 9jaBeacon Editorial image resolver
 * SAFE SOURCES ONLY:
 *  1) Wikimedia Commons (persons / named subjects)
 *  2) Unsplash (licensed free with attribution)
 *  3) Own 9jaBeacon editorial SVG cards
 * NEVER republish photos scraped from Punch, Vanguard, channels, etc.
 */
import { fetchVerifiedWikipediaImage } from './wikipedia-image';
import { generateBrandedSvg } from './fallback-image';
import { getContextualThematicImage } from './thematic-image';

export interface EditorialSvgOptions {
  title: string;
  category?: string;
  sourceName?: string;
  width?: number;
  height?: number;
}

export interface ResolvedImageResult {
  imageUrl: string;
  imageCaption: string;
  imageCredit: string;
  imageLicense: string;
}

export function resolveUnsplashCredentials(): { accessKey: string; appName: string } {
  const env = typeof process !== 'undefined' ? process.env || {} : {};
  const candidates = [
    env.UNSPLASH_ACCESS_KEY,
    env.UNSPLASH_CLIENT_ID,
    env.UNSPLASH_API_KEY,
    env.UNSPLASH_KEY,
  ];
  let accessKey = '';
  for (const c of candidates) {
    const v = (c || '').trim().replace(/^Client-ID\s+/i, '');
    if (v && v.length >= 20 && !/^\d+$/.test(v)) {
      accessKey = v;
      break;
    }
  }
  const appName = (env.UNSPLASH_APP_NAME || '9jaBeacon').replace(/\s+/g, '');
  return { accessKey, appName };
}

export function isPublisherLogoOrBanner(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return true;
  const trimmed = url.trim().toLowerCase();
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) return true;
  if (
    trimmed.includes('1x1') ||
    trimmed.includes('tracking') ||
    trimmed.includes('doubleclick') ||
    trimmed.includes('feedburner')
  ) {
    return true;
  }
  const logoKeywords = [
    'logo',
    'avatar',
    'favicon',
    'placeholder',
    'watermark',
    'badge',
    'sponsor',
    'advert',
    'icon-192',
    'icon-512',
    'apple-touch-icon',
  ];
  return logoKeywords.some((kw) => trimmed.includes(kw)) || trimmed.endsWith('.ico');
}

/** True only for hosts we are allowed to hotlink / attribute. */
export function isSafeFreeImageHost(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const u = url.trim().toLowerCase();
  if (!u.startsWith('https://') && !u.startsWith('http://')) return false;
  if (u.startsWith('data:image/')) return true;
  return (
    u.includes('images.unsplash.com') ||
    u.includes('unsplash.com') ||
    u.includes('images.pexels.com') ||
    u.includes('pexels.com') ||
    u.includes('upload.wikimedia.org') ||
    u.includes('commons.wikimedia.org') ||
    u.includes('wikipedia.org') ||
    u.includes('cloudinary.com')
  );
}

export function generateEditorialSvgString(options: EditorialSvgOptions): string {
  return generateBrandedSvg({
    title: options.title,
    category: options.category || options.sourceName || 'NIGERIA NEWS',
    width: options.width || 1200,
    height: options.height || 675,
  });
}

export function generateEditorialSvgDataUrl(options: EditorialSvgOptions): string {
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(generateEditorialSvgString(options));
}

export function isPersonRelatedStory(title: string, content?: string): boolean {
  const combined = (title || '') + ' ' + (content || '').slice(0, 1000);
  const lower = combined.toLowerCase();
  if (
    /\b(president|governor|minister|senator|lawmaker|commissioner|coach|manager|athlete|captain)\b/i.test(
      lower
    )
  ) {
    return true;
  }
  if (
    /\b(tinubu|shettima|wike|peter\s+obi|atiku|buhari|dangote|soludo|lookman|osimhen|iwobi|fubara|sanwo-?olu)\b/i.test(
      lower
    )
  ) {
    return true;
  }
  return false;
}

function extractSearchQuery(title: string): string {
  const lower = title.toLowerCase();
  if (/\b(police|gunmen|bandits|kidnap|arrest|efcc)\b/i.test(lower)) {
    return 'nigeria police security law enforcement';
  }
  if (/\b(pension|retiree|gratuity|labour|protest|strike)\b/i.test(lower)) {
    return 'africa protest demonstration workers rights';
  }
  if (/\b(naira|cbn|economy|bank|inflation|market)\b/i.test(lower)) {
    return 'nigeria economy finance naira banking';
  }
  if (/\b(football|eagles|match|league|goal)\b/i.test(lower)) {
    return 'football stadium africa sport';
  }
  if (/\b(flood|rain|disaster)\b/i.test(lower)) {
    return 'flood emergency nigeria weather';
  }
  if (/\b(oil|refinery|petrol)\b/i.test(lower)) {
    return 'oil refinery energy industry';
  }
  if (/\b(court|judge|trial|suit|efcc)\b/i.test(lower)) {
    return 'courtroom justice scales law africa';
  }
  return 'nigeria news africa city skyline';
}

async function searchUnsplash(query: string): Promise<ResolvedImageResult | null> {
  const { accessKey, appName } = resolveUnsplashCredentials();
  if (!accessKey) {
    console.warn('[Image] UNSPLASH_ACCESS_KEY missing — using fallback');
    return null;
  }
  try {
    const endpoint =
      'https://api.unsplash.com/search/photos?query=' +
      encodeURIComponent(query) +
      '&per_page=1&orientation=landscape';
    const res = await fetch(endpoint, {
      headers: { Authorization: 'Client-ID ' + accessKey, 'Accept-Version': 'v1' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      console.warn('[Unsplash] HTTP ' + res.status);
      return null;
    }
    const data = (await res.json()) as any;
    const photo = data.results?.[0];
    if (!photo?.urls?.regular) return null;
    if (photo.links?.download_location) {
      fetch(photo.links.download_location, {
        headers: { Authorization: 'Client-ID ' + accessKey },
        signal: AbortSignal.timeout(3000),
      }).catch(function () {});
    }
    const author = photo.user?.name || 'Unsplash Contributor';
    const authorUrl = photo.user?.links?.html
      ? photo.user.links.html + '?utm_source=' + appName + '&utm_medium=referral'
      : 'https://unsplash.com/?utm_source=' + appName + '&utm_medium=referral';
    const home = 'https://unsplash.com/?utm_source=' + appName + '&utm_medium=referral';
    const creditHtml =
      'Photo by <a href="' +
      authorUrl +
      '" target="_blank" rel="noopener noreferrer">' +
      author +
      '</a> on <a href="' +
      home +
      '" target="_blank" rel="noopener noreferrer">Unsplash</a>';
    return {
      imageUrl: photo.urls.regular + '&auto=format&fit=crop&w=1200&q=80',
      imageCaption: photo.alt_description || photo.description || query + ' — editorial photo.',
      imageCredit: creditHtml,
      imageLicense: 'Unsplash License (Free Editorial Use with Attribution)',
    };
  } catch (e: any) {
    console.warn('[Unsplash] error', e?.message || e);
    return null;
  }
}

export async function resolveEditorialImage(options: {
  title: string;
  content?: string;
  category?: string;
  sourceName?: string;
  sourceImageUrl?: string | null;
  aiKeyword?: string | null;
}): Promise<ResolvedImageResult> {
  const title = options.title;
  const content = options.content;
  const category = options.category;
  const sourceName = options.sourceName;
  const sourceImageUrl = options.sourceImageUrl;
  const aiKeyword = options.aiKeyword;

  // ONLY accept source image if it is already on a free host (never Punch/Vanguard/etc)
  if (sourceImageUrl && isSafeFreeImageHost(sourceImageUrl) && !isPublisherLogoOrBanner(sourceImageUrl)) {
    return {
      imageUrl: sourceImageUrl,
      imageCaption: title + ' — Verified wire report.',
      imageCredit: sourceName || 'Open source wire',
      imageLicense: 'Open / Editorial',
    };
  }

  const isPerson = isPersonRelatedStory(title, content);

  if (isPerson) {
    try {
      const wiki = await fetchVerifiedWikipediaImage(title, category);
      if (wiki?.imageUrl) {
        console.log('[Image] Wikipedia: ' + title.slice(0, 50));
        return {
          imageUrl: wiki.imageUrl,
          imageCaption: wiki.caption || (wiki.wikiTitle || '') + ' — archival.',
          imageCredit: wiki.credit || 'Wikimedia Commons',
          imageLicense: 'Creative Commons / Editorial',
        };
      }
    } catch {
      // continue
    }
  }

  const query =
    aiKeyword && aiKeyword.trim().length > 2 ? aiKeyword.trim() : extractSearchQuery(title);
  console.log('[Image] Unsplash search: ' + query);
  const stock = await searchUnsplash(query);
  if (stock) {
    console.log('[Image] Unsplash OK: ' + stock.imageUrl.slice(0, 70));
    return stock;
  }

  // Curated thematic Unsplash plates (no API key needed)
  try {
    const themed = getContextualThematicImage(title, category || '', '');
    if (themed?.imageUrl && isSafeFreeImageHost(themed.imageUrl)) {
      console.log('[Image] Thematic plate: ' + themed.imageUrl.slice(0, 70));
      return {
        imageUrl: themed.imageUrl,
        imageCaption: themed.caption || title + ' — thematic editorial plate.',
        imageCredit: themed.credit || 'Unsplash / editorial archive',
        imageLicense: 'Unsplash / Creative Commons (attribution)',
      };
    }
  } catch (e: any) {
    console.warn('[Image] thematic miss', e?.message || e);
  }

  console.log('[Image] SVG card: ' + title.slice(0, 50));
  return {
    imageUrl: generateEditorialSvgDataUrl({
      title: title,
      category: category || 'cat_naija_news',
      sourceName: sourceName || '9jaBeacon',
    }),
    imageCaption: title + ' — 9jaBeacon editorial card.',
    imageCredit: '9jaBeacon Editorial Visual Desk',
    imageLicense: 'Editorial (own graphic)',
  };
}
