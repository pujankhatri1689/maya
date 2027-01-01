import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Layers, Play, Square } from 'lucide-react';
import { getPhrasesByPack, PACKS } from '../data';
import type { PackId, PhraseEntry, UserSettings, VibeTag } from '../types';
import { cancelSpeech, speakNepali } from '../lib/speech/ttsEngine';
import { PhraseRow } from './PhraseRow';

interface VibesViewProps {
  selectedPack: PackId | null;
  savedIds: Set<string>;
  speakingId: string | null;
  showSyllables: boolean;
  settings: UserSettings;
  onSelectPack: (pack: PackId | null) => void;
  onOpen: (entry: PhraseEntry) => void;
  onQuickPlay: (entry: PhraseEntry) => void;
  onCopy: (text: string) => void;
  onToggleSave: (id: string) => void;
  onTagClick: (tag: VibeTag) => void;
  onPractice: (title: string, entries: PhraseEntry[]) => void;
}

const ACCENT_DOT: Record<'rose' | 'sage' | 'amber', string> = {
  rose: 'bg-[var(--accent)]',
  sage: 'bg-[var(--sage)]',
  amber: 'bg-[var(--amber)]',
};

export function VibesView({
  selectedPack,
  savedIds,
  speakingId,
  showSyllables,
  settings,
  onSelectPack,
  onOpen,
  onQuickPlay,
  onCopy,
  onToggleSave,
  onTagClick,
  onPractice,
}: VibesViewProps) {
  const [playlistActive, setPlaylistActive] = useState(false);
  const [playlistId, setPlaylistId] = useState<string | null>(null);
  const activeRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  const stopPlaylist = () => {
    activeRef.current = false;
    setPlaylistActive(false);
    setPlaylistId(null);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    cancelSpeech();
  };

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && activeRef.current) {
        stopPlaylist();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      if (activeRef.current) stopPlaylist();
    };
  }, []);

  useEffect(() => {
    if (activeRef.current) stopPlaylist();
  }, [selectedPack]);

  const togglePlaylist = (entries: PhraseEntry[]) => {
    if (playlistActive) {
      stopPlaylist();
      return;
    }
    if (entries.length === 0) return;
    activeRef.current = true;
    setPlaylistActive(true);

    const playIdx = (idx: number) => {
      if (!activeRef.current || idx >= entries.length) {
        stopPlaylist();
        return;
      }
      const entry = entries[idx];
      setPlaylistId(entry.id);
      speakNepali(entry.neText, {
        phraseId: entry.id,
        neuralVoice: settings.neuralVoice,
        rate: settings.preferredRate,
        voiceURI: settings.preferredVoiceURI,
        onEnd: () => {
          if (!activeRef.current) return;
          timerRef.current = window.setTimeout(() => playIdx(idx + 1), 2200);
        },
      });
    };

    playIdx(0);
  };

  if (selectedPack) {
    const meta = PACKS.find((p) => p.id === selectedPack);
    const phrases = getPhrasesByPack(selectedPack);
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => {
            stopPlaylist();
            onSelectPack(null);
          }}
          className="flex items-center gap-1 rounded-xl px-1 py-1 text-[13.5px] font-medium text-[var(--accent)]"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>All vibes</span>
        </button>

        <div>
          <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            {meta?.label}
          </h2>
          <p className="mt-0.5 text-[13.5px] text-[var(--text-secondary)]">
            {meta?.tagline} · {phrases.length} entries
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => togglePlaylist(phrases)}
            className={`flex h-11 items-center justify-center gap-2 rounded-xl border text-[13.5px] font-semibold transition-colors active:scale-[0.98] ${
              playlistActive
                ? 'border-[var(--sage)] bg-[var(--sage-soft)] text-[var(--sage)]'
                : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            {playlistActive ? (
              <>
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Stop</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Listen All</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              stopPlaylist();
              onPractice(meta?.label ?? 'Pack', phrases);
            }}
            className="flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] text-[13.5px] font-semibold text-[#12100e] active:scale-[0.98]"
          >
            <Layers className="h-4 w-4" />
            <span>Practice</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {phrases.map((entry) => (
            <PhraseRow
              key={entry.id}
              entry={entry}
              isSaved={savedIds.has(entry.id)}
              isSpeaking={playlistId === entry.id || speakingId === entry.id}
              showSyllables={showSyllables}
              onOpen={(e) => {
                stopPlaylist();
                onOpen(e);
              }}
              onQuickPlay={(e) => {
                stopPlaylist();
                onQuickPlay(e);
              }}
              onCopy={onCopy}
              onToggleSave={onToggleSave}
              onTagClick={(tag) => {
                stopPlaylist();
                onTagClick(tag);
              }}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="px-0.5 pb-1">
        <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
          Browse by vibe
        </h2>
        <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
          Romanized Nepali (Nepanglish) with native neural voices.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-2.5">
        {PACKS.map((pack) => {
          const count = getPhrasesByPack(pack.id).length;
          return (
            <button
              key={pack.id}
              type="button"
              onClick={() => onSelectPack(pack.id)}
              className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-left transition-colors hover:border-[var(--border-strong)] active:scale-[0.99]"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${ACCENT_DOT[pack.accent]}`} />
                <div className="min-w-0">
                  <p className="text-[16px] font-semibold text-[var(--text-primary)]">
                    {pack.label}
                  </p>
                  <p className="mt-0.5 truncate text-[13px] text-[var(--text-secondary)]">
                    {pack.tagline}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1 text-[var(--text-muted)]">
                <span className="text-[12px] font-medium">{count}</span>
                <ChevronRight className="h-4 w-4" />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
