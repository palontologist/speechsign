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
    <div className="flex flex-col items-center min-h-screen p-4 bg-gray-100 text-gray-900">
      <div className="w-full max-w-5xl">
        <div className="text-center mb-8 pt-6">
          <h1 className="text-4xl font-extrabold mb-2 text-blue-900">🤟 SpeechSign</h1>
          <p className="text-gray-600 max-w-2xl mx-auto">
            Two-way sign conversation with Relay, plus speech-to-sign tools and Omi transcripts.
          </p>
        </div>

        <div className="mb-6 flex justify-center gap-2" role="tablist" aria-label="SpeechSign modes">
          <button
            role="tab"
            aria-selected={view === 'relay'}
            onClick={() => setView('relay')}
            className={`rounded-full px-5 py-2 text-sm font-semibold transition-colors ${
              view === 'relay'
                ? 'bg-blue-600 text-white'
                : 'border border-gray-300 bg-white text-gray-700 hover:border-blue-400'
            }`}
          >
            Two-way Relay
          </button>
          <button
            role="tab"
            aria-selected={view === 'translate'}
            onClick={() => setView('translate')}
            className={`rounded-full px-5 py-2 text-sm font-semibold transition-colors ${
              view === 'translate'
                ? 'bg-blue-600 text-white'
                : 'border border-gray-300 bg-white text-gray-700 hover:border-blue-400'
            }`}
          >
            Speech → Sign
          </button>
        </div>

        {view === 'translate' && (
        <div className="grid gap-4 md:grid-cols-2 mb-6">
          <div className="bg-white border border-blue-200 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold text-blue-800">Omi App Mode</h2>
              <span className={`text-xs font-semibold px-2 py-1 rounded-full ${lastOmiAt ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                {lastOmiAt ? `Last transcript: ${lastOmiAt}` : 'Waiting for transcript'}
              </span>
            </div>
            <p className="text-sm text-gray-700 mb-3">
              Best for the Omi integration. Omi captures speech and sends transcripts to SpeechSign. This page only displays the sign avatar — no web mic permission needed here.
            </p>
            <ol className="text-sm text-gray-700 space-y-1 list-decimal list-inside">
              <li>Install SpeechSign from the <a href="https://app.omi.me/my-apps/01KWRHPZCB704KG9W0RF2ZMDS2" target="_blank" rel="noreferrer" className="underline text-blue-800 font-medium">Omi App Store</a>.</li>
              <li>Set Webhook URL to <code className="bg-gray-100 px-1 rounded font-mono text-xs">https://speechsign.vercel.app/api/omi/interpret</code>.</li>
              <li>Set Trigger to <span className="font-mono font-semibold">Transcript Segment Processed</span>.</li>
              <li>Start recording/live listen in Omi; keep this page open to see signs.</li>
            </ol>
          </div>

          <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold text-gray-800">Browser Mic Mode</h2>
              <span className={`text-xs font-semibold px-2 py-1 rounded-full ${isRecording ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-600'}`}>
                {isRecording ? 'Recording' : 'Idle'}
              </span>
            </div>
            <p className="text-sm text-gray-700 mb-4">
              Use this in a normal browser when you want SpeechSign to listen directly through the device microphone.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={isRecording ? stopRecording : () => startRecording()}
                className={`px-5 py-2.5 rounded-full font-semibold transition-all ${
                  isRecording ? 'bg-red-500 text-white' : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
              >
                {isRecording ? 'Stop Recording' : 'Start Recording'}
              </button>
              <button
                onClick={handleTranslate}
                disabled={!transcript || loading}
                className="px-5 py-2.5 bg-green-600 text-white rounded-lg font-semibold disabled:bg-gray-400 transition-all"
              >
                {loading ? 'Translating...' : 'Translate to Sign'}
              </button>
            </div>
            {error && (
              <p className="text-red-500 text-sm mt-3">
                Mic error: {error === 'not-allowed' ? 'Microphone permission denied in this browser/webview. In Omi, use Omi App Mode instead of the web mic button.' : error}
              </p>
            )}
            <div className="text-sm font-medium mt-4 text-gray-700">
              Transcript: <span className="text-blue-600">{transcript || '...'}</span>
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
              <div className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-blue-600 text-white px-6 py-2 rounded-full text-2xl font-black uppercase italic shadow-xl">
                {currentGloss}
              </div>
            </>
          ) : (
            <div className="text-center px-6">
              <p className="text-gray-400 text-lg mb-2">No translation loaded</p>
              <p className="text-gray-500 text-sm">Speak through Omi, or use Browser Mic Mode and click Translate to Sign.</p>
            </div>
          )}
        </div>
        )}

        {view === 'relay' && <RelayConsole />}
      </div>
    </div>
  );
}
