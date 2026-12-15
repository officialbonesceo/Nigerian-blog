#!/usr/bin/env node
/** Delete all news articles + retarget site settings for shoes store. */
const ACCOUNT = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
const DB_ID = (process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();
const TOKEN = (process.env.CLOUDFLARE_D1_API_TOKEN || process.env.CLOUDFLARE_API_TOKEN || '').trim();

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

  const before = await d1(`SELECT COUNT(*) AS c FROM articles`);
  console.log('[wipe] articles before', rows(before)[0]);

  // Hard delete news content
  try {
    await d1(`DELETE FROM articles`);
    console.log('[wipe] DELETE articles OK');
  } catch (e) {
    console.warn('[wipe] delete articles failed, trying archive', String(e).slice(0, 200));
    await d1(`UPDATE articles SET status = 'archived', is_top_story = 0, is_trending = 0, is_breaking = 0`);
  }

  // Optional related tables — ignore if missing
  for (const sql of [
    `DELETE FROM article_tags`,
    `DELETE FROM comments`,
    `DELETE FROM automation_logs`,
    `DELETE FROM social_posts`,
  ]) {
    try {
      await d1(sql);
      console.log('[wipe] ok', sql);
    } catch {
      console.log('[wipe] skip', sql);
    }
  }

  // Site settings pivot
  const settings = [
    ['site_name', '9jaSteps'],
    ['site_tagline', 'Quality shoes for Nigerians'],
    ['site_description', 'Shop quality men, women and kids shoes in Nigeria. Order on WhatsApp.'],
  ];
  for (const [k, v] of settings) {
    try {
      await d1(
        `INSERT INTO site_settings (key, value) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        [k, v],
      );
    } catch {
      try {
        await d1(`UPDATE site_settings SET value = ? WHERE key = ?`, [v, k]);
      } catch (e) {
        console.log('[wipe] settings skip', k, String(e).slice(0, 120));
      }
    }
  }

  const after = await d1(`SELECT COUNT(*) AS c FROM articles`);
  console.log(JSON.stringify({ ok: true, articlesAfter: rows(after)[0] }));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
