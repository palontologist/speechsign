import { useState, useRef, useCallback } from 'react';

interface SpeechRecognitionResultLike {
  transcript: string;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<SpeechRecognitionResultLike>> & { length: number };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function useSpeechRecognition() {
  const [transcript, setTranscript] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const getRecognition = useCallback((): SpeechRecognitionLike | null => {
    if (recognitionRef.current) return recognitionRef.current;
    if (typeof window === 'undefined') return null;

    const scope = window as unknown as Record<string, unknown>;
    const Ctor = (scope.SpeechRecognition || scope.webkitSpeechRecognition) as
      | SpeechRecognitionCtor
      | undefined;
    if (!Ctor) return null;

    const rec = new Ctor();
    rec.interimResults = true;
    rec.continuous = false;

    rec.onresult = (event) => {
      const first = event.results[0];
      const firstResult = first && first[0];
      if (firstResult) setTranscript(firstResult.transcript);
    };
    rec.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      setError(event.error);
      setIsRecording(false);
    };
    rec.onend = () => setIsRecording(false);

    recognitionRef.current = rec;
    return rec;
  }, []);

  const startRecording = useCallback(
    (lang: string = 'en') => {
      const rec = getRecognition();
      if (!rec) {
        setError('browser-not-supported');
        return;
      }
      try {
        rec.lang = lang;
        rec.start();
        setIsRecording(true);
        setTranscript('');
      } catch (e) {
        console.error('Failed to start recording:', e);
      }
    },
    [getRecognition]
  );

  const stopRecording = useCallback(() => {
    const rec = getRecognition();
    if (rec) {
      rec.stop();
      setIsRecording(false);
    }
  }, [getRecognition]);

  return { transcript, setTranscript, isRecording, error, startRecording, stopRecording };
}
