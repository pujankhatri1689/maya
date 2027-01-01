import type { PackMeta, VibeTag } from '../types';

export const PACKS: PackMeta[] = [
  {
    id: 'everyday',
    label: 'Everyday Convos',
    tagline: 'Small talk, ordering food, directions & normal stuff',
    accent: 'sage',
  },
  {
    id: 'words',
    label: 'Core Words',
    tagline: 'Verbs, feelings, time, numbers & everyday vocab',
    accent: 'sage',
  },
  {
    id: 'polite',
    label: 'Polite (Tapai)',
    tagline: 'Respectful Nepali for parents, elders & shops',
    accent: 'amber',
  },
  {
    id: 'slang',
    label: 'Slang & Flow',
    tagline: 'Real Kathmandu youth words & particles',
    accent: 'rose',
  },
  {
    id: 'playful',
    label: 'Playful & Teasing',
    tagline: 'Light banter, jokes & call-outs',
    accent: 'amber',
  },
  {
    id: 'daily',
    label: 'Daily Texts & Replies',
    tagline: 'Quick updates, check-ins & normal replies',
    accent: 'sage',
  },
  {
    id: 'flirty',
    label: 'Flirty & Sweet',
    tagline: 'Natural affection for him, zero cringe',
    accent: 'rose',
  },
  {
    id: 'intimate',
    label: 'Close & Intimate',
    tagline: 'Warm, simple lines for close moments',
    accent: 'rose',
  },
];

export const TAG_LABELS: Record<VibeTag, string> = {
  word: 'Word',
  everyday: 'Everyday',
  food: 'Food',
  feelings: 'Feelings',
  text: 'Text',
  slang: 'Slang',
  polite: 'Polite',
  teasing: 'Teasing',
  flirty: 'Flirty',
  intimate: 'Intimate',
};

export const FILTER_CHIPS: { id: 'all' | VibeTag; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'word', label: 'Words' },
  { id: 'everyday', label: 'Everyday' },
  { id: 'food', label: 'Food' },
  { id: 'feelings', label: 'Feelings' },
  { id: 'text', label: 'Text' },
  { id: 'slang', label: 'Slang' },
  { id: 'polite', label: 'Polite' },
  { id: 'teasing', label: 'Teasing' },
  { id: 'flirty', label: 'Flirty' },
  { id: 'intimate', label: 'Intimate' },
];
