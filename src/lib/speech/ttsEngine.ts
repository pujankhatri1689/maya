import type { NeuralVoiceId } from '../../types';

export type { NeuralVoiceId };

export interface RankedVoice {
  voice: SpeechSynthesisVoice;
  isNepali: boolean;
  isLocal: boolean;
  label: string;
}

export interface SpeakOptions {
  phraseId?: string;
  word?: string;
  neuralVoice?: NeuralVoiceId;
  rate?: number;
  voiceURI?: string | null;
  onStart?: () => void;
  onEnd?: () => void;
}

let currentAudio: HTMLAudioElement | null = null;
let currentRequestToken = 0;
const audioCache = new Map<string, HTMLAudioElement>();

function getSynth(): SpeechSynthesis | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  return window.speechSynthesis;
}

function clampRate(rate: number): number {
  return Math.min(1.35, Math.max(0.5, rate));
}

function toWordSlug(word: string): string {
  return word.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function resolveNeuralAudioUrl(options: SpeakOptions): string | null {
  const voice: NeuralVoiceId = options.neuralVoice === 'sagar' ? 'sagar' : 'hemkala';
  const base = import.meta.env.BASE_URL || '/';
  if (options.phraseId) {
    return `${base}audio/${voice}/${options.phraseId}.mp3`;
  }
  if (options.word) {
    const slug = toWordSlug(options.word);
    if (slug) {
      return `${base}audio/words/${voice}/${slug}.mp3`;
    }
  }
  return null;
}

function getOrCreateAudio(url: string): HTMLAudioElement {
  const cached = audioCache.get(url);
  if (cached) return cached;
  const audio = new Audio(url);
  audio.preload = 'auto';
  audioCache.set(url, audio);
  return audio;
}

function detachHandlers(audio: HTMLAudioElement): void {
  audio.onplaying = null;
  audio.onended = null;
  audio.onerror = null;
}

/** Lists and ranks Nepali system voices (used only as fallback). */
export function getNepaliVoices(): RankedVoice[] {
  const synth = getSynth();
  if (!synth) return [];

  const voices = synth.getVoices();
  const nepali = voices.filter((v) => v.lang.toLowerCase().startsWith('ne'));

  return nepali
    .map((voice) => ({
      voice,
      isNepali: true,
      isLocal: voice.localService,
      label: `${voice.name}${voice.localService ? ' · Offline' : ' · Online'}`,
    }))
    .sort((a, b) => {
      if (a.isLocal !== b.isLocal) return a.isLocal ? -1 : 1;
      const aExact = a.voice.lang.toLowerCase() === 'ne-np';
      const bExact = b.voice.lang.toLowerCase() === 'ne-np';
      if (aExact !== bExact) return aExact ? -1 : 1;
      return a.voice.name.localeCompare(b.voice.name);
    });
}

function selectVoice(preferredURI?: string | null): SpeechSynthesisVoice | undefined {
  const ranked = getNepaliVoices();
  if (preferredURI) {
    const match = ranked.find((r) => r.voice.voiceURI === preferredURI);
    if (match) return match.voice;
  }
  return ranked[0]?.voice;
}

export function cancelSpeech(): void {
  currentRequestToken += 1;
  if (currentAudio) {
    detachHandlers(currentAudio);
    try {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch {
      // Ignore audio reset errors
    }
    currentAudio = null;
  }
  const synth = getSynth();
  if (!synth) return;
  try {
    synth.cancel();
  } catch {
    // Ignore restricted environment errors
  }
}

function speakWithSynthesisFallback(
  text: string,
  options: SpeakOptions,
  requestToken: number,
  didStart: () => boolean,
  markStarted: () => void,
  finish: () => void,
): void {
  if (requestToken !== currentRequestToken) return;
  const synth = getSynth();
  if (!synth) {
    finish();
    return;
  }

  const cleanText = text.trim();
  if (!cleanText) {
    finish();
    return;
  }

  try {
    synth.cancel();
  } catch {
    finish();
    return;
  }

  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.lang = 'ne-NP';
  utterance.rate = Math.min(1.4, Math.max(0.45, options.rate ?? 0.92));

  utterance.onend = () => {
    if (requestToken === currentRequestToken) finish();
  };
  utterance.onerror = () => {
    if (requestToken === currentRequestToken) finish();
  };

  const fire = () => {
    if (requestToken !== currentRequestToken) return;
    const voice = selectVoice(options.voiceURI);
    if (voice) utterance.voice = voice;
    if (!didStart()) {
      markStarted();
      options.onStart?.();
    }
    try {
      synth.speak(utterance);
    } catch {
      finish();
    }
  };

  if (synth.getVoices().length === 0 && typeof synth.addEventListener === 'function') {
    let handled = false;
    const onVoicesChanged = () => {
      if (handled) return;
      handled = true;
      synth.removeEventListener('voiceschanged', onVoicesChanged);
      fire();
    };
    synth.addEventListener('voiceschanged', onVoicesChanged);
    window.setTimeout(() => {
      if (!handled) {
        handled = true;
        synth.removeEventListener('voiceschanged', onVoicesChanged);
        fire();
      }
    }, 200);
    return;
  }

  fire();
}

export function speakNepali(text: string, options: SpeakOptions = {}): void {
  cancelSpeech();
  const requestToken = currentRequestToken;

  let started = false;
  let finished = false;

  const finish = () => {
    if (finished || requestToken !== currentRequestToken) return;
    finished = true;
    if (currentAudio) {
      detachHandlers(currentAudio);
      currentAudio = null;
    }
    options.onEnd?.();
  };

  const markStarted = () => {
    started = true;
  };
  const didStart = () => started;

  const audioUrl = resolveNeuralAudioUrl(options);
  if (!audioUrl || typeof Audio === 'undefined') {
    speakWithSynthesisFallback(text, options, requestToken, didStart, markStarted, finish);
    return;
  }

  const audio = getOrCreateAudio(audioUrl);
  detachHandlers(audio);
  currentAudio = audio;

  try {
    audio.currentTime = 0;
  } catch {
    // Ignore if metadata isn't loaded yet
  }

  const targetRate = clampRate(options.rate ?? 1.0);
  audio.playbackRate = targetRate;
  audio.preservesPitch = true;
  const webkitAudio = audio as HTMLAudioElement & { webkitPreservesPitch?: boolean };
  if ('webkitPreservesPitch' in webkitAudio) {
    webkitAudio.webkitPreservesPitch = true;
  }

  let fellBack = false;
  const triggerFallback = () => {
    if (fellBack || finished || requestToken !== currentRequestToken) return;
    fellBack = true;
    detachHandlers(audio);
    if (currentAudio === audio) {
      currentAudio = null;
    }
    speakWithSynthesisFallback(text, options, requestToken, didStart, markStarted, finish);
  };

  audio.onplaying = () => {
    if (requestToken !== currentRequestToken) return;
    if (!started) {
      started = true;
      options.onStart?.();
    }
  };

  audio.onended = () => {
    finish();
  };

  audio.onerror = () => {
    triggerFallback();
  };

  audio.play().then(
    () => {
      if (requestToken !== currentRequestToken) {
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {
          // Ignore
        }
        return;
      }
      if (!started) {
        started = true;
        options.onStart?.();
      }
    },
    () => {
      triggerFallback();
    },
  );
}

export function subscribeVoices(onVoices: (voices: RankedVoice[]) => void): () => void {
  const synth = getSynth();
  if (!synth) return () => {};

  const emit = () => onVoices(getNepaliVoices());
  emit();

  if (typeof synth.addEventListener === 'function') {
    synth.addEventListener('voiceschanged', emit);
    return () => synth.removeEventListener('voiceschanged', emit);
  }
  return () => {};
}
