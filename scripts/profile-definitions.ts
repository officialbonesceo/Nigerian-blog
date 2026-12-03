/**
 * Virtual editorial profiles — named bylines (not anonymous "National Desk").
 * Rotate per category so stories feel human and trustworthy.
 * These are house brands, not real people claiming false credentials.
 */
export const VIRTUAL_AUTHORS = {
  cat_naija_news: [
    { name: 'Adaeze Okonkwo', role: 'Politics & Governance', avatar: '/editorial/naija-news-team.svg' },
    { name: 'Chinedu Bello', role: 'National Affairs', avatar: '/editorial/naija-news-team.svg' },
    { name: 'Fatima Yusuf', role: 'Elections Desk', avatar: '/editorial/naija-news-team.svg' },
  ],
  cat_money_hustle: [
    { name: 'Ifeanyi Nwosu', role: 'Markets & Naira', avatar: '/editorial/finance-team.svg' },
    { name: 'Blessing Adebayo', role: 'Business Desk', avatar: '/editorial/finance-team.svg' },
  ],
  cat_sports: [
    { name: 'Tunde Adeyemi', role: 'Football & NPFL', avatar: '/editorial/sports-team.svg' },
    { name: 'Ngozi Eze', role: 'Sports Desk', avatar: '/editorial/sports-team.svg' },
  ],
  cat_world: [
    { name: 'Samira Khan', role: 'Africa & World', avatar: '/editorial/world-team.svg' },
    { name: 'David Okoro', role: 'International Desk', avatar: '/editorial/world-team.svg' },
  ],
} as const;

/** Legacy team labels (fallback). */
export const EDITORIAL_PROFILES = {
  cat_naija_news: {
    name: 'Adaeze Okonkwo',
    role: 'Politics & Governance',
    avatar: '/editorial/naija-news-team.svg',
  },
  cat_money_hustle: {
    name: 'Ifeanyi Nwosu',
    role: 'Markets & Naira',
    avatar: '/editorial/finance-team.svg',
  },
  cat_sports: {
    name: 'Tunde Adeyemi',
    role: 'Football & NPFL',
    avatar: '/editorial/sports-team.svg',
  },
  cat_world: {
    name: 'Samira Khan',
    role: 'Africa & World',
    avatar: '/editorial/world-team.svg',
  },
} as const;

export const DEFAULT_EDITORIAL_PROFILE = {
  name: 'Adaeze Okonkwo',
  role: 'Politics & Governance',
  avatar: '/editorial/naija-news-team.svg',
} as const;

export type EditorialCategoryId = keyof typeof EDITORIAL_PROFILES;

export function getEditorialProfile(categoryId?: string) {
  return (categoryId && EDITORIAL_PROFILES[categoryId as EditorialCategoryId]) || DEFAULT_EDITORIAL_PROFILE;
}

/** Pick a stable virtual author from title hash so the same story keeps the same byline. */
export function pickVirtualAuthor(categoryId: string | undefined, seed: string) {
  const key = (categoryId && categoryId in VIRTUAL_AUTHORS
    ? categoryId
    : 'cat_naija_news') as keyof typeof VIRTUAL_AUTHORS;
  const pool = VIRTUAL_AUTHORS[key] || VIRTUAL_AUTHORS.cat_naija_news;
  let h = 0;
  const s = String(seed || '9ja');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return pool[h % pool.length];
}
