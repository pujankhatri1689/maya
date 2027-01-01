import { ALL_PHRASES } from '../../data';
import type { PhraseEntry, SearchMatch, SearchOutput, VibeTag } from '../../types';

const MAX_QUERY_LENGTH = 100;

/**
 * Romanized Nepali (Nepanglish) spelling variants & English synonym groups.
 * Pure string matching (no dynamic RegExp) for zero ReDoS risk.
 */
const SYNONYM_GROUPS: string[][] = [
  ['k', 'ke', 'what'],
  ['cha', 'chha', 'is'],
  ['chau', 'chhau', 'are'],
  ['garchu', 'garchhu'],
  ['huncha', 'hunchha', 'okay', 'sure'],
  ['timi', 'tm', 'you'],
  ['timro', 'your'],
  ['tapai', 'tapain', 'polite', 'respect'],
  ['ramro', 'ramri', 'pretty', 'handsome', 'beautiful', 'cute', 'good', 'nice'],
  ['maya', 'love', 'darling', 'babe'],
  ['yaad', 'yad', 'miss', 'miss you'],
  ['khana', 'food', 'eat', 'meal', 'bhok', 'hungry'],
  ['tirkha', 'thirsty', 'drink', 'paani', 'pani', 'water'],
  ['sanchai', 'sanchei', 'fine', 'well', 'how are you'],
  ['kasto', 'ksto', 'how'],
  ['dhanyabaad', 'dhanyabad', 'thanks', 'thank you'],
  ['maaf', 'sorry', 'excuse me'],
  ['thaha', 'tha', 'know'],
  ['jhyau', 'bored', 'boring', 'lazy'],
  ['babal', 'khatra', 'dammi', 'awesome', 'cool', 'amazing'],
  ['momo', 'chiya', 'tea', 'coffee', 'kofi', 'cafe'],
  ['bholi', 'tomorrow'],
  ['hijo', 'yesterday'],
  ['aaja', 'aja', 'today'],
  ['ahile', 'now'],
  ['pachi', 'pachhi', 'later'],
  ['paisa', 'kati', 'price', 'how much', 'money', 'cost'],
  ['angalo', 'hug', 'cuddle'],
  ['chumma', 'kiss'],
  ['suta', 'sutnu', 'sleep', 'nindra', 'sleepy', 'goodnight'],
  ['morning', 'bihana', 'uthyau', 'wake up'],
  ['ris', 'risako', 'angry', 'mad'],
  ['khushi', 'happy', 'glad'],
  ['dukhi', 'sad', 'upset'],
  ['thakai', 'tired'],
  ['sathi', 'friend'],
  ['ghar', 'home', 'house'],
  ['namaste', 'hello', 'hi', 'greeting'],
  ['bye', 'jau', 'bhetamla', 'bhetaula', 'take care'],
  ['bhet', 'bhetnu', 'bhetam', 'meet'],
  ['piro', 'spicy'],
  ['mitho', 'delicious', 'tasty', 'sweet'],
  ['mahango', 'expensive'],
  ['sasto', 'cheap'],
  ['tato', 'hot', 'garmi'],
  ['chiso', 'cold', 'jado'],
  ['naam', 'nam', 'name'],
  ['kina', 'why'],
  ['kata', 'kaha', 'where'],
  ['kahile', 'when'],
  ['six', 'chha', '6'],
  ['seven', 'saat', '7'],
  ['eight', 'aath', '8'],
  ['nine', 'nau', '9'],
  ['twenty', 'bis', '20'],
  ['fifty', 'pachas', '50'],
  ['sunday', 'aaitabar'],
  ['monday', 'sombar'],
  ['tuesday', 'mangalbar'],
  ['wednesday', 'budhabar'],
  ['thursday', 'bihibar'],
  ['friday', 'sukrabar'],
  ['saturday', 'sanibar'],
  ['mom', 'mother', 'ama'],
  ['dad', 'father', 'buwa'],
  ['birthday', 'janmadin', 'subhakamana'],
  ['congrats', 'congratulations', 'badhai'],
  ['headache', 'tauko', 'dukh'],
  ['medicine', 'ausadhi'],
  ['wifi', 'internet', 'password'],
  ['battery', 'charge', 'phone'],
  ['clothes', 'outfit', 'luga'],
  ['movie', 'cinema'],
  ['traffic', 'jam'],
  ['weather', 'mausam'],
];

