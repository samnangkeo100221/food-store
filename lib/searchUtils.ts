import { FoodItem, OrderItem, SaleReceipt } from './types';

export type MenuScope = 'all' | 'food' | 'drink' | 'popular';

const RECENT_SEARCHES_KEY = 'chak_mey_pos_recent_searches_v1';
const MAX_RECENT_SEARCHES = 6;

const DRINK_CATEGORY_KEYWORDS = [
  'ភេសជ្ជៈ',
  'ភេសជ្ជ',
  'កាហ្វេ',
  'តែ',
  'ស្រា',
  'បៀរ',
  'ទឹកផ្លែឈើ',
  'ក្រឡុក',
  'drink',
  'beverage',
  'coffee',
  'tea',
  'beer',
  'juice',
  'soda',
  'smoothie',
];

const FOOD_CATEGORY_KEYWORDS = [
  'បាយ',
  'ឆា',
  'ស៊ុប',
  'សម្ល',
  'គុយទាវ',
  'មី',
  'បង្អែម',
  'អាំង',
  'ញាំ',
  'ម្ហូប',
  'food',
  'rice',
  'soup',
  'noodle',
  'dessert',
];

const DRINK_NAME_KEYWORDS = [
  'កាហ្វេ',
  'តែ',
  'កូកា',
  'ប៉ិបស៊ី',
  'ស្ទីង',
  'បាកាស',
  'គោជល់',
  'ស្រាបៀរ',
  'បៀរ',
  'ទឹកសុទ្ធ',
  'ទឹកក្រូច',
  'ទឹកដោះគោ',
  'ក្រឡុក',
  'ដូងក្រអូប',
  'coca',
  'coke',
  'pepsi',
  'sting',
  'redbull',
  'bacchus',
  'sprite',
  'fanta',
  '7up',
  'abc',
  'tiger',
  'angkor',
  'anchor',
  'cambodia',
  'ganzberg',
  'hanuman',
  'heineken',
  'carlsberg',
  'coffee',
  'latte',
  'espresso',
  'cappuccino',
  'americano',
  'matcha',
  'tea',
  'beer',
  'water',
  'juice',
  'soda',
  'smoothie',
];

// Latin / Khmer phonetic & common restaurant shorthand aliases
const PHONETIC_ALIASES: Record<string, string[]> = {
  // Drinks
  cafe: ['កាហ្វេ'],
  coffee: ['កាហ្វេ'],
  cf: ['កាហ្វេ'],
  kf: ['កាហ្វេ'],
  latte: ['កាហ្វេ', 'ទឹកដោះគោ'],
  tea: ['តែ'],
  te: ['តែ'],
  green: ['បៃតង', 'តែបៃតង'],
  matcha: ['បៃតង', 'តែបៃតង'],
  lemon: ['ក្រូចឆ្មារ'],
  lime: ['ក្រូចឆ្មារ'],
  milk: ['ទឹកដោះគោ'],
  ice: ['ទឹកកក'],
  coca: ['កូកា', 'coca'],
  coke: ['កូកា', 'coca'],
  cola: ['កូកា', 'coca'],
  pepsi: ['ប៉ិបស៊ី', 'pepsi'],
  sting: ['ស្ទីង', 'sting'],
  redbull: ['គោជល់', 'redbull'],
  bacchus: ['បាកាស', 'bacchus'],
  water: ['ទឹកសុទ្ធ', 'ទឹក'],
  tuk: ['ទឹក'],
  beer: ['ស្រាបៀរ', 'បៀរ', 'beer'],
  sra: ['ស្រាបៀរ', 'ស្រា'],
  abc: ['អេប៊ីស៊ី', 'abc'],
  angkor: ['អង្គរ', 'angkor'],
  cambodia: ['កម្ពុជា', 'cambodia'],
  ganzberg: ['ហ្គេនស្បឺក', 'ganzberg'],
  gb: ['ហ្គេនស្បឺក', 'ganzberg'],
  hanuman: ['ហនុមាន', 'hanuman'],
  tiger: ['ថៃហ្គ័រ', 'tiger'],
  coconut: ['ដូង'],
  juice: ['ទឹកផ្លែឈើ', 'ក្រឡុក'],
  shake: ['ក្រឡុក'],
  smoothie: ['ក្រឡុក'],
  drink: ['ភេសជ្ជៈ'],

  // Foods
  bay: ['បាយ'],
  bai: ['បាយ'],
  rice: ['បាយ'],
  cha: ['ឆា'],
  fry: ['ឆា'],
  fried: ['ឆា'],
  lok: ['ឡុកឡាក់'],
  loklak: ['ឡុកឡាក់'],
  ll: ['ឡុកឡាក់'],
  amok: ['អាម៉ុក'],
  soup: ['ស៊ុប', 'សម្ល'],
  samlor: ['សម្ល'],
  mju: ['ម្ជូរ'],
  machu: ['ម្ជូរ'],
  sour: ['ម្ជូរ'],
  kako: ['កកូរ'],
  korko: ['កកូរ'],
  kuyteav: ['គុយទាវ'],
  kt: ['គុយទាវ'],
  noodle: ['គុយទាវ', 'មី'],
  mee: ['មី'],
  mi: ['មី'],
  beef: ['សាច់គោ', 'គោ'],
  ko: ['សាច់គោ', 'គោ'],
  pork: ['សាច់ជ្រូក', 'ជ្រូក'],
  jruk: ['សាច់ជ្រូក', 'ជ្រូក'],
  chrouk: ['សាច់ជ្រូក', 'ជ្រូក'],
  chicken: ['សាច់មាន់', 'មាន់'],
  moan: ['សាច់មាន់', 'មាន់'],
  fish: ['ត្រី'],
  trey: ['ត្រី'],
  trei: ['ត្រី'],
  shrimp: ['បង្គា'],
  seafood: ['គ្រឿងសមុទ្រ'],
  egg: ['ពងទា', 'ពង'],
  pong: ['ពងទា', 'ពង'],
  grill: ['អាំង'],
  ang: ['អាំង'],
  kdav: ['ក្តៅ'],
  spicy: ['ក្តៅ', 'ហិរ'],
  dessert: ['បង្អែម'],
  sweet: ['បង្អែម'],
  cheik: ['ចេក'],
  banana: ['ចេក'],
};

