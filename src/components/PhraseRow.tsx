import { memo } from 'react';
import { Bookmark, Copy, Volume2 } from 'lucide-react';
import { TAG_LABELS } from '../data/packs';
import type { PhraseEntry, VibeTag } from '../types';

interface PhraseRowProps {
  entry: PhraseEntry;
  isSaved: boolean;
  isSpeaking: boolean;
  matchBadge?: string;
  showSyllables: boolean;
  onOpen: (entry: PhraseEntry) => void;
  onQuickPlay: (entry: PhraseEntry) => void;
  onCopy: (text: string) => void;
  onToggleSave: (id: string) => void;
  onTagClick?: (tag: VibeTag) => void;
}

const TAG_STYLE: Partial<Record<VibeTag, string>> = {
  polite: 'bg-[var(--amber-soft)] text-[var(--amber)]',
  intimate: 'bg-[var(--accent-soft)] text-[var(--accent)]',
  flirty: 'bg-[var(--accent-soft)] text-[var(--accent)]',
  food: 'bg-[var(--amber-soft)] text-[var(--amber)]',
  word: 'bg-[var(--sage-soft)] text-[var(--sage)]',
};

export const PhraseRow = memo(function PhraseRow({
  entry,
  isSaved,
  isSpeaking,
  matchBadge,
  showSyllables,
  onOpen,
  onQuickPlay,
  onCopy,
  onToggleSave,
  onTagClick,
}: PhraseRowProps) {
  const displayTags = entry.tags.slice(0, 2);

  return (
    <article
      style={{ contain: 'layout style' }}
      className={`group flex items-stretch gap-2 rounded-2xl border p-3.5 transition-colors duration-100 ${
        isSpeaking
          ? 'border-[var(--accent)]/70 bg-[var(--bg-surface)]'
          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
      }`}
    >
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => onOpen(entry)}
          className="w-full text-left focus:outline-none"
        >
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[17px] font-semibold leading-snug tracking-[-0.01em] text-[var(--text-primary)]">
              {entry.neText}
            </h3>
            {matchBadge && (
              <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[var(--accent)]">
                {matchBadge}
              </span>
            )}
          </div>

          <p className="mt-1 text-[14px] leading-snug text-[var(--text-secondary)]">
            {entry.en}
          </p>

          {showSyllables && (
            <p className="mt-1.5 truncate font-mono text-[11.5px] tracking-wide text-[var(--text-muted)]">
              {entry.syllables}
            </p>
          )}
        </button>

        {displayTags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {displayTags.map((tag) => {
              const style = TAG_STYLE[tag] ?? 'bg-[var(--bg-elevated)] text-[var(--text-muted)]';
              return onTagClick ? (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onTagClick(tag)}
                  className={`rounded-full px-2 py-0.5 text-[10.5px] font-medium transition-opacity hover:opacity-85 active:scale-95 ${style}`}
                >
                  {TAG_LABELS[tag]}
                </button>
              ) : (
                <span
                  key={tag}
                  className={`rounded-full px-2 py-0.5 text-[10.5px] font-medium ${style}`}
                >
                  {TAG_LABELS[tag]}
                </span>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex shrink-0 flex-col items-center justify-center gap-1">
        <button
          type="button"
          onClick={() => onQuickPlay(entry)}
          aria-label={`Play ${entry.neText}`}
          className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-transform duration-100 active:scale-95 ${
            isSpeaking
              ? 'border-[var(--accent)] bg-[var(--accent)] text-[#12100e]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Volume2 className={`h-4 w-4 ${isSpeaking ? 'animate-pulse-soft' : ''}`} />
        </button>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => onCopy(entry.neText)}
            aria-label={`Copy ${entry.neText}`}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] active:scale-95"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onToggleSave(entry.id)}
            aria-label={isSaved ? 'Remove from saved' : 'Save phrase'}
            className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors active:scale-95 ${
              isSaved
                ? 'text-[var(--accent)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" fill={isSaved ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>
    </article>
  );
});