const SYNONYM_MAP: Map<string, string[]> = new Map();
for (const group of SYNONYM_GROUPS) {
  for (const term of group) {
    const existing = SYNONYM_MAP.get(term) ?? [];
    for (const peer of group) {
      if (peer !== term && !existing.includes(peer)) {
        existing.push(peer);
      }
    }
    SYNONYM_MAP.set(term, existing);
  }
}

interface IndexedEntry {
  entry: PhraseEntry;
  neLower: string;
  neWords: string[];
  shorthandLower: string;
  enLower: string;
  literalLower: string;
  contextLower: string;
  keywordsLower: string[];
  allSearchable: string;
}

function normalize(input: string): string {
  return input
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const INDEX: IndexedEntry[] = ALL_PHRASES.map((entry) => {
  const neLower = normalize(entry.neText);
  const shorthandLower = entry.shorthand ? normalize(entry.shorthand) : '';
  const enLower = normalize(entry.en);
  const literalLower = normalize(entry.literal);
  const contextLower = entry.context ? normalize(entry.context) : '';
  const keywordsLower = entry.keywords.map((k) => normalize(k));
  const neWords = neLower.split(' ').filter(Boolean);

  return {
    entry,
    neLower,
    neWords,
    shorthandLower,
    enLower,
    literalLower,
    contextLower,
    keywordsLower,
    allSearchable: [neLower, shorthandLower, enLower, literalLower, contextLower, ...keywordsLower].join(' '),
  };
});

/** Bounded Levenshtein distance with early exit for fast offline typo tolerance. */
function isWithinEditDistance(a: string, b: string, maxDist: number): boolean {
  if (Math.abs(a.length - b.length) > maxDist) return false;
  if (a === b) return true;

  const rows = a.length + 1;
  const cols = b.length + 1;
  let prev = new Array<number>(cols);
  let curr = new Array<number>(cols);

  for (let j = 0; j < cols; j++) prev[j] = j;

  for (let i = 1; i < rows; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j < cols; j++) {
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > maxDist) return false;
    [prev, curr] = [curr, prev];
  }

  return prev[cols - 1] <= maxDist;
}

function expandTerms(query: string): string[] {
  const expanded = new Set<string>();
  const direct = SYNONYM_MAP.get(query);
  if (direct) {
    for (const s of direct) expanded.add(s);
  }
  const tokens = query.split(' ').filter((t) => t.length >= 2);
  for (const token of tokens) {
    const peers = SYNONYM_MAP.get(token);
    if (peers) {
      for (const p of peers) expanded.add(p);
    }
  }
  return Array.from(expanded);
}

