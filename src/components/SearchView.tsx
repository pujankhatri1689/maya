import { Search, X } from 'lucide-react';
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type WheelEvent,
} from 'react';
import { FILTER_CHIPS } from '../data';
import { searchPhrases } from '../lib/search/searchEngine';
import type { PhraseEntry, VibeTag } from '../types';
import { PhraseRow } from './PhraseRow';

interface SearchViewProps {
  query: string;
  activeFilter: 'all' | VibeTag;
  savedIds: Set<string>;
  speakingId: string | null;
  showSyllables: boolean;
  onQueryChange: (q: string) => void;
  onFilterChange: (f: 'all' | VibeTag) => void;
  onOpen: (entry: PhraseEntry) => void;
  onQuickPlay: (entry: PhraseEntry) => void;
  onCopy: (text: string) => void;
  onToggleSave: (id: string) => void;
}

const QUICK_STARTERS = ['hungry', 'miss', 'name', 'food', 'love', 'polite'];

export function SearchView({
  query,
  activeFilter,
  savedIds,
  speakingId,
  showSyllables,
  onQueryChange,
  onFilterChange,
  onOpen,
  onQuickPlay,
  onCopy,
  onToggleSave,
}: SearchViewProps) {
  const deferredQuery = useDeferredValue(query);
  const [showAllIdle, setShowAllIdle] = useState(false);
  const chipStripRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setShowAllIdle(false);
  }, [activeFilter]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectFilter = useCallback(
    (next: 'all' | VibeTag) => {
      onFilterChange(next);
      setShowAllIdle(false);
      if (window.scrollY > 120) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [onFilterChange],
  );

  const handleChipWheel = useCallback((e: WheelEvent<HTMLDivElement>) => {
    const el = chipStripRef.current;
    if (!el) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
    }
  }, []);

  const results = useMemo(
    () => searchPhrases(deferredQuery, activeFilter),
    [deferredQuery, activeFilter],
  );

  const hasQuery = deferredQuery.trim().length > 0;
  const visibleBest = !hasQuery && !showAllIdle ? results.best.slice(0, 24) : results.best;

  return (
    <div className="space-y-4">
      {/* Big Kotoba-style offline search bar */}
      <div className="sticky top-[52px] z-20 -mx-4 bg-[var(--bg-base)]/98 px-4 pb-2 pt-2">
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-3.5 h-[18px] w-[18px] text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            maxLength={100}
            placeholder="Search English, Nepali, slang, or vibe…"
            aria-label="Search Nepali phrases"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="h-12 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] pl-11 pr-10 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              aria-label="Clear search"
              className="absolute right-2.5 flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Filter chips */}
        <div
          ref={chipStripRef}
          onWheel={handleChipWheel}
          className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar"
        >
          {FILTER_CHIPS.map((chip) => {
            const isActive = activeFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => handleSelectFilter(chip.id)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                  isActive
                    ? 'bg-[var(--accent)] text-[#12100e]'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick search starters when idle */}
      {!hasQuery && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11.5px] text-[var(--text-muted)]">Try:</span>
          {QUICK_STARTERS.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => onQueryChange(term)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[12px] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              {term}
            </button>
          ))}
        </div>
      )}

      {/* Results */}
      {results.best.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-10 text-center">
          <p className="text-[15px] font-medium text-[var(--text-primary)]">
            No exact match for “{query}”
          </p>
          <p className="mt-1 text-[13px] text-[var(--text-muted)]">
            Try a simpler word like <span className="text-[var(--text-secondary)]">hungry</span>,{' '}
            <span className="text-[var(--text-secondary)]">miss</span>,{' '}
            <span className="text-[var(--text-secondary)]">food</span>, or{' '}
            <span className="text-[var(--text-secondary)]">sanchai</span>.
          </p>
          {activeFilter !== 'all' && (
            <button
              type="button"
              onClick={() => handleSelectFilter('all')}
              className="mt-4 rounded-xl bg-[var(--bg-elevated)] px-4 py-2 text-[13px] font-medium text-[var(--accent)]"
            >
              Show all vibes
            </button>
          )}
        </div>
      ) : (
        <>
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {hasQuery
                  ? 'Best matches'
                  : activeFilter === 'all'
                    ? 'Everyday essentials'
                    : `${activeFilter} phrases`}
              </h2>
              <span className="text-[11.5px] text-[var(--text-muted)]">{results.total}</span>
            </div>

            <div className="space-y-2.5">
              {visibleBest.map((match) => (
                <PhraseRow
                  key={match.entry.id}
                  entry={match.entry}
                  isSaved={savedIds.has(match.entry.id)}
                  isSpeaking={speakingId === match.entry.id}
                  showSyllables={showSyllables}
                  matchBadge={
                    hasQuery && match.matchedOn === 'fuzzy'
                      ? 'close'
                      : hasQuery && match.matchedOn === 'slang'
                        ? 'slang'
                        : undefined
                  }
                  onOpen={onOpen}
                  onQuickPlay={onQuickPlay}
                  onCopy={onCopy}
                  onToggleSave={onToggleSave}
                  onTagClick={handleSelectFilter}
                />
              ))}
            </div>

            {!hasQuery && !showAllIdle && results.best.length > 24 && (
              <button
                type="button"
                onClick={() => setShowAllIdle(true)}
                className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-3 text-[13.5px] font-medium text-[var(--accent)] transition-colors hover:border-[var(--border-strong)]"
              >
                Show all {results.best.length} entries
              </button>
            )}
          </section>

          {hasQuery && results.related.length > 0 && (
            <section className="space-y-2.5 pt-2">
              <h2 className="px-0.5 text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Similar vibes
              </h2>
              <div className="space-y-2.5">
                {results.related.map((match) => (
                  <PhraseRow
                    key={match.entry.id}
                    entry={match.entry}
                    isSaved={savedIds.has(match.entry.id)}
                    isSpeaking={speakingId === match.entry.id}
                    showSyllables={showSyllables}
                    onOpen={onOpen}
                    onQuickPlay={onQuickPlay}
                    onCopy={onCopy}
                    onToggleSave={onToggleSave}
                    onTagClick={handleSelectFilter}
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
