import { useEffect, useRef, useState } from 'react';
import { Check, Download, Volume2, X } from 'lucide-react';
import { ALL_PHRASES } from '../data';
import type { NeuralVoiceId, UserSettings } from '../types';
import { speakNepali } from '../lib/speech/ttsEngine';

interface SettingsSheetProps {
  settings: UserSettings;
  onChange: (next: UserSettings) => void;
  onClose: () => void;
}

const VOICE_OPTIONS: { id: NeuralVoiceId; name: string; desc: string }[] = [
  { id: 'hemkala', name: 'Hemkala', desc: 'Female · Natural Nepali' },
  { id: 'sagar', name: 'Sagar', desc: 'Male · Natural Nepali' },
];

export function SettingsSheet({ settings, onChange, onClose }: SettingsSheetProps) {
  const [cacheState, setCacheState] = useState<'idle' | 'downloading' | 'done' | 'error'>('idle');
  const [cacheDoneCount, setCacheDoneCount] = useState(0);
  const cancelRef = useRef(false);

  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelRef.current = true;
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const previewVoice = (voice: NeuralVoiceId) => {
    speakNepali('Malai timro yaad aayo.', {
      phraseId: 'ev-02',
      neuralVoice: voice,
      rate: settings.preferredRate,
      voiceURI: settings.preferredVoiceURI,
    });
  };

  const handleDownloadOfflineAudio = async () => {
    if (cacheState === 'downloading') return;
    cancelRef.current = false;
    setCacheState('downloading');
    setCacheDoneCount(0);

    const base = import.meta.env.BASE_URL || '/';
    const voice = settings.neuralVoice;
    const total = ALL_PHRASES.length;
    const batchSize = 6;
    let completed = 0;
    let failed = 0;

    for (let i = 0; i < total; i += batchSize) {
      if (cancelRef.current) return;
      const batch = ALL_PHRASES.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (entry) => {
          const url = `${base}audio/${voice}/${entry.id}.mp3`;
          try {
            const res = await fetch(url, { credentials: 'same-origin' });
            if (res.ok) {
              await res.arrayBuffer();
            } else {
              failed += 1;
            }
          } catch {
            failed += 1;
          } finally {
            completed += 1;
          }
        }),
      );
      if (!cancelRef.current) {
        setCacheDoneCount(completed);
      }
    }

    if (!cancelRef.current) {
      setCacheState(failed > 0 && completed - failed === 0 ? 'error' : 'done');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-[2px] overscroll-none touch-none animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Audio & display settings"
    >
      <div
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto overscroll-contain touch-pan-y rounded-t-3xl border-t border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 pb-8 pt-3 animate-sheet-in safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--border-strong)]" />
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-semibold text-[var(--text-primary)]">Voice &amp; Display</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          <div>
            <p className="text-[12px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Neural Nepali Voice
            </p>
            <div className="mt-2 space-y-2">
              {VOICE_OPTIONS.map((opt) => {
                const active = settings.neuralVoice === opt.id;
                return (
                  <div
                    key={opt.id}
                    className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition-colors ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-base)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onChange({ ...settings, neuralVoice: opt.id });
                        setCacheState('idle');
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                        {opt.name}
                      </p>
                      <p className="text-[12px] text-[var(--text-secondary)]">{opt.desc}</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => previewVoice(opt.id)}
                      aria-label={`Test ${opt.name} voice`}
                      className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 text-[12.5px] font-semibold text-[#12100e] active:scale-95"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Test</span>
                    </button>
                  </div>
                );
              })}
            </div>
            <p className="mt-2 text-[11.5px] text-[var(--text-muted)]">
              Native neural Nepali clips — cached automatically for offline playback.
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[14px] font-medium text-[var(--text-primary)]">
                  Offline audio pack
                </p>
                <p className="text-[12px] text-[var(--text-muted)]">
                  {cacheState === 'downloading'
                    ? `Downloading… ${cacheDoneCount} / ${ALL_PHRASES.length}`
                    : cacheState === 'done'
                      ? `All ${ALL_PHRASES.length} phrases cached for offline`
                      : cacheState === 'error'
                        ? 'Couldn’t cache right now — check connection'
                        : `Pre-cache all ${ALL_PHRASES.length} ${settings.neuralVoice === 'hemkala' ? 'Hemkala' : 'Sagar'} phrases (~4 MB)`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleDownloadOfflineAudio()}
                disabled={cacheState === 'downloading'}
                className={`flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-[12.5px] font-semibold transition-colors disabled:opacity-65 ${
                  cacheState === 'done'
                    ? 'bg-[var(--sage-soft)] text-[var(--sage)]'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--border-strong)]'
                }`}
              >
                {cacheState === 'done' ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Saved</span>
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5" />
                    <span>{cacheState === 'downloading' ? 'Saving…' : 'Save'}</span>
                  </>
                )}
              </button>
            </div>
            {cacheState === 'downloading' && (
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                <div
                  className="h-full rounded-full bg-[var(--accent)] transition-all duration-150"
                  style={{ width: `${(cacheDoneCount / ALL_PHRASES.length) * 100}%` }}
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-4 py-3">
            <div>
              <p className="text-[14px] font-medium text-[var(--text-primary)]">Show syllable stress</p>
              <p className="text-[12px] text-[var(--text-muted)]">Under phrases in search results</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.showSyllables}
              onClick={() =>
                onChange({ ...settings, showSyllables: !settings.showSyllables })
              }
              className={`relative h-7 w-12 rounded-full transition-colors ${
                settings.showSyllables ? 'bg-[var(--accent)]' : 'bg-[var(--bg-elevated)]'
              }`}
            >
              <span
                className={`absolute top-1 h-5 w-5 rounded-full bg-[var(--text-primary)] transition-transform duration-150 ${
                  settings.showSyllables ? 'left-6' : 'left-1'
                }`}
              />
            </button>
          </div>

          <p className="text-center text-[11.5px] text-[var(--text-muted)]">
            100% private &amp; local · Zero accounts · Zero tracking
          </p>
        </div>
      </div>
    </div>
  );
}
