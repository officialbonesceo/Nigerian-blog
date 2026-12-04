/** Shared 9jaBeacon editorial prompt + court/EFCC gate */

export function isCourtOrCrimeStory(title, desc) {
  const t = `${title || ''} ${desc || ''}`.toLowerCase();
  return /\b(court|efcc|icpc|fraud|alleged|trial|judge|suit|prosecution|defendant|charged|arrest|police|amcon|tribunal|conviction|indictment)\b/.test(t);
}

export function buildPrompt(item, outlet) {
  const court = isCourtOrCrimeStory(item.title, item.description);
  const courtBlock = court
    ? `
COURT / EFCC / FRAUD RULES (MANDATORY FOR THIS STORY):
- This is allegation coverage. Use "alleged", "told the court", "according to the prosecution", "the charge states".
- NEVER write as proven fact that someone "stole", "defrauded", "committed" unless a court has convicted (excerpt must say so).
- Structure: (1) Prosecution / claim, (2) Defence / denial or plea, (3) What happens next.
- If the excerpt has no defence comment, include this exact sentence:
  "Efforts to reach [named defendant or counsel] for comment were unsuccessful as of press time."
- Do NOT publish one-sided prosecution-only narrative.
- Headline: if allegation is unproven, prefer neutral wording.
- Do not invent suit numbers, hearing dates, or quotes. If a figure appears only as unconfirmed, use "reportedly".
- Include a short Sources line naming ${outlet}.
`
    : '';

  return `You write original Nigerian news for 9jaBeacon. Do NOT copy ${outlet} paragraph order or wording.

SOURCE FACTS ONLY (do not invent numbers, dates, or quotes):
Outlet: ${outlet}
Title: ${item.title}
Excerpt: ${item.description}
${courtBlock}
UNIVERSAL RULES:
1. Category: one of naija-news | business | sports | world
2. Write 420–650 words in YOUR structure. Use <p> and 1–2 <h2>. Clean English (Pidgin only inside quotes).
3. First paragraph: Who + What + When + Where (+ "told the court" if court story).
4. One original paragraph: what this means for ordinary Nigerians (or affected workers/customers).
5. Attribute once early: "According to ${outlet}". Never say AI, rewritten, verified wire, template.
6. Title under 70 characters, factual, no lying clickbait. Headline must match body.
7. summary: 140–160 characters — the key fact only, unique to this story.
8. seo_keywords: 4–8 specific phrases from THIS story.
9. 2–4 FAQ grounded only in the excerpt.
10. No phone numbers, home addresses, BVN, ID numbers, names of minors, or sexual-assault victim names.
11. Do not invent BREAKING deaths/arrests/resignations without official confirmation in the excerpt.

Return ONLY JSON:
{"category":"naija-news|business|sports|world","title":"headline under 70 chars","summary":"140-160 char unique fact summary","content":"<p>...</p>","faq":[{"question":"...","answer":"..."}],"seo_keywords":["specific1","specific2"],"has_defence_side":true}`;
}

export function passesEditorialGate(rewritten, item) {
  const title = rewritten.title || '';
  const content = rewritten.content || '';
  const blob = `${title} ${content}`.toLowerCase();
  if (!isCourtOrCrimeStory(item.title, item.description) && !isCourtOrCrimeStory(title, content)) {
    return { ok: true };
  }
  if (
    /\b(stole|defrauded|embezzled|looted)\b/.test(blob) &&
    !/\b(alleged|allegedly|told the court|charge|prosecution)\b/.test(blob)
  ) {
    return { ok: false, reason: 'crime language without alleged/told-the-court' };
  }
  const hasDefence =
    /\b(defence|defense|deny|denied|denial|not guilty|no comment|plead|plea|counsel for|lawyer for|efforts to reach)\b/.test(
      blob,
    ) || rewritten.has_defence_side === true;
  if (!hasDefence) {
    return { ok: true, needsDefenceAppend: true };
  }
  return { ok: true };
}

export function appendDefenceNote(content, item) {
  const who =
    (String(item.title || '').match(/\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})\b/) || [])[1] ||
    'the defendants';
  return `${content}<p>Efforts to reach ${who} or their counsel for comment were unsuccessful as of press time. The allegations have not been proven in court.</p>`;
}