/**
 * Determine if a menu item belongs to Drinks / Beverages
 */
export function isDrinkItem(item: FoodItem): boolean {
  const cat = (item.category || '').toLowerCase();
  if (DRINK_CATEGORY_KEYWORDS.some((kw) => cat.includes(kw))) {
    return true;
  }
  if (FOOD_CATEGORY_KEYWORDS.some((kw) => cat.includes(kw))) {
    return false;
  }
  const name = (item.name || '').toLowerCase();
  return DRINK_NAME_KEYWORDS.some((kw) => name.includes(kw));
}

/**
 * Strip Khmer dependent vowels, signs, coeng, zero-width chars, and spaces
 * so consonant shorthand like "បឆគ" matches "បាយឆាសាច់គោ" automatically.
 */
export function toConsonantSkeleton(input: string): string {
  if (!input) return '';
  return input
    .toLowerCase()
    // Remove Khmer dependent vowels & diacritics (U+17B6 - U+17D3, U+17DD)
    .replace(/[\u17B6-\u17D3\u17DD]/g, '')
    // Remove zero-width space/joiners, spaces, and common punctuation
    .replace(/[\u200B-\u200D\uFEFF\s\-_./,·()]+/g, '');
}

/**
 * Normalize text for direct substring comparison (keeps Khmer vowels, strips spaces/ZWSP)
 */
export function normalizeSearchText(input: string): string {
  if (!input) return '';
  return input
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]+/g, '')
    .trim();
}

/**
 * Check if all characters in needle appear in order inside haystack
 */
export function isSubsequence(needle: string, haystack: string): boolean {
  if (!needle) return true;
  if (needle.length > haystack.length) return false;
  let ni = 0;
  for (let hi = 0; hi < haystack.length && ni < needle.length; hi++) {
    if (haystack[hi] === needle[ni]) {
      ni++;
    }
  }
  return ni === needle.length;
}

/**
 * Parse numeric KHR price queries like "5000", "14000", "5k", "14k"
 */
function parsePriceQuery(raw: string): number | null {
  const clean = raw.trim().toLowerCase().replace(/[,៛\s]/g, '');
  if (!clean) return null;
  if (/^\d+(\.\d+)?k$/.test(clean)) {
    const val = parseFloat(clean.slice(0, -1));
    return Number.isFinite(val) ? Math.round(val * 1000) : null;
  }
  if (/^\d{3,7}$/.test(clean)) {
    const val = parseInt(clean, 10);
    return Number.isFinite(val) ? val : null;
  }
  return null;
}

/**
 * Expand a single search token using phonetic/synonym aliases
 */
