import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  Mic,
  Play,
  Repeat,
  RotateCcw,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type { NeuralVoiceId, PhraseEntry, UserSettings } from '../types';
import { cancelSpeech, speakNepali } from '../lib/speech/ttsEngine';
import { detectSoundCues, splitTappableWords } from '../lib/speech/soundCues';
import {
  evaluateTranscript,
  isSpeechRecognitionSupported,
  startNepaliRecognition,
  type MicCheckResult,
} from '../lib/speech/recognition';
import { useAudioRecorder } from '../hooks/useAudioRecorder';

interface PhraseSheetProps {
  entry: PhraseEntry;
  isSaved: boolean;
  settings: UserSettings;
  onUpdateSettings: (next: UserSettings) => void;
  onCopy: (text: string) => void;
  onToggleSave: (id: string) => void;
  onClose: () => void;
}

const SPEEDS = [
  { label: 'Natural', rate: 1.0 },
  { label: 'Clear', rate: 0.8 },
  { label: 'Snail', rate: 0.62 },
];

const NEURAL_VOICES: { id: NeuralVoiceId; label: string }[] = [
  { id: 'hemkala', label: 'Hemkala (F)' },
  { id: 'sagar', label: 'Sagar (M)' },
];

export function PhraseSheet({
  entry,
  isSaved,
  settings,
  onUpdateSettings,
  onCopy,
  onToggleSave,
  onClose,
}: PhraseSheetProps) {
  const [rate, setRate] = useState(settings.preferredRate);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [activeWordIdx, setActiveWordIdx] = useState<number | null>(null);
  const [isLooping, setIsLooping] = useState(false);
  const [isPlayingSelf, setIsPlayingSelf] = useState(false);
  const [isComparing, setIsComparing] = useState(false);

  const [isCheckingMic, setIsCheckingMic] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [micResult, setMicResult] = useState<MicCheckResult | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const stopRecogRef = useRef<(() => void) | null>(null);
  const loopTimerRef = useRef<number | null>(null);
  const loopActiveRef = useRef(false);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  const recorder = useAudioRecorder();
  const words = useMemo(() => splitTappableWords(entry.neText), [entry.neText]);
  const soundCues = useMemo(() => detectSoundCues(entry.neText), [entry.neText]);
  const recognitionSupported = useMemo(() => isSpeechRecognitionSupported(), []);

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
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', onKeyDown);
      loopActiveRef.current = false;
      if (loopTimerRef.current !== null) window.clearTimeout(loopTimerRef.current);
      stopRecogRef.current?.();
      cancelSpeech();
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current = null;
      }
    };
  }, [onClose]);

  useEffect(() => {
    setMicResult(null);
    setMicError(null);
    setInterimText('');
    setActiveWordIdx(null);
    setIsLooping(false);
    loopActiveRef.current = false;
    if (loopTimerRef.current !== null) window.clearTimeout(loopTimerRef.current);
    recorder.clearRecording();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry.id]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        loopActiveRef.current = false;
        setIsLooping(false);
        if (loopTimerRef.current !== null) window.clearTimeout(loopTimerRef.current);
        cancelSpeech();
        setIsSpeaking(false);
        stopRecogRef.current?.();
        setIsCheckingMic(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const stopLoop = () => {
    loopActiveRef.current = false;
    setIsLooping(false);
    if (loopTimerRef.current !== null) {
      window.clearTimeout(loopTimerRef.current);
      loopTimerRef.current = null;
    }
    cancelSpeech();
    setIsSpeaking(false);
  };

  const playPhrase = (customRate?: number, customVoice?: NeuralVoiceId) => {
    stopLoop();
    setActiveWordIdx(null);
    speakNepali(entry.neText, {
      phraseId: entry.id,
      neuralVoice: customVoice ?? settings.neuralVoice,
      rate: customRate ?? rate,
      voiceURI: settings.preferredVoiceURI,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  const toggleShadowLoop = () => {
    if (isLooping) {
      stopLoop();
      return;
    }
    loopActiveRef.current = true;
    setIsLooping(true);
    const pauseMs = Math.min(4200, Math.max(2200, entry.neText.length * 95));

    const runCycle = () => {
      if (!loopActiveRef.current) return;
      speakNepali(entry.neText, {
        phraseId: entry.id,
        neuralVoice: settings.neuralVoice,
        rate,
        voiceURI: settings.preferredVoiceURI,
        onStart: () => setIsSpeaking(true),
        onEnd: () => {
          setIsSpeaking(false);
          if (!loopActiveRef.current) return;
          loopTimerRef.current = window.setTimeout(runCycle, pauseMs);
        },
      });
    };
    runCycle();
  };

  const playWord = (spoken: string, idx: number) => {
    stopLoop();
    setActiveWordIdx(idx);
    speakNepali(spoken, {
      word: spoken,
      neuralVoice: settings.neuralVoice,
      rate: 0.92,
      voiceURI: settings.preferredVoiceURI,
      onEnd: () => setActiveWordIdx((cur) => (cur === idx ? null : cur)),
    });
  };

  const playSelf = () => {
    if (!recorder.audioUrl) return;
    stopLoop();
    if (audioElRef.current) {
      audioElRef.current.pause();
    }
    const audio = new Audio(recorder.audioUrl);
    audioElRef.current = audio;
    setIsPlayingSelf(true);
    audio.onended = () => setIsPlayingSelf(false);
    audio.onerror = () => setIsPlayingSelf(false);
    void audio.play().catch(() => setIsPlayingSelf(false));
  };

  const compareBoth = () => {
    if (!recorder.audioUrl) return;
    stopLoop();
    setIsComparing(true);
    speakNepali(entry.neText, {
      phraseId: entry.id,
      neuralVoice: settings.neuralVoice,
      rate,
      voiceURI: settings.preferredVoiceURI,
      onStart: () => setIsSpeaking(true),
      onEnd: () => {
        setIsSpeaking(false);
        window.setTimeout(() => {
          if (!recorder.audioUrl) {
            setIsComparing(false);
            return;
          }
          const audio = new Audio(recorder.audioUrl);
          audioElRef.current = audio;
          setIsPlayingSelf(true);
          audio.onended = () => {
            setIsPlayingSelf(false);
            setIsComparing(false);
          };
          audio.onerror = () => {
            setIsPlayingSelf(false);
            setIsComparing(false);
          };
          void audio.play().catch(() => {
            setIsPlayingSelf(false);
            setIsComparing(false);
          });
        }, 380);
      },
    });
  };

  const toggleMicCheck = () => {
    if (isCheckingMic) {
      stopRecogRef.current?.();
      setIsCheckingMic(false);
      return;
    }
    stopLoop();
    recorder.stopRecording();
    setMicError(null);
    setMicResult(null);
    setInterimText('');
    setIsCheckingMic(true);

    stopRecogRef.current = startNepaliRecognition({
      onInterim: (text) => setInterimText(text),
      onFinal: (finalText) => {
        setMicResult(evaluateTranscript(entry.neText, finalText, entry.spokenNe));
        setInterimText('');
      },
      onError: (reason) => {
        setMicError(reason);
        setIsCheckingMic(false);
      },
      onEnd: () => {
        setIsCheckingMic(false);
      },
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-[2px] overscroll-none touch-none animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={entry.neText}
    >
      <div
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto overscroll-contain touch-pan-y rounded-t-3xl border-t border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 pb-8 pt-3 shadow-2xl animate-sheet-in no-scrollbar safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--border-strong)]" />

        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] font-medium capitalize text-[var(--text-secondary)]">
              {entry.pack}
            </span>
            {entry.shorthand && (
              <button
                type="button"
                onClick={() => onCopy(entry.shorthand!)}
                className="flex items-center gap-1 rounded-full bg-[var(--amber-soft)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--amber)] active:scale-95"
              >
                <Copy className="h-2.5 w-2.5" />
                <span>txt: {entry.shorthand}</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onCopy(entry.neText)}
              aria-label="Copy phrase"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:scale-95"
            >
              <Copy className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onToggleSave(entry.id)}
              aria-label={isSaved ? 'Remove bookmark' : 'Bookmark phrase'}
              className={`flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] transition-colors ${
                isSaved ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              <Bookmark className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tappable Romanized Nepali words */}
        <div className="mt-4">
          <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Tap a word to hear it alone
          </p>
          <div className="flex flex-wrap gap-1.5">
            {words.map((w, idx) => (
              <button
                key={`${w.display}-${idx}`}
                type="button"
                onClick={() => playWord(w.spoken, idx)}
                className={`rounded-xl px-2.5 py-1 text-[23px] font-semibold leading-tight tracking-[-0.015em] transition-all duration-150 active:scale-95 ${
                  activeWordIdx === idx
                    ? 'bg-[var(--accent)] text-[#12100e]'
                    : 'bg-[var(--bg-elevated)]/70 text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                {w.display}
              </button>
            ))}
          </div>

          <p className="mt-3 text-[16px] font-medium text-[var(--text-primary)]/90">
            {entry.en}
          </p>
          <p className="mt-1 font-mono text-[12.5px] tracking-wide text-[var(--accent)]">
            {entry.syllables}
          </p>
          <p className="mt-1 text-[12.5px] text-[var(--text-muted)]">
            Lit: <span className="italic">{entry.literal}</span>
          </p>
        </div>

        {/* Voice + Speed + Listen + Shadow Loop */}
        <div className="mt-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Voice
            </span>
            <div className="flex rounded-xl bg-[var(--bg-surface)] p-0.5">
              {NEURAL_VOICES.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    onUpdateSettings({ ...settings, neuralVoice: v.id });
                    playPhrase(rate, v.id);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                    settings.neuralVoice === v.id
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Speed
            </span>
            <div className="flex rounded-xl bg-[var(--bg-surface)] p-0.5">
              {SPEEDS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => {
                    setRate(s.rate);
                    playPhrase(s.rate);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                    Math.abs(rate - s.rate) < 0.05
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => playPhrase()}
              className={`flex h-12 items-center justify-center gap-2 rounded-xl font-semibold text-[14px] transition-all duration-150 active:scale-[0.98] ${
                isSpeaking && !isLooping
                  ? 'bg-[var(--accent-hover)] text-[#12100e]'
                  : 'bg-[var(--accent)] text-[#12100e] hover:bg-[var(--accent-hover)]'
              }`}
            >
              <Volume2 className={`h-4 w-4 ${isSpeaking && !isLooping ? 'animate-pulse-soft' : ''}`} />
              <span>Listen</span>
            </button>

            <button
              type="button"
              onClick={toggleShadowLoop}
              className={`flex h-12 items-center justify-center gap-2 rounded-xl border text-[14px] font-medium transition-all duration-150 active:scale-[0.98] ${
                isLooping
                  ? 'border-[var(--sage)] bg-[var(--sage-soft)] text-[var(--sage)]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <Repeat className={`h-4 w-4 ${isLooping ? 'animate-pulse-soft' : ''}`} />
              <span>{isLooping ? 'Stop Loop' : 'Shadow Loop'}</span>
            </button>
          </div>
        </div>

        {/* Record & Compare (Offline) */}
        <div className="mt-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Record &amp; Compare
            </span>
            <span className="text-[10.5px] text-[var(--sage)]">Works offline</span>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={recorder.isRecording ? recorder.stopRecording : () => void recorder.startRecording()}
              className={`flex h-11 flex-1 min-w-[140px] items-center justify-center gap-2 rounded-xl border text-[13.5px] font-medium transition-all active:scale-[0.98] ${
                recorder.isRecording
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              {recorder.isRecording ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>Stop</span>
                  <span
                    className="ml-1 inline-block h-2.5 w-2.5 rounded-full bg-[var(--accent)] transition-transform duration-75"
                    style={{ transform: `scale(${0.8 + recorder.level * 1.1})` }}
                  />
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" />
                  <span>{recorder.audioUrl ? 'Re-record' : 'Record Yourself'}</span>
                </>
              )}
            </button>

            {recorder.audioUrl && !recorder.isRecording && (
              <>
                <button
                  type="button"
                  onClick={playSelf}
                  className="flex h-11 items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>{isPlayingSelf ? 'Playing' : 'Yours'}</span>
                </button>
                <button
                  type="button"
                  onClick={compareBoth}
                  disabled={isComparing}
                  className="flex h-11 items-center gap-1.5 rounded-xl bg-[var(--sage-soft)] px-3.5 text-[13px] font-medium text-[var(--sage)] disabled:opacity-60"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{isComparing ? 'Comparing…' : 'Compare'}</span>
                </button>
              </>
            )}
          </div>

          {recorder.error && (
            <p className="mt-2 text-[12px] text-[var(--amber)]">{recorder.error}</p>
          )}
        </div>

        {/* Optional Live Mic Check (Android Chrome SpeechRecognition) */}
        {recognitionSupported && (
          <div className="mt-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Mic Check
                </span>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Checks words via Android speech-to-text (online)
                </p>
              </div>
              <button
                type="button"
                onClick={toggleMicCheck}
                className={`flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-[12.5px] font-medium transition-colors ${
                  isCheckingMic
                    ? 'bg-[var(--accent)] text-[#12100e]'
                    : 'border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                }`}
              >
                <Mic className={`h-3.5 w-3.5 ${isCheckingMic ? 'animate-pulse-soft' : ''}`} />
                <span>{isCheckingMic ? 'Listening…' : 'Check'}</span>
              </button>
            </div>

            {interimText && (
              <p className="mt-2.5 rounded-xl bg-[var(--bg-surface)] px-3 py-2 text-[13px] italic text-[var(--text-secondary)]">
                “{interimText}”
              </p>
            )}

            {micResult && (
              <div className="mt-3 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {micResult.words.map((w, idx) => (
                    <span
                      key={`${w.word}-${idx}`}
                      className={`rounded-lg px-2 py-0.5 text-[13px] font-medium ${
                        w.status === 'match'
                          ? 'bg-[var(--sage-soft)] text-[var(--sage)]'
                          : w.status === 'close'
                            ? 'bg-[var(--amber-soft)] text-[var(--amber)]'
                            : 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      }`}
                    >
                      {w.word}
                    </span>
                  ))}
                </div>
                <div className="flex items-center justify-between text-[12px] text-[var(--text-secondary)]">
                  <span>Heard: “{micResult.transcript}”</span>
                  <span className="flex items-center gap-1 font-semibold text-[var(--sage)]">
                    <Check className="h-3.5 w-3.5" />
                    {micResult.scorePercent}%
                  </span>
                </div>
              </div>
            )}

            {micError && (
              <p className="mt-2 text-[12px] text-[var(--amber)]">{micError}</p>
            )}
          </div>
        )}

        {/* Pronunciation Cues + Cultural Notes */}
        {(soundCues.length > 0 || entry.pronunciationTip || entry.context || entry.tooStiff) && (
          <div className="mt-4 space-y-2.5">
            {entry.pronunciationTip && (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                  Sound tip
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                  {entry.pronunciationTip}
                </p>
              </div>
            )}

            {soundCues.length > 0 && (
              <div className="space-y-1.5">
                {soundCues.map((cue) => (
                  <div
                    key={cue.id}
                    className="flex gap-2.5 rounded-xl bg-[var(--bg-elevated)]/40 px-3 py-2 text-[12.5px] leading-snug text-[var(--text-secondary)]"
                  >
                    <span className="shrink-0 rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--accent)]">
                      {cue.label}
                    </span>
                    <span>{cue.hint}</span>
                  </div>
                ))}
              </div>
            )}

            {entry.context && (
              <p className="px-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                <span className="font-medium text-[var(--text-primary)]">When to use: </span>
                {entry.context}
              </p>
            )}

            {entry.tooStiff && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-[12.5px] text-[var(--text-muted)]">
                <span className="font-medium text-[var(--amber)]">Too stiff (avoid): </span>
                <span className="line-through">{entry.tooStiff}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
