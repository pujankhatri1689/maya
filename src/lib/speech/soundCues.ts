export interface SoundCue {
  id: string;
  label: string;
  hint: string;
}

/**
 * Automatically detects helpful Nepali pronunciation cues tailored for
 * English & Indonesian speakers reading Romanized Nepali (Nepanglish).
 */
export function detectSoundCues(neText: string): SoundCue[] {
  const lower = neText.toLowerCase();
  const cues: SoundCue[] = [];

  if (/\b(kh|gh|chh|th|dh|ph|bh)|[a-z](kh|gh|chh|dh|bh)/i.test(lower)) {
    cues.push({
      id: 'aspirated',
      label: 'breath + h',
      hint: 'In Nepali, pairs like kh, gh, bh, dh, th, ph have a light puff of air right after the consonant (khana ≠ kana).',
    });
  }

  if (/aa/.test(lower)) {
    cues.push({
      id: 'long-aa',
      label: 'aa vs a',
      hint: '“aa” is a clear open “ah” (naam, yaad, aaja), while a single unstressed “a” sounds softer like “uh” (ma, cha, garchu).',
    });
  }

  if (/au|ai/.test(lower)) {
    cues.push({
      id: 'diphthong',
      label: 'au / ai',
      hint: 'Blend vowels smoothly: “au” sounds like “ow” in “now” (khayau, chau), and “ai” sounds like “eye” (sanchai, malai).',
    });
  }

  if (/r/.test(lower)) {
    cues.push({
      id: 'tapped-r',
      label: 'tap r',
      hint: 'Give “r” a quick, light single tap with the tip of your tongue — super similar to Indonesian “r”.',
    });
  }

  if (/ng/.test(lower)) {
    cues.push({
      id: 'ng',
      label: 'ng',
      hint: 'Soft “ng” as in “sing” — keep it smooth with no hard “g” pop (sanga, angalo).',
    });
  }

  return cues.slice(0, 3);
}

/** Splits a Romanized Nepali phrase into tappable word tokens. */
export function splitTappableWords(neText: string): { display: string; spoken: string }[] {
  return neText
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => ({
      display: token,
      spoken: token.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}'’]+$/gu, ''),
    }))
    .filter((w) => w.spoken.length > 0);
}