function expandTokenAliases(token: string): string[] {
  const results: string[] = [];
  if (PHONETIC_ALIASES[token]) {
    results.push(...PHONETIC_ALIASES[token]);
  }
  // Also allow prefix matching on aliases when token is >= 2 latin chars (e.g. "cof" -> coffee -> កាហ្វេ)
  if (/^[a-z]{2,}$/.test(token)) {
    for (const [key, vals] of Object.entries(PHONETIC_ALIASES)) {
      if (key.startsWith(token) && key !== token) {
        results.push(...vals);
      }
    }
  }
  return results;
}

/**
 * Build a popularity map (itemId -> total quantity ordered across receipts + active tables)
 */
export function buildPopularityMap(
  receipts: SaleReceipt[],
  ordersByTableId?: Record<string, OrderItem[]>
): Record<string, number> {
  const counts: Record<string, number> = {};

  for (const rec of receipts) {
    if (!Array.isArray(rec.items)) continue;
    for (const it of rec.items) {
      if (!it.itemId) continue;
      counts[it.itemId] = (counts[it.itemId] || 0) + (Number(it.quantity) || 1);
    }
  }

  if (ordersByTableId) {
    for (const items of Object.values(ordersByTableId)) {
      if (!Array.isArray(items)) continue;
      for (const it of items) {
        if (!it.itemId) continue;
        counts[it.itemId] = (counts[it.itemId] || 0) + (Number(it.quantity) || 1);
      }
    }
  }

  return counts;
}

export interface SmartSearchOptions {
  query?: string;
  scope?: MenuScope;
  category?: string;
  initialLetter?: string;
  popularityMap?: Record<string, number>;
}

/**
 * Compute match relevance score for a single FoodItem against a normalized query.
 * Returns 0 if not a match.
 */
function scoreFoodMatch(item: FoodItem, rawQuery: string): number {
  const q = normalizeSearchText(rawQuery);
  if (!q) return 1;

  const nameNorm = normalizeSearchText(item.name);
  const nameCompact = nameNorm.replace(/\s+/g, '');
  const codeNorm = normalizeSearchText(item.shortCode || '');
  const catNorm = normalizeSearchText(item.category || '');
  const letterNorm = normalizeSearchText(item.initialLetter || item.name.charAt(0));

  const qSkeleton = toConsonantSkeleton(q);
  const nameSkeleton = toConsonantSkeleton(nameNorm);
  const codeSkeleton = toConsonantSkeleton(codeNorm);

  let score = 0;

  // 1. Exact shortCode match (highest priority for rapid cashier typing)
  if (codeNorm && codeNorm === q) {
    score = Math.max(score, 1000);
  } else if (codeNorm && codeNorm.startsWith(q)) {
    score = Math.max(score, 880);
  } else if (codeSkeleton && qSkeleton && codeSkeleton === qSkeleton) {
    score = Math.max(score, 850);
  } else if (codeNorm && codeNorm.includes(q)) {
    score = Math.max(score, 740);
  }

  // 2. Direct name match
  if (nameNorm === q || nameCompact === q.replace(/\s+/g, '')) {
    score = Math.max(score, 950);
  } else if (nameNorm.startsWith(q) || nameCompact.startsWith(q.replace(/\s+/g, ''))) {
    score = Math.max(score, 800);
  } else if (nameNorm.includes(q) || nameCompact.includes(q.replace(/\s+/g, ''))) {
    score = Math.max(score, 680);
  }

  // 3. Initial letter match
  if (q.length === 1 && letterNorm === q) {
    score = Math.max(score, 760);
  }

  // 4. Consonant-skeleton match (Khmer shorthand without vowels, e.g. "បឆគ" -> "បាយឆាសាច់គោ")
  if (qSkeleton.length >= 1) {
    if (nameSkeleton.startsWith(qSkeleton)) {
      score = Math.max(score, 620);
    } else if (nameSkeleton.includes(qSkeleton)) {
      score = Math.max(score, 540);
    } else if (qSkeleton.length >= 2 && isSubsequence(qSkeleton, nameSkeleton)) {
      score = Math.max(score, 460);
    }
  }

  // 5. Phonetic / English-to-Khmer alias match (e.g. "cafe" -> កាហ្វេ, "bay" -> បាយ)
  const fullAliases = expandTokenAliases(q);
  for (const alias of fullAliases) {
    const aNorm = normalizeSearchText(alias);
    if (nameNorm.startsWith(aNorm)) {
      score = Math.max(score, 660);
    } else if (nameNorm.includes(aNorm) || catNorm.includes(aNorm)) {
      score = Math.max(score, 560);
    }
  }

  // 6. Multi-word unordered token matching (e.g. "គោ ឆា", "beef fried", "ice cafe")
  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length > 1) {
    let allTokensMatch = true;
    for (const tok of tokens) {
      const tokSkel = toConsonantSkeleton(tok);
      const tokAliases = expandTokenAliases(tok);
      const tokenHits =
        nameNorm.includes(tok) ||
        codeNorm.includes(tok) ||
        catNorm.includes(tok) ||
        (tokSkel.length >= 1 && (nameSkeleton.includes(tokSkel) || isSubsequence(tokSkel, nameSkeleton))) ||
        tokAliases.some((a) => nameNorm.includes(a) || catNorm.includes(a));
      if (!tokenHits) {
        allTokensMatch = false;
        break;
      }
    }
    if (allTokensMatch) {
      score = Math.max(score, 600);
    }
  }

  // 7. Exact or prefix price search (e.g. "5000", "5k", "14000")
  const priceTarget = parsePriceQuery(q);
  if (priceTarget !== null) {
    if (item.sellingPrice === priceTarget) {
      score = Math.max(score, 520);
    } else if (String(item.sellingPrice).startsWith(String(priceTarget))) {
      score = Math.max(score, 340);
    }
  }

  // 8. Category fallback match
  if (catNorm.includes(q)) {
    score = Math.max(score, 300);
  }

  return score;
}

