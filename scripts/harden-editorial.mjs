#!/usr/bin/env node
/**
 * Editorial hardening for already-published articles:
 * - Clear unsafe image hosts
 * - Soften bare crime verbs without allegation framing
 * - Append defence/press-time note on one-sided court/EFCC pieces
 */

const ACCOUNT = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
const DB_ID = (process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();
const TOKEN = (process.env.CLOUDFLARE_D1_API_TOKEN || process.env.CLOUDFLARE_API_TOKEN || '').trim();
const LIMIT = Math.min(parseInt(process.env.HARDEN_LIMIT || '80', 10) || 80, 200);

const BLOCKED = [
  'punchng.com', 'cdn.punchng.com', 'vanguardngr.com', 'guardian.ng',
  'premiumtimesng.com', 'channelstv.com', 'legit.ng', 'thenationonlineng.net',
  'dailytrust.com', 'thisdaylive.com', 'businessday.ng', 'tribuneonlineng.com',
  'saharareporters.com', 'gettyimages', 'shutterstock', 'alamy.com',
];

async function d1(sql, params = []) {
  if (!ACCOUNT || !DB_ID || !TOKEN) throw new Error('Missing D1 secrets');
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

function isBlockedImage(url) {
  if (!url) return false;
  try {
    const h = new URL(url).hostname.toLowerCase();
    return BLOCKED.some((b) => h === b || h.endsWith('.' + b) || h.includes(b));
  } catch {
    return false;
  }
}

function isCourtish(title, content) {
  const t = `${title || ''} ${content || ''}`.toLowerCase();
  return /\b(court|efcc|icpc|fraud|trial|defendant|prosecution|alleged|amcon|suit|judge|charged with)\b/.test(t);
}

function hasDefence(content) {
  return /\b(defence|defense|deny|denied|denial|not guilty|no comment|plead|plea|counsel for|lawyer for|efforts to reach|unsuccessful as of press time)\b/i.test(
    content || '',
  );
}

function softenCrimeLanguage(html) {
  let s = String(html || '');
  s = s.replace(/\b(stole|defrauded|embezzled|looted)\b/gi, (m) => `allegedly ${m.toLowerCase()}`);
  s = s.replace(/\ballegedly allegedly\b/gi, 'allegedly');
  return s;
}

const DEFENCE_NOTE =
  '<p><em>Note: Where a response from the defendants or their counsel was not available in reporting at the time of publication, efforts to obtain comment were unsuccessful as of press time. Allegations before the court remain unproven until judgment.</em></p>';

async function main() {
  console.log('[harden] start limit=', LIMIT);
  const q = await d1(
    `SELECT id, slug, title, content, image_url, source_name, updated_at
     FROM articles
     WHERE status = 'published'
     ORDER BY published_at DESC
     LIMIT ?`,
    [LIMIT],
  );
  const rows = q?.result?.[0]?.results || q?.results?.[0]?.results || [];
  console.log('[harden] fetched', rows.length);
  let imgCleared = 0;
  let textFixed = 0;
  let defenceAdded = 0;

  for (const row of rows) {
    let content = row.content || '';
    let imageUrl = row.image_url;
    let changed = false;

    if (isBlockedImage(imageUrl)) {
      imageUrl = null;
      changed = true;
      imgCleared += 1;
    }

    const soft = softenCrimeLanguage(content);
    if (soft !== content) {
      content = soft;
      changed = true;
      textFixed += 1;
    }

    if (isCourtish(row.title, content) && !hasDefence(content)) {
      if (!content.includes('unsuccessful as of press time')) {
        content = `${content}\n${DEFENCE_NOTE}`;
        changed = true;
        defenceAdded += 1;
      }
    }

    if (!changed) continue;
    const now = new Date().toISOString();
    await d1(
      `UPDATE articles SET content = ?, image_url = ?, updated_at = ? WHERE id = ?`,
      [content, imageUrl, now, row.id],
    );
    console.log('[harden] updated', row.slug);
  }

  console.log(
    JSON.stringify({ ok: true, imgCleared, textFixed, defenceAdded, scanned: rows.length }),
  );
}

main().catch((e) => {
  console.error('[harden] crash', e);
  process.exit(1);
});
