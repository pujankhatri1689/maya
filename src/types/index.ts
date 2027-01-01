export type PackId =
  | 'everyday'
  | 'words'
  | 'polite'
  | 'slang'
  | 'playful'
  | 'flirty'
  | 'intimate'
  | 'daily';

export type VibeTag =
  | 'word'
  | 'everyday'
  | 'food'
  | 'feelings'
  | 'text'
  | 'slang'
  | 'polite'
  | 'teasing'
  | 'flirty'
  | 'intimate';

export type NeuralVoiceId = 'hemkala' | 'sagar';

export interface PhraseEntry {
  id: string;
  /** Natural Romanized Nepali (Nepanglish) displayed in the UI */
  neText: string;
  /** Devanagari script used strictly by generate-audio.py for native neural speech */
  spokenNe: string;
  /** Natural English meaning */
  en: string;
  /** Literal word-by-word gloss to make it stick */
  literal: string;
  /** Syllable breakdown with stress in CAPS */
  syllables: string;
  /** Primary pack for browsing */
  pack: PackId;
  /** Vibe tags used by filter chips and related-match ranking */
  tags: VibeTag[];
  /** Optional WhatsApp/chat shorthand */
  shorthand?: string;
  /** Optional "too stiff / textbook" warning */
  tooStiff?: string;
  /** Optional context or when to drop this line */
  context?: string;
  /** Extra English/Nepali/slang keywords for offline smart search */
  keywords: string[];
  /** Optional manual pronunciation tip (supplements auto-detected tips) */
  pronunciationTip?: string;
}

export interface PackMeta {
  id: PackId;
  label: string;
  tagline: string;
  accent: 'rose' | 'sage' | 'amber';
}

export interface UserSettings {
  neuralVoice: NeuralVoiceId;
  preferredRate: number;
  preferredVoiceURI: string | null;
  showSyllables: boolean;
}

export interface SearchMatch {
  entry: PhraseEntry;
  score: number;
  matchedOn: 'phrase' | 'meaning' | 'slang' | 'keyword' | 'fuzzy';
}

export interface SearchOutput {
  best: SearchMatch[];
  related: SearchMatch[];
  total: number;
}

export type TabId = 'search' | 'vibes' | 'saved';
