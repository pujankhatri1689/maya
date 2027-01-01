import { Bookmark, Layers } from 'lucide-react';
import { PHRASE_BY_ID } from '../data';
import type { PhraseEntry, VibeTag } from '../types';
import { PhraseRow } from './PhraseRow';

interface SavedViewProps {
  savedIdsList: string[];
  recentIdsList: string[];
  savedIdsSet: Set<string>;
  speakingId: string | null;
  showSyllables: boolean;
  onOpen: (entry: PhraseEntry) => void;
  onQuickPlay: (entry: PhraseEntry) => void;
  onCopy: (text: string) => void;
  onToggleSave: (id: string) => void;
  onTagClick: (tag: VibeTag) => void;
  onPractice: (title: string, entries: PhraseEntry[]) => void;
}

export function SavedView({
  savedIdsList,
  recentIdsList,
  savedIdsSet,
  speakingId,
  showSyllables,
  onOpen,
  onQuickPlay,
  onCopy,
  onToggleSave,
  onTagClick,
  onPractice,
}: SavedViewProps) {
  const savedEntries = savedIdsList
    .map((id) => PHRASE_BY_ID.get(id))
    .filter((x): x is PhraseEntry => Boolean(x));

  const recentEntries = recentIdsList
    .filter((id) => !savedIdsSet.has(id))
    .map((id) => PHRASE_BY_ID.get(id))
    .filter((x): x is PhraseEntry => Boolean(x))
    .slice(0, 8);

  return (
    <div className="space-y-6">
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Saved go-tos ({savedEntries.length})
          </h2>
          {savedEntries.length > 0 && (
            <button
              type="button"
              onClick={() => onPractice('Saved Go-Tos', savedEntries)}
              className="flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11.5px] font-semibold text-[var(--accent)] active:scale-95"
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Practice</span>
            </button>
          )}
        </div>

        {savedEntries.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-8 text-center">
            <Bookmark className="mx-auto h-6 w-6 text-[var(--text-muted)]" />
            <p className="mt-2.5 text-[14.5px] font-medium text-[var(--text-primary)]">
              No saved phrases yet
            </p>
            <p className="mt-1 text-[12.5px] text-[var(--text-muted)]">
              Tap the bookmark on any line to keep it ready before calling or texting him.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {savedEntries.map((entry) => (
              <PhraseRow
                key={entry.id}
                entry={entry}
                isSaved
                isSpeaking={speakingId === entry.id}
                showSyllables={showSyllables}
                onOpen={onOpen}
                onQuickPlay={onQuickPlay}
                onCopy={onCopy}
                onToggleSave={onToggleSave}
                onTagClick={onTagClick}
              />
            ))}
          </div>
        )}
      </section>

      {recentEntries.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="px-0.5 text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Recently practiced
          </h2>
          <div className="space-y-2.5">
            {recentEntries.map((entry) => (
              <PhraseRow
                key={entry.id}
                entry={entry}
                isSaved={false}
                isSpeaking={speakingId === entry.id}
                showSyllables={showSyllables}
                onOpen={onOpen}
                onQuickPlay={onQuickPlay}
                onCopy={onCopy}
                onToggleSave={onToggleSave}
                onTagClick={onTagClick}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
