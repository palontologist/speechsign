'use client';

import { FormEvent, useEffect, useState } from 'react';
import { defineCustomElements } from 'pose-viewer/loader';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import { useSignGeneration } from '@/hooks/useSignGeneration';

export default function HeroTryDemo() {
  const [text, setText] = useState('Hello. How can I help?');
  const [playbackError, setPlaybackError] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const { transcript, setTranscript, isRecording, error, startRecording, stopRecording } = useSpeechRecognition();
  const { videoUrl, poseUrl, busy, status, run } = useSignGeneration();

  useEffect(() => {
    defineCustomElements();
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPlaybackError(false);
    setVideoReady(false);
    void run(transcript || text, 'Browser demo');
  }

  return (
    <div id="try-demo" className="preview-card scroll-mt-24 overflow-hidden rounded-2xl bg-[#0f1011]">
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] px-4 py-3">
        <div>
          <p className="text-xs font-semibold text-fg">Try speech → sign</p>
          <p className="mt-0.5 text-[10px] text-fg-2">A real Sign-Speak generation. No account required.</p>
        </div>
        <span className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] font-medium text-fg-2">ASL</span>
      </div>

      <form onSubmit={submit} className="p-4 sm:p-5">
        <label htmlFor="hero-sign-text" className="mb-2 block text-xs font-medium text-fg-2">
          Type a short phrase
        </label>
        <textarea
          id="hero-sign-text"
          value={transcript || text}
          onChange={(event) => {
            setTranscript('');
            setText(event.target.value);
          }}
          rows={2}
          maxLength={10_000}
          className="w-full resize-none rounded-lg border border-line-strong bg-[#08090a] px-3 py-3 text-sm leading-6 text-fg placeholder:text-fg-2"
          placeholder="What would you like to say?"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="submit"
            disabled={!text.trim() || busy}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#e5e5e6] px-4 text-sm font-semibold text-[#08090a] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? 'Preparing…' : 'Generate signing'}
            {!busy && <span aria-hidden="true">↗</span>}
          </button>
          <button
            type="button"
            onClick={isRecording ? stopRecording : () => startRecording()}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/10 px-4 text-sm font-medium text-fg transition-colors hover:bg-white/[0.06]"
          >
            <span className={`h-1.5 w-1.5 rounded-full ${isRecording ? 'animate-pulse bg-[#eb5757]' : 'bg-white/35'}`} aria-hidden="true" />
            {isRecording ? 'Stop mic' : 'Use mic'}
          </button>
          <a
            href="#live-translation"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/10 px-4 text-sm font-medium text-fg transition-colors hover:bg-white/[0.06]"
          >
            Sign with camera <span aria-hidden="true">↗</span>
          </a>
        </div>
        {error && (
          <p className="mt-2 text-xs text-[#ffcf78]" role="status">
            Microphone: {error === 'not-allowed' ? 'permission denied' : error}
          </p>
        )}
      </form>

      <div className="border-t border-white/[0.07] bg-[#08090a]">
        <div className="flex items-center justify-between gap-3 px-4 py-2.5">
          <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-white/50">Signing preview</span>
          <span className="text-right text-[10px] text-white/55" role="status" aria-live="polite">
            {videoUrl && !videoReady ? 'Loading signing video…' : videoReady ? 'Ready · playing muted' : status}
          </span>
        </div>
        <div className="flex min-h-32 items-center justify-center px-4 pb-4">
          {videoUrl ? (
            <video
              key={videoUrl}
              src={videoUrl}
              autoPlay
              muted
              controls
              playsInline
              preload="auto"
              className="max-h-72 w-full rounded-lg object-contain"
              aria-label="ASL signing avatar preview"
              onLoadStart={() => setVideoReady(false)}
              onCanPlay={() => setVideoReady(true)}
              onError={() => {
                setPlaybackError(true);
                setVideoReady(false);
              }}
            />
          ) : poseUrl ? (
            <pose-viewer src={poseUrl} style={{ width: '100%', height: '100%', minHeight: '12rem' }} />
          ) : (
            <p className="max-w-xs py-5 text-center text-xs leading-5 text-white/45">
              Enter a phrase and generate its signing video. Sign-Speak may take a short moment.
            </p>
          )}
        </div>
        {playbackError && (
          <p className="px-4 pb-3 text-xs text-[#ff8585]" role="alert">
            The signing video could not be played. Try generating the phrase again.
          </p>
        )}
      </div>
    </div>
  );
}
