'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import RelayConsole from '@/components/RelayConsole';
import { defineCustomElements } from 'pose-viewer/loader';

export default function TranslationPage() {
  const { transcript, isRecording, error, startRecording, stopRecording } = useSpeechRecognition();
  const [poseUrl, setPoseUrl] = useState<string | null>(null);
  const [currentGloss, setCurrentGloss] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [lastOmiAt, setLastOmiAt] = useState<string | null>(null);
  const [view, setView] = useState<'translate' | 'relay'>('relay');
  const lastOmiTranscriptRef = useRef<string | null>(null);

  const triggerOmiTranslation = useCallback(async (text: string) => {
    // Ignore system messages or debug audio chunks
    if (!text || text.startsWith('[AUDIO CHUNK]') || text.startsWith('DEBUG:')) {
      return;
    }

    setLoading(true);
    try {
      const encodedText = encodeURIComponent(text);
      const url = `/api/proxy-sign?text=${encodedText}&spoken=en&signed=ase`;
      setPoseUrl(url);
      // Note: we can't easily get the 'gloss' back from the blob proxy, 
      // so we use the transcript as the gloss for the demo.
      setCurrentGloss(text);
    } catch (e) {
      console.error('Omi translation error:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    defineCustomElements();

    // Poll for latest Omi translation every 500ms
    const pollInterval = setInterval(async () => {
      try {
        const res = await fetch('/api/omi/latest');
        if (res.ok) {
          const data = await res.json();
          const nextTranscript = typeof data.transcript === 'string' ? data.transcript : '';

          // Only process a new Omi transcript once.
          if (nextTranscript && nextTranscript !== lastOmiTranscriptRef.current) {
            lastOmiTranscriptRef.current = nextTranscript;
            setLastOmiAt(new Date().toLocaleTimeString());
            triggerOmiTranslation(nextTranscript);
          }
        }
      } catch (e) {
        console.error('Polling error:', e);
      }
    }, 500);

    return () => clearInterval(pollInterval);
  }, [triggerOmiTranslation]);

  const handleTranslate = async () => {
    if (!transcript) return;
    setLoading(true);
    try {
      const text = encodeURIComponent(transcript);
      const spoken = 'en';
      const signed = 'ase'; // Defaulting to American Sign Language (ASE)
      const url = `/api/proxy-sign?text=${text}&spoken=${spoken}&signed=${signed}`;
      setPoseUrl(url);
      setCurrentGloss(transcript);
    } catch (e) {
      console.error('Translation error:', e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center bg-page p-4 text-fg">
      <div className="w-full max-w-5xl">
        <div className="mb-8 pt-6 text-center">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-fg-2">
            SpeechSign
          </p>
          <h1 className="mb-2 text-4xl font-bold tracking-tight">Two-way sign conversation</h1>
          <p className="mx-auto max-w-2xl text-fg-2">
            Deaf people sign, but most hearing people can&apos;t understand them. Relay bridges both
            ways — plus speech-to-sign tools and Omi transcripts.
          </p>
        </div>

        <div
          className="mx-auto mb-6 flex w-fit max-w-full gap-1 rounded-full bg-segment-track p-1"
          role="tablist"
          aria-label="SpeechSign modes"
        >
          <button
            id="tab-relay"
            role="tab"
            aria-selected={view === 'relay'}
            aria-controls="panel-relay"
            onClick={() => setView('relay')}
            className={`min-h-[44px] rounded-full px-5 text-sm font-semibold transition-all ${
              view === 'relay'
                ? 'bg-segment-selected text-fg shadow-sm'
                : 'text-fg-2 hover:text-fg'
            }`}
          >
            Two-way Relay
          </button>
          <button
            id="tab-translate"
            role="tab"
            aria-selected={view === 'translate'}
            aria-controls="panel-translate"
            onClick={() => setView('translate')}
            className={`min-h-[44px] rounded-full px-5 text-sm font-semibold transition-all ${
              view === 'translate'
                ? 'bg-segment-selected text-fg shadow-sm'
                : 'text-fg-2 hover:text-fg'
            }`}
          >
            Speech → Sign
          </button>
        </div>

        <div id="panel-translate" role="tabpanel" aria-labelledby="tab-translate" hidden={view !== 'translate'}>
        {view === 'translate' && (
        <div className="grid gap-4 md:grid-cols-2 mb-6">
          <div className="border border-line bg-surface rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold text-fg">Omi App Mode</h2>
              <span className={`text-xs font-semibold px-2 py-1 rounded-full ${lastOmiAt ? 'bg-success-tint text-success-text' : 'bg-surface-2 text-fg-2'}`}>
                {lastOmiAt ? `Last transcript: ${lastOmiAt}` : 'Waiting for transcript'}
              </span>
            </div>
            <p className="text-sm text-fg-2 mb-3">
              Best for the Omi integration. Omi captures speech and sends transcripts to SpeechSign. This page only displays the sign avatar — no web mic permission needed here.
            </p>
            <ol className="text-sm text-fg-2 space-y-1 list-decimal list-inside">
              <li>Install SpeechSign from the <a href="https://app.omi.me/my-apps/01KWRHPZCB704KG9W0RF2ZMDS2" target="_blank" rel="noreferrer" className="font-medium text-accent-text underline">Omi App Store</a>.</li>
              <li>Set Webhook URL to <code className="bg-surface-2 px-1 rounded font-mono text-xs">https://speechsign.vercel.app/api/omi/interpret</code>.</li>
              <li>Set Trigger to <span className="font-mono font-semibold">Transcript Segment Processed</span>.</li>
              <li>Start recording/live listen in Omi; keep this page open to see signs.</li>
            </ol>
          </div>

          <div className="border border-line bg-surface rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold text-fg">Browser Mic Mode</h2>
              <span className={`text-xs font-semibold px-2 py-1 rounded-full ${isRecording ? 'bg-danger-tint text-danger-text' : 'bg-surface-2 text-fg-2'}`}>
                {isRecording ? 'Recording' : 'Idle'}
              </span>
            </div>
            <p className="text-sm text-fg-2 mb-4">
              Use this in a normal browser when you want SpeechSign to listen directly through the device microphone.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={isRecording ? stopRecording : () => startRecording()}
                className={`min-h-[44px] rounded-full px-5 font-semibold transition-all ${
                  isRecording
                    ? 'bg-danger-fill text-white hover:brightness-110'
                    : 'border border-line-strong bg-surface text-fg hover:bg-surface-2'
                }`}
              >
                {isRecording ? 'Stop recording' : 'Start recording'}
              </button>
              <button
                onClick={handleTranslate}
                disabled={!transcript || loading}
                className="min-h-[44px] rounded-full bg-accent-fill px-5 font-semibold text-white transition-all hover:brightness-110 disabled:opacity-40"
              >
                {loading ? 'Translating…' : 'Translate to sign'}
              </button>
            </div>
            {error && (
              <p className="mt-3 text-sm text-danger-text">
                Mic error: {error === 'not-allowed' ? 'Microphone permission denied in this browser/webview. In Omi, use Omi App Mode instead of the web mic button.' : error}
              </p>
            )}
            <div className="text-sm font-medium mt-4 text-fg-2">
              Transcript: <span className="text-accent-text">{transcript || '...'}</span>
            </div>
          </div>
        </div>
        )}

        {view === 'translate' && (
        <div className="w-full aspect-video bg-black rounded-xl overflow-hidden shadow-2xl flex flex-col items-center justify-center relative">
          {poseUrl ? (
            <>
              <div className="absolute top-4 left-4 bg-black/50 text-white px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest">
                Live Translation
              </div>
              <pose-viewer 
                src={poseUrl} 
                style={{ width: '100%', height: '100%' }}
              ></pose-viewer>
              <div className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-accent-fill text-white px-6 py-2 rounded-full text-2xl font-black uppercase italic shadow-xl">
                {currentGloss}
              </div>
            </>
          ) : (
            <div className="text-center px-6">
              <p className="mb-2 text-lg text-fg-2">No translation loaded</p>
              <p className="text-sm text-fg-2">Speak through Omi, or use Browser Mic Mode and click Translate to sign.</p>
            </div>
          )}
        </div>
        )}
        </div>

        {view === 'relay' && <RelayConsole />}
      </div>
    </div>
  );
}
