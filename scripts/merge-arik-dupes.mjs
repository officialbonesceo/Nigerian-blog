#!/usr/bin/env node
/** Keep full editorial Arik story; unpublish the thinner earlier version. */

const ACCOUNT = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
const DB_ID = (process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();
const TOKEN = (process.env.CLOUDFLARE_D1_API_TOKEN || process.env.CLOUDFLARE_API_TOKEN || '').trim();

const KEEP_SLUG = 'efcc-arik-union-bank-n71bn-court-79d6';
const DROP_SLUG = 'arik-air-debt-efcc-tells-court-union-bank-loan-i-9f93';

async function d1(sql, params = []) {
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/d1/database/${DB_ID}/query`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ sql, params }),
    },
  );
  const json = await res.json();
  if (!json.success) throw new Error(JSON.stringify(json.errors || json));
  return json;
}

function rows(json) {
  return json?.result?.[0]?.results || json?.results?.[0]?.results || [];
}

async function main() {
  if (!ACCOUNT || !DB_ID || !TOKEN) throw new Error('Missing D1 secrets');

  const listed = await d1(
    `SELECT id, slug, title, status, published_at, length(content) AS c_len
     FROM articles
     WHERE slug IN (?, ?) OR title LIKE '%Arik%Union Bank%' OR title LIKE '%Union Bank%Arik%'
     ORDER BY published_at DESC
     LIMIT 10`,
    [KEEP_SLUG, DROP_SLUG],
  );
  const found = rows(listed);
  console.log('[arik-merge] found', found);

  const keep = found.find((r) => r.slug === KEEP_SLUG);
  const drop = found.find((r) => r.slug === DROP_SLUG);

  if (!keep) {
    console.log('[arik-merge] keep slug missing — abort');
    process.exit(1);
  }

  const now = new Date().toISOString();

  // Promote keeper
  await d1(
    `UPDATE articles
     SET is_top_story = 1,
         is_trending = 1,
         updated_at = ?,
         status = 'published'
     WHERE id = ?`,
    [now, keep.id],
  );
  console.log('[arik-merge] promoted keep', keep.slug);

  if (drop) {
    // Soft-delete: unpublish so URL disappears from feeds; row retained for audit
    try {
      await d1(
        `UPDATE articles
         SET status = 'archived',
             is_top_story = 0,
             is_trending = 0,
             is_breaking = 0,
             updated_at = ?
         WHERE id = ?`,
        [now, drop.id],
      );
      console.log('[arik-merge] archived drop', drop.slug);
    } catch (e) {
      // fallback if status enum rejects 'archived'
      console.warn('[arik-merge] archive failed, trying draft', String(e).slice(0, 200));
      await d1(
        `UPDATE articles
         SET status = 'draft',
             is_top_story = 0,
             is_trending = 0,
             is_breaking = 0,
             updated_at = ?
         WHERE id = ?`,
        [now, drop.id],
      );
      console.log('[arik-merge] drafted drop', drop.slug);
    }
  } else {
    console.log('[arik-merge] drop slug not found (already gone)');
  }

  // Archive any other weaker Arik+Union Bank published duplicates (keep the KEEP_SLUG)
  for (const r of found) {
    if (r.slug === KEEP_SLUG) continue;
    if (r.status !== 'published') continue;
    if (r.slug === DROP_SLUG) continue;
    try {
      await d1(
        `UPDATE articles SET status = 'archived', is_top_story = 0, is_trending = 0, updated_at = ? WHERE id = ?`,
        [now, r.id],
      );
      console.log('[arik-merge] archived extra', r.slug);
    } catch {
      await d1(
        `UPDATE articles SET status = 'draft', is_top_story = 0, is_trending = 0, updated_at = ? WHERE id = ?`,
        [now, r.id],
      );
      console.log('[arik-merge] drafted extra', r.slug);
    }
  }

  const after = await d1(
    `SELECT id, slug, title, status, is_top_story
     FROM articles
     WHERE slug IN (?, ?) OR title LIKE '%Arik%Union%'
     ORDER BY published_at DESC LIMIT 10`,
    [KEEP_SLUG, DROP_SLUG],
  );
  console.log(JSON.stringify({ ok: true, after: rows(after) }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
