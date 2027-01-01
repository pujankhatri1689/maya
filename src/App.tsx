import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, Layers, SlidersHorizontal } from 'lucide-react';
import { ALL_PHRASES } from './data';
import type { PackId, PhraseEntry, TabId, UserSettings, VibeTag } from './types';
import {
  loadRecentIds,
  loadSavedIds,
  loadSettings,
  saveRecentIds,
  saveSavedIds,
  saveSettings,
} from './lib/storage';
import { cancelSpeech, speakNepali } from './lib/speech/ttsEngine';
import { BottomNav } from './components/BottomNav';
import { SearchView } from './components/SearchView';
import { VibesView } from './components/VibesView';
import { SavedView } from './components/SavedView';
import { PhraseSheet } from './components/PhraseSheet';
import { SettingsSheet } from './components/SettingsSheet';
import { PracticeSheet } from './components/PracticeSheet';

interface PracticeSession {
  title: string;
  entries: PhraseEntry[];
}

export function App() {
  const [tab, setTab] = useState<TabId>('search');
  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | VibeTag>('all');
  const [selectedPack, setSelectedPack] = useState<PackId | null>(null);
  const [activePhrase, setActivePhrase] = useState<PhraseEntry | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [practice, setPractice] = useState<PracticeSession | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [savedList, setSavedList] = useState<string[]>(() => loadSavedIds());
  const [recentList, setRecentList] = useState<string[]>(() => loadRecentIds());
  const [settings, setSettings] = useState<UserSettings>(() => loadSettings());
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const savedSet = useMemo(() => new Set(savedList), [savedList]);
  const everydayEntries = useMemo(
    () => ALL_PHRASES.filter((p) => p.pack === 'everyday' || p.pack === 'words'),
    [],
  );

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        cancelSpeech();
        setSpeakingId(null);
      }
    };
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 500);
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('scroll', onScroll);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 1600);
  }, []);

  const handleCopy = useCallback(
    (text: string) => {
      const done = () => showToast('Copied to clipboard');
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        void navigator.clipboard.writeText(text).then(done, () => {
          showToast('Copy failed');
        });
      } else {
        showToast('Copy unavailable');
      }
    },
    [showToast],
  );

  const handleToggleSave = useCallback((id: string) => {
    setSavedList((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [id, ...prev];
      saveSavedIds(next);
      return next;
    });
  }, []);

  const handleOpenPhrase = useCallback((entry: PhraseEntry) => {
    cancelSpeech();
    setSpeakingId(null);
    setActivePhrase(entry);
    setRecentList((prev) => {
      const next = [entry.id, ...prev.filter((item) => item !== entry.id)].slice(0, 20);
      saveRecentIds(next);
      return next;
    });
  }, []);

  const handleQuickPlay = useCallback(
    (entry: PhraseEntry) => {
      if (speakingId === entry.id) {
        cancelSpeech();
        setSpeakingId(null);
        return;
      }
      speakNepali(entry.neText, {
        phraseId: entry.id,
        neuralVoice: settings.neuralVoice,
        rate: settings.preferredRate,
        voiceURI: settings.preferredVoiceURI,
        onStart: () => setSpeakingId(entry.id),
        onEnd: () => setSpeakingId((cur) => (cur === entry.id ? null : cur)),
      });
    },
    [settings.neuralVoice, settings.preferredRate, settings.preferredVoiceURI, speakingId],
  );

  const handleUpdateSettings = useCallback((next: UserSettings) => {
    setSettings(next);
    saveSettings(next);
  }, []);

  const handleSelectTab = useCallback((nextTab: TabId) => {
    cancelSpeech();
    setSpeakingId(null);
    setTab(nextTab);
    if (nextTab === 'vibes') {
      setSelectedPack(null);
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const handleTagJump = useCallback((tag: VibeTag) => {
    setQuery('');
    setActiveFilter(tag);
    setTab('search');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleStartPractice = useCallback((title: string, entries: PhraseEntry[]) => {
    if (entries.length === 0) return;
    cancelSpeech();
    setSpeakingId(null);
    setPractice({ title, entries });
  }, []);

  return (
    <div className="min-h-dvh bg-[var(--bg-base)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-20 flex h-[52px] items-center justify-between border-b border-[var(--border-subtle)]/70 bg-[var(--bg-base)]/98 px-4 safe-top">
        <div className="mx-auto flex w-full max-w-lg items-center justify-between">
          <div className="flex items-baseline gap-2">
            <h1 className="text-[19px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
              maya
            </h1>
            <span className="text-[11px] font-medium text-[var(--accent)]">
              {ALL_PHRASES.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleStartPractice('Everyday Essentials', everydayEntries)}
              className="flex h-8 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] active:scale-95"
            >
              <Layers className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>Practice</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Voice and display settings"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
            >
              <SlidersHorizontal className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-lg px-4 pb-24 pt-2">
        {tab === 'search' && (
          <SearchView
            query={query}
            activeFilter={activeFilter}
            savedIds={savedSet}
            speakingId={speakingId}
            showSyllables={settings.showSyllables}
            onQueryChange={setQuery}
            onFilterChange={setActiveFilter}
            onOpen={handleOpenPhrase}
            onQuickPlay={handleQuickPlay}
            onCopy={handleCopy}
            onToggleSave={handleToggleSave}
          />
        )}

        {tab === 'vibes' && (
          <VibesView
            selectedPack={selectedPack}
            savedIds={savedSet}
            speakingId={speakingId}
            showSyllables={settings.showSyllables}
            settings={settings}
            onSelectPack={setSelectedPack}
            onOpen={handleOpenPhrase}
            onQuickPlay={handleQuickPlay}
            onCopy={handleCopy}
            onToggleSave={handleToggleSave}
            onTagClick={handleTagJump}
            onPractice={handleStartPractice}
          />
        )}

        {tab === 'saved' && (
          <SavedView
            savedIdsList={savedList}
            recentIdsList={recentList}
            savedIdsSet={savedSet}
            speakingId={speakingId}
            showSyllables={settings.showSyllables}
            onOpen={handleOpenPhrase}
            onQuickPlay={handleQuickPlay}
            onCopy={handleCopy}
            onToggleSave={handleToggleSave}
            onTagClick={handleTagJump}
            onPractice={handleStartPractice}
          />
        )}
      </main>

      {showScrollTop && !activePhrase && !settingsOpen && !practice && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll to top"
          className="fixed bottom-20 right-4 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-lg transition-transform active:scale-95"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}

      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2 text-[12.5px] font-medium text-[var(--text-primary)] shadow-xl animate-fade-in"
        >
          {toastMsg}
        </div>
      )}

      <BottomNav active={tab} savedCount={savedList.length} onSelect={handleSelectTab} />

      {activePhrase && (
        <PhraseSheet
          entry={activePhrase}
          isSaved={savedSet.has(activePhrase.id)}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onCopy={handleCopy}
          onToggleSave={handleToggleSave}
          onClose={() => setActivePhrase(null)}
        />
      )}

      {practice && (
        <PracticeSheet
          title={practice.title}
          entries={practice.entries}
          savedIds={savedSet}
          settings={settings}
          onToggleSave={handleToggleSave}
          onClose={() => setPractice(null)}
        />
      )}

      {settingsOpen && (
        <SettingsSheet
          settings={settings}
          onChange={handleUpdateSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
export default App;
