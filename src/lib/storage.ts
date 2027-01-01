import { VALID_PHRASE_IDS } from '../data';
import type { NeuralVoiceId, UserSettings } from '../types';

const SAVED_KEY = 'maya.saved.v1';
const RECENT_KEY = 'maya.recent.v1';
const SETTINGS_KEY = 'maya.settings.v1';
const MAX_SAVED = 200;
const MAX_RECENT = 20;

export const DEFAULT_SETTINGS: UserSettings = {
  neuralVoice: 'hemkala',
  preferredRate: 1.0,
  preferredVoiceURI: null,
  showSyllables: true,
};

function readValidatedIdList(key: string, maxLen: number): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of parsed) {
      if (typeof item === 'string' && VALID_PHRASE_IDS.has(item) && !seen.has(item)) {
        seen.add(item);
        out.push(item);
        if (out.length >= maxLen) break;
      }
    }
    return out;
  } catch {
    return [];
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Gracefully ignore storage quota / private-mode restrictions
  }
}

export function loadSavedIds(): string[] {
  return readValidatedIdList(SAVED_KEY, MAX_SAVED);
}

export function saveSavedIds(ids: string[]): void {
  writeJson(SAVED_KEY, ids.slice(0, MAX_SAVED));
}

export function loadRecentIds(): string[] {
  return readValidatedIdList(RECENT_KEY, MAX_RECENT);
}

export function saveRecentIds(ids: string[]): void {
  writeJson(RECENT_KEY, ids.slice(0, MAX_RECENT));
}

export function loadSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return DEFAULT_SETTINGS;
    const obj = parsed as Record<string, unknown>;

    const neuralVoice: NeuralVoiceId =
      obj.neuralVoice === 'hemkala' || obj.neuralVoice === 'sagar'
        ? obj.neuralVoice
        : DEFAULT_SETTINGS.neuralVoice;

    const rate =
      typeof obj.preferredRate === 'number' &&
      Number.isFinite(obj.preferredRate) &&
      obj.preferredRate >= 0.5 &&
      obj.preferredRate <= 1.35
        ? obj.preferredRate
        : DEFAULT_SETTINGS.preferredRate;

    const voiceURI =
      typeof obj.preferredVoiceURI === 'string' && obj.preferredVoiceURI.length <= 200
        ? obj.preferredVoiceURI
        : null;

    const showSyllables =
      typeof obj.showSyllables === 'boolean'
        ? obj.showSyllables
        : DEFAULT_SETTINGS.showSyllables;

    return { neuralVoice, preferredRate: rate, preferredVoiceURI: voiceURI, showSyllables };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: UserSettings): void {
  writeJson(SETTINGS_KEY, settings);
}
