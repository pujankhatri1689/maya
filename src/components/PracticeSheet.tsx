import { useCallback, useEffect, useState } from 'react';
import { Bookmark, ChevronRight, RotateCw, Volume2, X } from 'lucide-react';
import type { PhraseEntry, UserSettings } from '../types';
import { TAG_LABELS } from '../data/packs';
import { cancelSpeech, speakNepali } from '../lib/speech/ttsEngine';

interface PracticeSheetProps {
  title: string;
  entries: PhraseEntry[];
  savedIds: Set<string>;
  settings: UserSettings;
  onToggleSave: (id: string) => void;
  onClose: () => void;
}

function shuffleAndPick(entries: PhraseEntry[], maxCount = 12): PhraseEntry[] {
  const copy = [...entries];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, maxCount);
}

export function PracticeSheet({
  title,
  entries,
  savedIds,
  settings,
  onToggleSave,
  onClose,
}: PracticeSheetProps) {
  const [deck, setDeck] = useState<PhraseEntry[]>(() => shuffleAndPick(entries, 12));
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const done = index >= deck.length;
  const current = done ? null : deck[index];

  useEffect(() => {
    const prevBody = document.body.style.overflow;
    const prevHtml = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onVisibility = () => {
      if (document.hidden) {
        cancelSpeech();
        setIsSpeaking(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      document.body.style.overflow = prevBody;
      document.documentElement.style.overflow = prevHtml;
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('visibilitychange', onVisibility);
      cancelSpeech();
    };
  }, [onClose]);

  const playCurrent = useCallback(
    (entry: PhraseEntry, rate: number) => {
      speakNepali(entry.neText, {
        phraseId: entry.id,
        neuralVoice: settings.neuralVoice,
        rate,
        voiceURI: settings.preferredVoiceURI,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
    },
    [settings.neuralVoice, settings.preferredVoiceURI],
  );

  const handleReveal = () => {
    if (!current || revealed) return;
    setRevealed(true);
    playCurrent(current, settings.preferredRate);
  };

  const handleNext = () => {
    cancelSpeech();
    setIsSpeaking(false);
    setRevealed(false);
    setIndex((i) => i + 1);
  };

  const handleRestart = () => {
    cancelSpeech();
    setIsSpeaking(false);
    setDeck(shuffleAndPick(entries, 12));
    setIndex(0);
    setRevealed(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-[2px] overscroll-none touch-none animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Practice ${title}`}
    >
      <div
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto overscroll-contain touch-pan-y rounded-t-3xl border-t border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 pb-8 pt-3 shadow-2xl animate-sheet-in safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--border-strong)]" />

        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
              Quick Practice
            </p>
            <h2 className="text-[17px] font-semibold text-[var(--text-primary)]">{title}</h2>
          </div>
          <div className="flex items-center gap-2">
            {!done && (
              <span className="rounded-full bg-[var(--bg-elevated)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--text-secondary)]">
                {index + 1} / {deck.length}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close practice"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-all duration-200"
            style={{ width: `${deck.length > 0 ? (Math.min(index, deck.length) / deck.length) * 100 : 0}%` }}
          />
        </div>

        {done ? (
          <div className="mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-5 py-9 text-center">
            <p className="text-[20px] font-semibold text-[var(--text-primary)]">Nice session!</p>
            <p className="mt-1.5 text-[13.5px] text-[var(--text-secondary)]">
              You practiced {deck.length} {deck.length === 1 ? 'phrase' : 'phrases'}.
            </p>
            <div className="mt-5 flex justify-center gap-2.5">
              <button
                type="button"
                onClick={handleRestart}
                className="flex h-11 items-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-[14px] font-semibold text-[#12100e] active:scale-[0.98]"
              >
                <RotateCw className="h-4 w-4" />
                <span>Shuffle Again</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex h-11 items-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 text-[14px] font-medium text-[var(--text-primary)]"
              >
                Done
              </button>
            </div>
          </div>
        ) : current ? (
          <div className="mt-5 space-y-4">
            <button
              type="button"
              onClick={handleReveal}
              className="w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-base)] px-5 py-7 text-left transition-colors hover:border-[var(--accent)]/60 active:scale-[0.99]"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[10.5px] font-medium capitalize text-[var(--text-secondary)]">
                  {current.pack}
                </span>
                {current.tags.slice(0, 2).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--accent)]"
                  >
                    {TAG_LABELS[tag]}
                  </span>
                ))}
              </div>

              <p className="mt-4 text-[13px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                How do you say…
              </p>
              <p className="mt-1.5 text-[22px] font-semibold leading-snug text-[var(--text-primary)]">
                {current.en}
              </p>

              {revealed ? (
                <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
                  <p className="text-[23px] font-semibold leading-snug text-[var(--accent)]">
                    {current.neText}
                  </p>
                  <p className="mt-1.5 font-mono text-[12.5px] text-[var(--text-secondary)]">
                    {current.syllables}
                  </p>
                  {current.literal && (
                    <p className="mt-1 text-[12px] italic text-[var(--text-muted)]">
                      Lit: {current.literal}
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-6 text-[13px] font-medium text-[var(--accent)]">
                  Tap to reveal &amp; hear it
                </p>
              )}
            </button>

            {!revealed ? (
              <button
                type="button"
                onClick={handleReveal}
                className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent)] text-[14.5px] font-semibold text-[#12100e] active:scale-[0.98]"
              >
                Reveal
              </button>
            ) : (
              <div className="space-y-2.5">
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => playCurrent(current, settings.preferredRate)}
                    className={`flex h-11 items-center justify-center gap-1.5 rounded-xl border text-[13px] font-medium ${
                      isSpeaking
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-strong)] bg-[var(--bg-base)] text-[var(--text-primary)]'
                    }`}
                  >
                    <Volume2 className="h-4 w-4" />
                    <span>Listen</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => playCurrent(current, 0.78)}
                    className="flex h-11 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-base)] text-[13px] font-medium text-[var(--text-primary)]"
                  >
                    Slow
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleSave(current.id)}
                    className={`flex h-11 items-center justify-center gap-1.5 rounded-xl border text-[13px] font-medium ${
                      savedIds.has(current.id)
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-strong)] bg-[var(--bg-base)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <Bookmark
                      className="h-4 w-4"
                      fill={savedIds.has(current.id) ? 'currentColor' : 'none'}
                    />
                    <span>{savedIds.has(current.id) ? 'Saved' : 'Save'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleNext}
                  className="flex h-12 w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] text-[14.5px] font-semibold text-[#12100e] active:scale-[0.98]"
                >
                  <span>{index + 1 === deck.length ? 'Finish' : 'Next'}</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
