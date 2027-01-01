import type { PackId, PhraseEntry } from '../types';
import { EVERYDAY_PHRASES } from './phrases-everyday';
import { CORE_WORDS } from './phrases-words';
import { MORE_EVERYDAY_AND_WORDS } from './phrases-more';
import { POLITE_PHRASES } from './phrases-polite';
import { SLANG_PHRASES } from './phrases-slang';
import { PLAYFUL_AND_DAILY_PHRASES } from './phrases-playful';
import { FLIRTY_AND_INTIMATE_PHRASES } from './phrases-flirty';

export const ALL_PHRASES: PhraseEntry[] = [
  ...EVERYDAY_PHRASES,
  ...CORE_WORDS,
  ...MORE_EVERYDAY_AND_WORDS,
  ...POLITE_PHRASES,
  ...SLANG_PHRASES,
  ...PLAYFUL_AND_DAILY_PHRASES,
  ...FLIRTY_AND_INTIMATE_PHRASES,
];

export const PHRASE_BY_ID: Map<string, PhraseEntry> = new Map(
  ALL_PHRASES.map((entry) => [entry.id, entry]),
);

export const VALID_PHRASE_IDS: Set<string> = new Set(PHRASE_BY_ID.keys());

export function getPhrasesByPack(pack: PackId): PhraseEntry[] {
  return ALL_PHRASES.filter((p) => p.pack === pack);
}

export { PACKS, FILTER_CHIPS, TAG_LABELS } from './packs';
