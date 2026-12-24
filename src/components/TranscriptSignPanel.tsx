'use client';

import { useEffect, useRef, useState } from 'react';
import { defineCustomElements } from 'pose-viewer/loader';
import { useSignGeneration } from '@/hooks/useSignGeneration';

const OMI_WEBHOOK_URL = 'https://speechsign.vercel.app/api/omi/interpret';

export default function TranscriptSignPanel() {
  const [lastOmiText, setLastOmiText] = useState('');
  const [omiSeen, setOmiSeen] = useState(false);
  const [playbackError, setPlaybackError] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const lastOmiEventRef = useRef<string | null>(null);
  const { videoUrl, poseUrl, busy, status, notice, run } = useSignGeneration();

  useEffect(() => {
    defineCustomElements();
  }, []);

  useEffect(() => {
    let disposed = false;
    let hasBaseline = false;
    let timer: number | undefined;

    async function pollOmi() {
      try {
        const response = await fetch('/api/omi/latest', { cache: 'no-store' });
        if (!response.ok) return;
        const data = (await response.json()) as {
          id?: number | string;
          transcript?: unknown;
          timestamp?: unknown;
        };
        if (disposed) return;

        const text = typeof data.transcript === 'string' ? data.transcript.trim() : '';
        const eventId = String(data.id ?? `${String(data.timestamp ?? '')}:${text}`);
        if (!hasBaseline) {
          hasBaseline = true;
          lastOmiEventRef.current = eventId;
          setOmiSeen(true);
          return;
        }
        if (!text || eventId === lastOmiEventRef.current) return;

        lastOmiEventRef.current = eventId;
        setLastOmiText(text);
        setPlaybackError(false);
        setVideoReady(false);
        void run(text, 'Omi transcript');
      } catch {
        // Omi is optional; the rest of SpeechSign remains usable.
      } finally {
        if (!disposed) timer = window.setTimeout(() => void pollOmi(), 1500);
      }
    }

    void pollOmi();
    return () => {
      disposed = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [run]);

  return (
    <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
      <div className="rounded-xl border border-line bg-surface p-5 md:p-6">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-fg-2">Omi webhook</p>
            <h3 className="text-xl font-semibold tracking-tight text-fg">Keep the transcript flowing.</h3>
          </div>
          <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs ${omiSeen ? 'border-[#27a644]/30 text-[#58d277]' : 'border-line text-fg-2'}`}>
            {omiSeen ? 'Page listening' : 'Starting'}
          </span>
        </div>
        <p className="text-sm leading-6 text-fg-2">
          Omi sends transcript segments to SpeechSign. Keep this page open while recording; new
          segments are sent to Sign-Speak and rendered here.
        </p>
        <ol className="mt-5 space-y-3 text-sm leading-5 text-fg-2">
          <li>
            <span className="mr-2 font-mono text-xs text-fg-2">01</span>
            Install{' '}
            <a
              href="https://app.omi.me/my-apps/01KWRHPZCB704KG9W0RF2ZMDS2"
              target="_blank"
              rel="noreferrer"
              className="text-[#aeb0ff] underline decoration-white/20 underline-offset-4 hover:decoration-current"
            >
              SpeechSign from the Omi App Store
            </a>
            .
          </li>
          <li>
            <span className="mr-2 font-mono text-xs text-fg-2">02</span>
            Set webhook URL to:
            <code className="mt-2 block break-all rounded-md border border-line bg-page px-2.5 py-2 font-mono text-xs leading-5 text-fg">
              {OMI_WEBHOOK_URL}
            </code>
          </li>
          <li>
            <span className="mr-2 font-mono text-xs text-fg-2">03</span>
            Choose <span className="font-mono text-fg">Transcript Segment Processed</span> and start live listen.
          </li>
        </ol>
        {lastOmiText ? (
          <div className="mt-5 rounded-lg border border-line bg-page p-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-fg-2">Latest transcript</p>
            <p className="mt-2 text-sm leading-6 text-fg">{lastOmiText}</p>
          </div>
        ) : (
          <p className="mt-5 rounded-lg border border-dashed border-line-strong px-3 py-3 text-sm text-fg-2">
            Waiting for a new transcript segment…
          </p>
        )}
      </div>

      <div className="flex min-h-[23rem] flex-col overflow-hidden rounded-xl border border-line bg-[#050506]">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-white/60">Signing output</span>
          <span className="flex items-center gap-2 text-xs text-white/60" role="status" aria-live="polite">
            <span className={`h-1.5 w-1.5 rounded-full ${busy ? 'animate-pulse bg-[#7170ff]' : videoUrl || poseUrl ? 'bg-[#27a644]' : 'bg-white/30'}`} />
            {videoUrl && !videoReady ? 'Loading signing video…' : videoReady ? 'Ready · playing muted' : status}
          </span>
        </div>
        <div className="relative flex flex-1 items-center justify-center p-4">
          {videoUrl ? (
            <video
              key={videoUrl}
              src={videoUrl}
              autoPlay
              muted
              controls
              playsInline
              preload="auto"
              className="max-h-[28rem] w-full rounded-lg object-contain"
              aria-label="Sign-Speak signing avatar video"
              onLoadStart={() => setVideoReady(false)}
              onCanPlay={() => setVideoReady(true)}
              onError={() => {
                setPlaybackError(true);
                setVideoReady(false);
              }}
            />
          ) : poseUrl ? (
            <pose-viewer src={poseUrl} style={{ width: '100%', height: '100%', minHeight: '19rem' }} />
          ) : (
            <div className="max-w-sm px-6 text-center">
              <p className="text-base font-medium text-white">
                {busy ? 'Preparing the signing video…' : 'Your Omi signing output will appear here.'}
              </p>
              <p className="mt-2 text-sm leading-6 text-white/55">
                Sign-Speak generates a video from each transcript. The legacy pose service remains
                available as a fallback.
              </p>
            </div>
          )}
        </div>
        {playbackError && (
          <p className="border-t border-white/10 px-4 py-2 text-xs text-[#ff8585]" role="alert">
            The signing video could not be played. Check the generated file or retry with a new transcript.
          </p>
        )}
        {notice && (
          <p className="border-t border-white/10 px-4 py-3 text-xs leading-5 text-white/60" role="status">
            {notice}
          </p>
        )}
      </div>
    </div>
  );
}