/**
 * Ultra-fast smart search & filter across foods and drinks.
 * Supports: Khmer full/partial name, vowel-free Khmer consonant shorthand,
 * shortCode, initial letter, Latin/Khmer phonetic aliases, price, scope (food/drink/popular),
 * and popularity-boosted ranking.
 */
export function smartSearchFoods(
  foods: FoodItem[],
  options: SmartSearchOptions = {}
): FoodItem[] {
  const {
    query = '',
    scope = 'all',
    category = 'ទាំងអស់',
    initialLetter = '',
    popularityMap = {},
  } = options;

  let candidates = foods.filter((f) => !f.deleted);

  // 1. Scope filter (Food vs Drink)
  if (scope === 'food') {
    candidates = candidates.filter((item) => !isDrinkItem(item));
  } else if (scope === 'drink') {
    candidates = candidates.filter((item) => isDrinkItem(item));
  }

  // 2. Category filter (skip category restriction if user is searching globally in 'all' or if category is ទាំងអស់)
  if (category && category !== 'ទាំងអស់') {
    candidates = candidates.filter((item) => item.category === category);
  }

  // 3. Initial letter filter
  if (initialLetter) {
    const starts: FoodItem[] = [];
    const contains: FoodItem[] = [];
    for (const item of candidates) {
      const firstChar = (item.initialLetter || item.name.charAt(0)).trim();
      if (firstChar === initialLetter || item.name.startsWith(initialLetter)) {
        starts.push(item);
      } else if (item.name.includes(initialLetter)) {
        contains.push(item);
      }
    }
    candidates = [...starts, ...contains];
  }

  const trimmedQuery = query.trim();

  // 4. If searching with a query -> score & rank
  if (trimmedQuery) {
    const scored: { item: FoodItem; score: number; pop: number }[] = [];
    for (const item of candidates) {
      const baseScore = scoreFoodMatch(item, trimmedQuery);
      if (baseScore > 0) {
        const pop = popularityMap[item.id] || 0;
        scored.push({
          item,
          score: baseScore + Math.min(100, pop * 3),
          pop,
        });
      }
    }
    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.pop !== a.pop) return b.pop - a.pop;
      return a.item.name.localeCompare(b.item.name, 'km');
    });
    return scored.map((s) => s.item);
  }

  // 5. If scope === 'popular' (no query) -> sort by order frequency descending
  if (scope === 'popular') {
    return [...candidates].sort((a, b) => {
      const popA = popularityMap[a.id] || 0;
      const popB = popularityMap[b.id] || 0;
      if (popB !== popA) return popB - popA;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }

  return candidates;
}

/**
 * Recent searches stored safely in localStorage
 */
export function getRecentSearches(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, MAX_RECENT_SEARCHES);
    }
    return [];
  } catch {
    return [];
  }
}

export function addRecentSearch(term: string): string[] {
  const clean = term.trim();
  if (!clean) return getRecentSearches();
  const existing = getRecentSearches().filter((s) => s.toLowerCase() !== clean.toLowerCase());
  const next = [clean, ...existing].slice(0, MAX_RECENT_SEARCHES);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }
  return next;
}

export function clearRecentSearches(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(RECENT_SEARCHES_KEY);
  } catch {
    // Ignore
  }
}
