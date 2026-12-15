#!/usr/bin/env node
/**
 * Delete author posts from Bluesky + Tumblr (best-effort).
 * Uses existing secrets. Rate-limits deletes.
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function wipeBluesky() {
  const identifier = (process.env.BLUESKY_IDENTIFIER || '').trim().replace(/^@/, '');
  const password = (process.env.BLUESKY_APP_PASSWORD || '').trim();
  if (!identifier || !password) {
    console.log('[bsky] skip — missing credentials');
    return { skipped: true };
  }

  const login = await fetch('https://bsky.social/xrpc/com.atproto.server.createSession', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password }),
  });
  const sess = await login.json();
  if (!login.ok) throw new Error('bsky login: ' + JSON.stringify(sess));

  const did = sess.did;
  const jwt = sess.accessJwt;
  let cursor;
  let deleted = 0;
  let scanned = 0;

  for (let page = 0; page < 40; page++) {
    const u = new URL('https://bsky.social/xrpc/app.bsky.feed.getAuthorFeed');
    u.searchParams.set('actor', did);
    u.searchParams.set('limit', '50');
    if (cursor) u.searchParams.set('cursor', cursor);

    const res = await fetch(u, { headers: { Authorization: `Bearer ${jwt}` } });
    const data = await res.json();
    if (!res.ok) throw new Error('bsky feed: ' + JSON.stringify(data));

    const feed = data.feed || [];
    if (!feed.length) break;

    for (const item of feed) {
      scanned += 1;
      const post = item.post;
      if (!post?.uri || !post.uri.includes(did)) continue;
      // only delete our own records
      const rkey = post.uri.split('/').pop();
      try {
        const del = await fetch('https://bsky.social/xrpc/com.atproto.repo.deleteRecord', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${jwt}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            repo: did,
            collection: 'app.bsky.feed.post',
            rkey,
          }),
        });
        if (del.ok) {
          deleted += 1;
          console.log('[bsky] deleted', rkey);
        } else {
          const err = await del.text();
          console.warn('[bsky] fail', rkey, err.slice(0, 120));
        }
        await sleep(400);
      } catch (e) {
        console.warn('[bsky] err', e.message);
      }
    }

    cursor = data.cursor;
    if (!cursor) break;
    await sleep(500);
  }

  return { scanned, deleted };
}

async function wipeTumblr() {
  const blog = (process.env.TUMBLR_BLOG_IDENTIFIER || '').trim();
  const token =
    (process.env.TUMBLR_ACCESS_TOKEN || process.env.TUMBLR_TOKEN || '').trim();
  if (!blog || !token) {
    console.log('[tumblr] skip — missing blog/token');
    return { skipped: true };
  }

  let deleted = 0;
  let scanned = 0;

  // Prefer OAuth2 bearer list+delete
  for (let page = 0; page < 20; page++) {
    const offset = page * 20;
    const listUrl = `https://api.tumblr.com/v2/blog/${encodeURIComponent(blog)}/posts?limit=20&offset=${offset}`;
    const res = await fetch(listUrl, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.warn('[tumblr] list fail', res.status, JSON.stringify(data).slice(0, 200));
      break;
    }
    const posts = data?.response?.posts || [];
    if (!posts.length) break;

    for (const p of posts) {
      scanned += 1;
      const id = p.id_string || p.id;
      try {
        const del = await fetch(
          `https://api.tumblr.com/v2/blog/${encodeURIComponent(blog)}/post/delete`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ id }),
          },
        );
        if (del.ok) {
          deleted += 1;
          console.log('[tumblr] deleted', id);
        } else {
          console.warn('[tumblr] fail', id, await del.text().then((t) => t.slice(0, 120)));
        }
        await sleep(500);
      } catch (e) {
        console.warn('[tumblr] err', e.message);
      }
    }

    if (posts.length < 20) break;
  }

  return { scanned, deleted };
}

async function main() {
  console.log('[wipe-social] start');
  const bsky = await wipeBluesky();
  const tumblr = await wipeTumblr();
  console.log(JSON.stringify({ ok: true, bsky, tumblr }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
