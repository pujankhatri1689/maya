export interface MicWordScore {
  word: string;
  status: 'match' | 'close' | 'miss';
}

export interface MicCheckResult {
  transcript: string;
  words: MicWordScore[];
  scorePercent: number;
}

const NEPANGLISH_EQUIV: Record<string, string> = {
  k: 'ke',
  chha: 'cha',
  chhau: 'chau',
  garchhu: 'garchu',
  garchha: 'garcha',
  hunchha: 'huncha',
  tm: 'timi',
  tapain: 'tapai',
  yad: 'yaad',
  tha: 'thaha',
  dhanyabad: 'dhanyabaad',
  sanchei: 'sanchai',
  pachi: 'pachhi',
  bistari: 'bistaarai',
  chhito: 'chito',
  sakyo: 'sakyoo',
  pani: 'paani',
  ksto: 'kasto',
};

function normalizeToken(token: string): string {
  const cleaned = token
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]/g, '');
  return NEPANGLISH_EQUIV[cleaned] ?? cleaned;
}

function isClose(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (Math.abs(a.length - b.length) > 2) return false;
  if (a.includes(b) || b.includes(a)) return true;

  let diff = 0;
  const minLen = Math.min(a.length, b.length);
  for (let i = 0; i < minLen; i++) {
    if (a[i] !== b[i]) diff++;
  }
  diff += Math.abs(a.length - b.length);
  return diff <= 1 || (minLen >= 5 && diff <= 2);
}

/** Scores a speech recognition transcript against the Romanized or Devanagari target. */
export function evaluateTranscript(
  targetDisplay: string,
  transcript: string,
  targetDevanagari?: string,
): MicCheckResult {
  const targetDisplayWords = targetDisplay.split(/\s+/).filter(Boolean);
  const hasDevanagari = /[\u0900-\u097F]/.test(transcript);

  if (hasDevanagari && targetDevanagari) {
    const devTargetWords = targetDevanagari
      .replace(/[।,?!.]/g, '')
      .split(/\s+/)
      .filter(Boolean);
    const heardDev = transcript
      .replace(/[।,?!.]/g, '')
      .split(/\s+/)
      .filter(Boolean);

    let points = 0;
    const words: MicWordScore[] = targetDisplayWords.map((rawWord, idx) => {
      const devTarget = devTargetWords[idx] ?? '';
      if (!devTarget) return { word: rawWord, status: 'close' };
      if (heardDev.includes(devTarget)) {
        points += 1;
        return { word: rawWord, status: 'match' };
      }
      if (heardDev.some((h) => h.includes(devTarget) || devTarget.includes(h))) {
        points += 0.6;
        return { word: rawWord, status: 'close' };
      }
      return { word: rawWord, status: 'miss' };
    });

    const denom = Math.max(1, targetDisplayWords.length);
    return { transcript, words, scorePercent: Math.round((points / denom) * 100) };
  }

  const heardTokens = transcript
    .split(/\s+/)
    .map((w) => normalizeToken(w))
    .filter(Boolean);

  let points = 0;
  const words: MicWordScore[] = targetDisplayWords.map((rawWord) => {
    const normTarget = normalizeToken(rawWord);
    if (!normTarget) return { word: rawWord, status: 'match' };

    if (heardTokens.includes(normTarget)) {
      points += 1;
      return { word: rawWord, status: 'match' };
    }
    if (heardTokens.some((h) => isClose(normTarget, h))) {
      points += 0.6;
      return { word: rawWord, status: 'close' };
    }
    return { word: rawWord, status: 'miss' };
  });

  const denom = Math.max(1, targetDisplayWords.length);
  return { transcript, words, scorePercent: Math.round((points / denom) * 100) };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getRecognitionCtor() !== null;
}

export function startNepaliRecognition(handlers: {
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (reason: string) => void;
  onEnd: () => void;
}): () => void {
  const Ctor = getRecognitionCtor();
  if (!Ctor) {
    handlers.onError('Speech check is not supported in this browser.');
    handlers.onEnd();
    return () => {};
  }

  let stopped = false;
  let finalText = '';
  const recognition = new Ctor();
  recognition.lang = 'ne-NP';
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  recognition.continuous = false;

  recognition.onresult = (event) => {
    let combined = '';
    for (let i = 0; i < event.results.length; i++) {
      const res = event.results[i];
      combined += res[0]?.transcript ?? '';
      if (res.isFinal) {
        finalText = combined.trim();
      }
    }
    const clean = combined.trim();
    if (clean) handlers.onInterim(clean);
  };

  recognition.onerror = (event) => {
    if (stopped) return;
    if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      handlers.onError('Microphone permission denied.');
    } else if (event.error === 'network') {
      handlers.onError('Mic check needs internet on Android. Use Record & Compare offline.');
    } else if (event.error === 'no-speech') {
      handlers.onError('Didn’t catch that — try speaking a bit closer to the mic.');
    } else {
      handlers.onError('Could not check audio right now.');
    }
  };

  recognition.onend = () => {
    if (!stopped && finalText) {
      handlers.onFinal(finalText);
    }
    handlers.onEnd();
  };

  try {
    recognition.start();
  } catch {
    handlers.onError('Could not start microphone.');
    handlers.onEnd();
  }

  return () => {
    stopped = true;
    try {
      recognition.abort();
    } catch {
      // Ignore abort errors
    }
  };
}
