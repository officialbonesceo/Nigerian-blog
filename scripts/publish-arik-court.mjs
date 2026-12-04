#!/usr/bin/env node
/** One-shot: publish Arik Air / EFCC court explainer (allegation language + defence). */
import crypto from 'node:crypto';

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

const title = 'EFCC witness tells court: no proof Union Bank lent N71bn to Arik Air';
const slug = `efcc-arik-union-bank-n71bn-court-${crypto.randomBytes(2).toString('hex')}`;
const id = `art_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
const now = new Date().toISOString();

const summary =
  'An EFCC investigator told the Lagos Special Offences Court that Union Bank did not produce loan documents for an alleged N71bn Arik Air exposure transferred to AMCON. All defendants have pleaded not guilty.';

const content = `
<p>An Economic and Financial Crimes Commission (EFCC) investigator has told the Lagos State High Court, Special Offences Court, Ikeja, that investigators found no direct loan documents showing Union Bank of Nigeria Plc advanced about N71 billion to Arik Air Limited before the Asset Management Corporation of Nigeria (AMCON) took over a disputed exposure.</p>

<p>According to court reporting by BusinessDay, ThisDay and Premium Times, Bawa Usman Kaltungo, director of the EFCC’s Lagos Zonal Directorate 2, testified as the fourth prosecution witness before Justice Mojisola Dada. He said the bank did not produce an offer letter or loan agreement with Arik Air, proof that funds were disbursed to the airline, or a loan-monitoring account for the alleged facility.</p>

<h2>What the prosecution witness told the court</h2>

<p>Kaltungo told the court that, on the EFCC’s findings, Union Bank acted as guarantor on offshore aircraft facilities rather than as a direct naira lender to Arik Air. He said the airline’s financing included facilities of about $66 million and $170 million from Export Development Canada (EDC) through Jet Lease for CRJ-1000 aircraft.</p>

<p>Referring to an EFCC investigation report admitted as Exhibit P17, he said there was no indication in that report that Arik Air had defaulted on those foreign facilities before AMCON’s intervention. He alleged that an uncrystallised guarantee was later treated as a funded naira exposure and transferred to AMCON as part of a figure put at about N71 billion — a characterisation the prosecution disputes.</p>

<p>The wider trial concerns a six-count charge of alleged conspiracy, stealing and abuse of office involving about N76 billion and $31.5 million linked to Arik Air’s receivership. Defendants named in reporting include former AMCON managing director Ahmed Kuru, Union Bank of Nigeria Plc, former receiver-manager Kamilu Alaba Omokide, Captain Roy Ilegbodu, and Super Bravo Limited.</p>

<h2>Defence challenges during cross-examination</h2>

<p>Under cross-examination by Olalekan Ojo, SAN, counsel for Union Bank, Kaltungo was pressed on gaps in Exhibit P17. He acknowledged that Union Bank was not listed among suspects on the report’s cover page and was not expressly recommended for prosecution in the report’s conclusion. He said investigators submit findings while the EFCC legal department decides whom to charge.</p>

<p>Ojo also pointed to the initial petition associated with Falcon and Falcon Chambers and adopted by Arik Air founder Sir Joseph Arumemi-Ikhide, noting it did not level direct accusations against Union Bank. Kaltungo confirmed the bank was absent from that original complaint but said EFCC inquiries are not limited to the first petition.</p>

<p>All defendants pleaded not guilty when arraigned on 20 January 2025, according to the same court reports. Justice Dada adjourned further hearing to 10 December 2026.</p>

<h2>What this means for ordinary Nigerians</h2>

<p>AMCON interventions and bank–airline debt disputes ultimately affect ticket prices, job security for aviation workers, and how public-backed asset managers use public resources. For passengers and staff, the live issue is not a social-media verdict: it is whether loan files, guarantees and board approvals can be proved in open court under rules that apply to every defendant equally.</p>

<p>9jaBeacon stresses that these are allegations and contested testimony. No court judgment has been reported in this update finding any defendant guilty of the charges.</p>

<p><strong>Sources:</strong> BusinessDay (3 Dec 2026); ThisDay (4 Dec 2026); Premium Times (3 Dec 2026). Readers should read the full court reports and any official EFCC or court publications as the trial continues.</p>
`.trim();

const imageUrl =
  'https://upload.wikimedia.org/wikipedia/commons/d/d3/National_Assembly_Complex%2C_Abuja.jpg';

async function main() {
  if (!ACCOUNT || !DB_ID || !TOKEN) throw new Error('Missing D1 secrets');

  const existing = await d1(
    `SELECT id, slug FROM articles WHERE title LIKE ? OR slug LIKE ? LIMIT 5`,
    ['%Union Bank%Arik%', '%arik%union%bank%'],
  );
  const rows = existing?.result?.[0]?.results || existing?.results?.[0]?.results || [];
  console.log('[arik] similar rows', rows.length, rows.map((r) => r.slug));

  await d1(
    `INSERT INTO articles (id, slug, title, summary, content, category_id, author_name, status, published_at, updated_at, source_name, source_original_url, reading_time_minutes, views_count, is_top_story, is_trending, is_breaking, image_url, image_caption, image_credit)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, ?, ?, ?, 0, 1, 0, 0, ?, ?, ?)`,
    [
      id,
      slug,
      title,
      summary,
      content,
      'cat_naija_news',
      'Adaeze Okonkwo',
      now,
      now,
      'Court reports (BusinessDay, ThisDay, Premium Times)',
      'https://businessday.ng/news/legal-business/article/efcc-investigator-tells-court-union-bank-issued-no-direct-loan-to-arik-air/',
      4,
      imageUrl,
      'National Assembly Complex, Abuja — Wikimedia Commons (illustrative, not a courtroom photo of the parties)',
      'Wikimedia Commons',
    ],
  );

  console.log(JSON.stringify({ ok: true, id, slug, url: `https://www.9jabeacon.name.ng/news/${slug}` }));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