function scoreEntry(item: IndexedEntry, q: string, tokens: string[], expanded: string[]): SearchMatch | null {
  let score = 0;
  let matchedOn: SearchMatch['matchedOn'] = 'keyword';

  if (item.neLower === q || item.shorthandLower === q) {
    score += 140;
    matchedOn = 'phrase';
  } else if (item.neLower.startsWith(q) || (item.shorthandLower && item.shorthandLower.startsWith(q))) {
    score += 105;
    matchedOn = 'phrase';
  } else if (item.neLower.includes(q)) {
    score += 85;
    matchedOn = 'phrase';
  } else if (item.shorthandLower && item.shorthandLower.includes(q)) {
    score += 78;
    matchedOn = 'slang';
  }

  if (item.enLower === q) {
    score += 110;
    if (score < 120) matchedOn = 'meaning';
  } else if (item.enLower.includes(q)) {
    score += 70;
    if (matchedOn === 'keyword') matchedOn = 'meaning';
  }

  if (item.keywordsLower.some((k) => k === q)) {
    score += 68;
  } else if (item.keywordsLower.some((k) => k.includes(q))) {
    score += 48;
  }
  if (item.literalLower.includes(q) || item.contextLower.includes(q)) {
    score += 24;
  }

  if (tokens.length > 1) {
    let tokenHits = 0;
    for (const token of tokens) {
      if (item.allSearchable.includes(token)) {
        tokenHits++;
        score += 18;
      }
    }
    if (tokenHits === tokens.length) {
      score += 36;
    }
  }

  let synHits = 0;
  for (const syn of expanded) {
    if (syn.length < 2) continue;
    if (item.neWords.includes(syn) || item.keywordsLower.includes(syn)) {
      synHits++;
      score += synHits <= 2 ? 32 : 10;
      if (score < 60) matchedOn = 'slang';
    } else if (item.enLower.includes(syn) || item.neLower.includes(syn)) {
      synHits++;
      score += synHits <= 2 ? 18 : 6;
    }
  }

  if (score === 0 && q.length >= 4) {
    const maxDist = q.length >= 6 ? 2 : 1;
    const candidates = [...item.neWords, ...item.keywordsLower];
    for (const token of tokens.length > 0 ? tokens : [q]) {
      if (token.length < 4) continue;
      if (candidates.some((cand) => cand.length >= 3 && isWithinEditDistance(token, cand, maxDist))) {
        score += 28;
        matchedOn = 'fuzzy';
        break;
      }
    }
  }

  if (score <= 0) return null;
  return { entry: item.entry, score, matchedOn };
}

export function searchPhrases(rawQuery: string, activeFilter: 'all' | VibeTag = 'all'): SearchOutput {
  const safeRaw = rawQuery.slice(0, MAX_QUERY_LENGTH);
  const q = normalize(safeRaw);

  const filterMatch = (entry: PhraseEntry): boolean =>
    activeFilter === 'all' || entry.tags.includes(activeFilter);

  if (!q) {
    const filtered = ALL_PHRASES.filter(filterMatch);
    return {
      best: filtered.map((entry) => ({ entry, score: 100, matchedOn: 'phrase' })),
      related: [],
      total: filtered.length,
    };
  }

  const tokens = q.split(' ').filter(Boolean);
  const expanded = expandTerms(q);

  const scored: SearchMatch[] = [];
  for (const item of INDEX) {
    if (!filterMatch(item.entry)) continue;
    const hit = scoreEntry(item, q, tokens, expanded);
    if (hit) scored.push(hit);
  }

  scored.sort((a, b) => b.score - a.score || a.entry.neText.localeCompare(b.entry.neText));

  const best = scored.slice(0, 10);
  const bestIds = new Set(best.map((m) => m.entry.id));

  let related = scored.slice(10, 22);
  if (related.length < 6 && best.length > 0) {
    const sharedTags = new Set<VibeTag>();
    for (const m of best.slice(0, 3)) {
      for (const t of m.entry.tags) sharedTags.add(t);
    }
    const existingRelatedIds = new Set(related.map((m) => m.entry.id));
    const extras: SearchMatch[] = [];

    for (const entry of ALL_PHRASES) {
      if (bestIds.has(entry.id) || existingRelatedIds.has(entry.id) || !filterMatch(entry)) continue;
      let overlap = 0;
      for (const t of entry.tags) {
        if (sharedTags.has(t)) overlap++;
      }
      if (overlap >= 2) {
        extras.push({ entry, score: overlap * 10, matchedOn: 'keyword' });
      }
    }
    extras.sort((a, b) => b.score - a.score);
    related = [...related, ...extras.slice(0, 8 - related.length)];
  }

  return {
    best,
    related,
    total: scored.length,
  };
}
