import { useCallback, useEffect, useRef, useState } from 'react';
import { AnalyzeView } from './components/AnalyzeView';
import { HistoryView } from './components/HistoryView';
import { HowItWorksView } from './components/HowItWorksView';
import { TabBar } from './components/TabBar';
import { COPY, type ErrorCode } from './content/categories';
import { analyzePcm } from './engine/analyze';
import type { HistoryEntry } from './engine/types';
import {
  addHistoryEntry,
  clearHistory,
  deleteHistoryEntry,
  loadHistory,
} from './storage/history';
import type { AnalyzedMeta, ResultState, ViewId } from './types-ui';

const MIN_ANALYZING_MS = 40;
const RESULT_TRUNCATE_SEC = 10;

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    try {
      return crypto.randomUUID();
    } catch {
      // konteks non-secure: pakai fallback
    }
  }
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default function App() {
  const [view, setView] = useState<ViewId>('analyze');
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [resultState, setResultState] = useState<ResultState | null>(null);
  const [status, setStatus] = useState<'idle' | 'analyzing'>('idle');
  const [errorCode, setErrorCode] = useState<ErrorCode | null>(null);
  const [storageFailed, setStorageFailed] = useState(false);
  const [focusSignal, setFocusSignal] = useState(0);

  const analyzingRef = useRef(false);
  const audioUrlRef = useRef<string | null>(null);

  const revokeAudioUrl = useCallback(() => {
    if (audioUrlRef.current !== null) {
      try {
        URL.revokeObjectURL(audioUrlRef.current);
      } catch {
        // abaikan
      }
      audioUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => revokeAudioUrl();
  }, [revokeAudioUrl]);

  const handleAnalyzed = useCallback(
    (pcm: Float32Array, meta: AnalyzedMeta) => {
      if (analyzingRef.current) return;
      analyzingRef.current = true;
      setStatus('analyzing');
      setErrorCode(null);

      void (async () => {
        try {
          // Beri kesempatan browser menggambar status "Menganalisis pola suara…".
          await delay(MIN_ANALYZING_MS);
          const result = analyzePcm(pcm);

          const entry: HistoryEntry = {
            id: makeId(),
            createdAt: new Date().toISOString(),
            source: meta.source,
            ...(meta.source === 'upload' && meta.fileName ? { fileName: meta.fileName } : {}),
            durationSec: meta.durationSec,
            result,
          };
          const { entries, saved } = addHistoryEntry(entry);
          setHistory(entries);
          setStorageFailed(!saved);

          revokeAudioUrl();
          let audioUrl: string | null = null;
          try {
            audioUrl = URL.createObjectURL(meta.audioBlob);
            audioUrlRef.current = audioUrl;
          } catch {
            audioUrl = null;
          }

          setResultState({
            result,
            audioUrl,
            source: meta.source,
            ...(meta.source === 'upload' && meta.fileName ? { fileName: meta.fileName } : {}),
            durationSec: meta.durationSec,
            truncated: meta.durationSec > RESULT_TRUNCATE_SEC,
          });
        } catch (err) {
          console.error(err);
          setErrorCode('unknown');
        } finally {
          analyzingRef.current = false;
          setStatus('idle');
        }
      })();
    },
    [revokeAudioUrl],
  );

  const handleError = useCallback((code: ErrorCode) => {
    setErrorCode(code);
  }, []);

  const handleAgain = useCallback(() => {
    revokeAudioUrl();
    setResultState(null);
    setErrorCode(null);
    setFocusSignal((n) => n + 1);
  }, [revokeAudioUrl]);

  const handleDelete = useCallback((id: string) => {
    setHistory(deleteHistoryEntry(id));
  }, []);

  const handleClearAll = useCallback(() => {
    setHistory(clearHistory());
  }, []);

  const handleStartAnalysis = useCallback(() => {
    setView('analyze');
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header-inner">
          <p className="brand">
            <span className="brand-mark" aria-hidden="true">
              🍼
            </span>
            {COPY.appName}
          </p>
          <p className="tagline">{COPY.tagline}</p>
          <TabBar view={view} onChange={setView} />
        </div>
      </header>

      <main className="app-main">
        {view === 'analyze' && (
          <div role="tabpanel" id="panel-analyze" aria-labelledby="tab-analyze">
            <AnalyzeView
              status={status}
              errorCode={errorCode}
              storageFailed={storageFailed}
              resultState={resultState}
              focusSignal={focusSignal}
              onAnalyzed={handleAnalyzed}
              onError={handleError}
              onAgain={handleAgain}
            />
          </div>
        )}
        {view === 'history' && (
          <div role="tabpanel" id="panel-history" aria-labelledby="tab-history">
            <HistoryView
              entries={history}
              onDelete={handleDelete}
              onClearAll={handleClearAll}
              onStartAnalysis={handleStartAnalysis}
            />
          </div>
        )}
        {view === 'how' && (
          <div role="tabpanel" id="panel-how" aria-labelledby="tab-how">
            <HowItWorksView />
          </div>
        )}
      </main>

      <footer className="app-footer">
        <p>{COPY.disclaimerShort}</p>
      </footer>
    </div>
  );
}
