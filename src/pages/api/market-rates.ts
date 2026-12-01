import type { APIRoute } from 'astro';
import { getVerifiedMarketRates } from '../../lib/market-rates';

export const prerender = false;

/**
 * Live FX JSON — short cache for Naira desk.
 * HTML /market-rates is the indexable surface; this API powers the live UI.
 */
export const GET: APIRoute = async () => {
  try {
    const data = await getVerifiedMarketRates();
    return new Response(JSON.stringify({ success: true, ...data }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        // Fresh for Naira: 15s browser, 30s edge
        'Cache-Control': 'public, max-age=15, s-maxage=30, stale-while-revalidate=60',
        'CDN-Cache-Control': 'public, max-age=30',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: err.message || 'Failed to verify rates' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      }
    );
  }
};
