'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type SignResponse = {
  provider?: 'sign-speak' | 'legacy';
  generationId?: string;
  status?: string;
  videoUrl?: string | null;
  poseUrl?: string;
  reason?: string;
  error?: string;
};

export function useSignGeneration() {
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [poseUrl, setPoseUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Ready for a phrase.');
  const [notice, setNotice] = useState('');
  const requestIdRef = useRef(0);

  useEffect(
    () => () => {
      requestIdRef.current += 1;
    },
    [],
  );

  const run = useCallback(async (rawText: string, source = 'Text') => {
    const text = rawText.trim();
    if (!text) return;

    const requestId = ++requestIdRef.current;
    setBusy(true);
    setVideoUrl(null);
    setPoseUrl(null);
    setNotice('');
    setStatus(`${source} received · starting Sign-Speak…`);

    async function fallbackToLegacy(reason: string) {
      const response = await fetch('/api/signspeak/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, forceLegacy: true }),
      });
      const fallback = (await response.json()) as SignResponse;
      if (!response.ok || !fallback.poseUrl) {
        throw new Error(fallback.error ?? 'Legacy fallback failed');
      }
      if (requestId !== requestIdRef.current) return;
      setPoseUrl(fallback.poseUrl);
      setVideoUrl(null);
      setNotice(reason || fallback.reason || 'Using the legacy pose service.');
      setStatus('Signed animation ready · legacy fallback');
    }

    try {
      const response = await fetch('/api/signspeak/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const result = (await response.json()) as SignResponse;
      if (requestId !== requestIdRef.current) return;
      if (!response.ok) throw new Error(result.error ?? 'Could not start translation');

      if (result.provider === 'legacy' && result.poseUrl) {
        setPoseUrl(result.poseUrl);
        setNotice(result.reason ?? 'Sign-Speak is unavailable; using the legacy pose service.');
        setStatus('Signed animation ready · legacy fallback');
        return;
      }

      if (!result.generationId) throw new Error('Sign-Speak did not return a generation id');
      setStatus('Sign-Speak is preparing the signing video…');

      for (let attempt = 0; attempt < 60; attempt += 1) {
        if (requestId !== requestIdRef.current) return;
        if (result.videoUrl) {
          setVideoUrl(result.videoUrl);
          setStatus('Signed video ready · Sign-Speak');
          return;
        }

        await new Promise((resolve) => window.setTimeout(resolve, 1500));
        if (requestId !== requestIdRef.current) return;

        const statusResponse = await fetch(
          `/api/signspeak/generate?generationId=${encodeURIComponent(result.generationId)}`,
          { cache: 'no-store' },
        );
        const generation = (await statusResponse.json()) as SignResponse;
        if (!statusResponse.ok) throw new Error(generation.error ?? 'Sign-Speak generation failed');
        if (generation.videoUrl) {
          setVideoUrl(generation.videoUrl);
          setStatus('Signed video ready · Sign-Speak');
          return;
        }
        setStatus(
          generation.status === 'queued'
            ? 'In the Sign-Speak queue…'
            : 'Sign-Speak is preparing the signing video…',
        );
      }

      if (requestId === requestIdRef.current) {
        setStatus('Still processing. You can retry this phrase in a moment.');
      }
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      const message = error instanceof Error ? error.message : 'Translation failed';
      try {
        await fallbackToLegacy(`Sign-Speak unavailable (${message}); showing the legacy pose fallback.`);
      } catch {
        if (requestId === requestIdRef.current) {
          setStatus('Translation failed');
          setNotice('Could not reach Sign-Speak or the legacy pose service. Please try again.');
        }
      }
    } finally {
      if (requestId === requestIdRef.current) setBusy(false);
    }
  }, []);

  return { videoUrl, poseUrl, busy, status, notice, run };
}
