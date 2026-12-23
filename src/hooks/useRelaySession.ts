'use client';

import { useEffect, useRef, useState } from 'react';

const API_BASE = 'https://api.sign-speak.com/v1';

export type RelayStatus = 'idle' | 'connecting' | 'waiting' | 'live' | 'error';

export type RelayOptions = {
  autoSpeak: boolean;
  avatarEnabled: boolean;
  voice: string;
};

type RealtimeEvent = {
  type?: string;
  text?: string;
  segments?: { text?: string }[];
  session?: {
    config?: {
      slr?: { sign_activity_detection?: { autotrigger?: boolean } };
    };
  };
  usage?: { input_seconds?: number };
  error?: { code?: string; message?: string };
  fatal?: boolean;
};

type SessionResponse = {
  mock?: boolean;
  client_secret?: { value?: string };
  ice_servers?: RTCIceServer[];
  error?: { message?: string };
};

const MOCK_SIGNED = [
  'Hi, I am Deaf. I use American Sign Language.',
  'Can you text me instead of calling?',
  "I have an appointment at three o'clock.",
  'Could you write that down for me?',
];

const MOCK_REPLIES = [
  'Sure, I can text you. What do you need?',
  'Of course. Let me write it on this paper.',
  'Yes, we have your appointment. Please take a seat.',
  'No problem, one moment please.',
];

function newEventId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // crypto.randomUUID needs a secure context; plain-HTTP LAN testing does not have one.
  return `evt_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

function waitForIce(pc: RTCPeerConnection, timeoutMs = 2500): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      if (pc.iceGatheringState === 'complete') {
        pc.removeEventListener('icegatheringstatechange', done);
        resolve();
      }
    };
    pc.addEventListener('icegatheringstatechange', done);
    window.setTimeout(resolve, timeoutMs);
  });
}

/**
 * Two-way Sign-Speak conversation: slr (sign -> text), asr (speech -> text),
 * slg (text -> signing avatar) over one realtime WebRTC session.
 */
export function useRelaySession(options: RelayOptions) {
  const [status, setStatus] = useState<RelayStatus>('idle');
  const [mock, setMock] = useState(false);
  const [signedText, setSignedText] = useState('');
  const [spokenText, setSpokenText] = useState('');
  const [usageSeconds, setUsageSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [signing, setSigning] = useState(false);
  const [admitted, setAdmitted] = useState(false);
  const [autoTrigger, setAutoTrigger] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [avatarStream, setAvatarStream] = useState<MediaStream | null>(null);

  const optionsRef = useRef(options);
  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const callUrlRef = useRef<string | null>(null);
  const clientSecretRef = useRef<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const asrMutedRef = useRef(false);
  const mockRef = useRef(false);
  const admittedRef = useRef(false);
  const autoTriggerRef = useRef(false);
  const signingRef = useRef(false);
  const connectedRef = useRef(false);
  const ttsCacheRef = useRef(new Map<string, string>());
  const mockTimersRef = useRef<number[]>([]);
  const mockIndexRef = useRef(0);
  const handlerRef = useRef<(msg: RealtimeEvent) => void>(() => {});

  // ------------------------------------------------------------- primitives

  function sendEvent(ev: Record<string, unknown>) {
    const dc = dcRef.current;
    if (!dc || dc.readyState !== 'open') return;
    dc.send(JSON.stringify({ event_id: newEventId(), ...ev }));
  }

  function muteAsr(muted: boolean) {
    if (mockRef.current || !connectedRef.current || asrMutedRef.current === muted) {
      return;
    }
    asrMutedRef.current = muted;
    sendEvent({ type: muted ? 'asr.mute' : 'asr.unmute' });
  }

  function browserSpeak(text: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      muteAsr(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.onend = () => muteAsr(false);
    utter.onerror = () => muteAsr(false);
    window.speechSynthesis.speak(utter);
  }

  async function speak(text: string) {
    const clean = text.trim();
    if (!clean) return;
    muteAsr(true);
    try {
      let url = ttsCacheRef.current.get(clean);
      if (!url) {
        const res = await fetch('/api/signspeak/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: clean, voice: optionsRef.current.voice }),
        });
        if (!res.ok) throw new Error('tts unavailable');
        const blob = await res.blob();
        url = URL.createObjectURL(blob);
        ttsCacheRef.current.set(clean, url);
      }
      const audio = new Audio(url);
      audio.onended = () => muteAsr(false);
      audio.onerror = () => muteAsr(false);
      await audio.play();
    } catch {
      browserSpeak(clean);
    }
  }

  function playPhrase(text: string) {
    setSignedText(text);
    void speak(text);
  }

  // ----------------------------------------------------------------- events

  function handleEvent(msg: RealtimeEvent) {
    switch (msg.type) {
      case 'session.created':
        setStatus('connecting');
        break;
      case 'session.waiting':
        setStatus('waiting');
        break;
      case 'session.admitted': {
        admittedRef.current = true;
        setAdmitted(true);
        setStatus('live');
        const cfg = msg.session?.config ?? {};
        const at = Boolean(cfg.slr?.sign_activity_detection?.autotrigger);
        autoTriggerRef.current = at;
        setAutoTrigger(at);
        break;
      }
      case 'slr.transcript.delta':
      case 'slr.transcript.done': {
        const text =
          Array.isArray(msg.segments) && msg.segments.length
            ? msg.segments.map((s) => s.text ?? '').join(' ').trim()
            : String(msg.text ?? '').trim();
        if (!text) break;
        setSignedText(text);
        if (msg.type === 'slr.transcript.done' && optionsRef.current.autoSpeak) {
          void speak(text);
        }
        break;
      }
      case 'asr.transcript.delta':
        setSpokenText(String(msg.text ?? ''));
        break;
      case 'asr.transcript.done': {
        const text = String(msg.text ?? '');
        setSpokenText(text);
        if (text && optionsRef.current.avatarEnabled) {
          sendEvent({ type: 'slg.render', text });
        }
        break;
      }
      case 'usage.update': {
        const secs = Number(msg.usage?.input_seconds ?? 0);
        if (Number.isFinite(secs)) setUsageSeconds(secs);
        break;
      }
      case 'error': {
        const text = msg.error?.code || msg.error?.message || 'Sign-Speak error';
        setError(String(text));
        setStatus('error');
        if (msg.fatal) void disconnect();
        break;
      }
      case 'session.ended':
        void disconnect();
        break;
      default:
        break;
    }
  }

  // Keep the data-channel callback pointing at the latest handler without
  // touching refs during render.
  useEffect(() => {
    handlerRef.current = handleEvent;
  });

  // ------------------------------------------------------------- connection

  async function connectMock() {
    mockRef.current = true;
    setMock(true);
    admittedRef.current = true;
    setAdmitted(true);
    connectedRef.current = true;
    setStatus('live');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: { facingMode: 'user' },
      });
      streamRef.current = stream;
      setCameraStream(stream);
    } catch {
      // Mock mode still demonstrates the conversation without a camera.
    }
  }

  async function connectRealtime(data: SessionResponse) {
    const secret = data?.client_secret?.value as string | undefined;
    if (!secret) throw new Error('No client secret returned');
    clientSecretRef.current = secret;

    const pc = new RTCPeerConnection({ iceServers: data.ice_servers ?? [] });
    pcRef.current = pc;
    pc.ontrack = (event) => {
      setAvatarStream(event.streams[0] ?? new MediaStream([event.track]));
    };

    const dc = pc.createDataChannel('sign-speak-events');
    dcRef.current = dc;
    dc.onmessage = (event) => {
      try {
        handlerRef.current(JSON.parse(event.data) as RealtimeEvent);
      } catch {
        // ignore malformed events
      }
    };

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
    });
    streamRef.current = stream;
    setCameraStream(stream);
    // The server reads the first media section as audio, the second as video.
    stream.getAudioTracks().forEach((t) => pc.addTrack(t, stream));
    stream.getVideoTracks().forEach((t) => pc.addTrack(t, stream));

    await pc.setLocalDescription(await pc.createOffer());
    await waitForIce(pc);

    const res = await fetch(`${API_BASE}/realtime/calls`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secret}`,
        'Content-Type': 'application/sdp',
      },
      body: pc.localDescription?.sdp ?? '',
    });
    if (res.status !== 201) {
      const detail = await res.text();
      throw new Error(`Call rejected (${res.status}): ${detail.slice(0, 160)}`);
    }
    const location = res.headers.get('Location');
    callUrlRef.current = location ? new URL(location, API_BASE).toString() : null;
    await pc.setRemoteDescription({ type: 'answer', sdp: await res.text() });
    connectedRef.current = true;
  }

  async function connect() {
    setError(null);
    setStatus('connecting');
    try {
      const res = await fetch('/api/signspeak/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      const data = (await res.json()) as SessionResponse;
      if (!res.ok) throw new Error(data?.error?.message || 'Session failed');
      if (data.mock) await connectMock();
      else await connectRealtime(data);
    } catch (err) {
      await disconnect();
      setError(err instanceof Error ? err.message : String(err));
      setStatus('error');
    }
  }

  async function disconnect() {
    const callUrl = callUrlRef.current;
    const secret = clientSecretRef.current;
    if (callUrl && secret && !mockRef.current) {
      try {
        await fetch(callUrl, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${secret}` },
        });
      } catch {
        // the session may already be gone
      }
    }
    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch {
        // already closed
      }
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    mockTimersRef.current.forEach((t) => window.clearTimeout(t));
    mockTimersRef.current = [];
    pcRef.current = null;
    dcRef.current = null;
    callUrlRef.current = null;
    clientSecretRef.current = null;
    streamRef.current = null;
    connectedRef.current = false;
    admittedRef.current = false;
    autoTriggerRef.current = false;
    signingRef.current = false;
    asrMutedRef.current = false;
    mockRef.current = false;
    setMock(false);
    setAdmitted(false);
    setAutoTrigger(false);
    setSigning(false);
    setCameraStream(null);
    setAvatarStream(null);
    setStatus('idle');
  }

  // ----------------------------------------------------------------- signing

  function mockSignStart() {
    setSignedText('...');
    const t = window.setTimeout(() => {
      const text = MOCK_SIGNED[mockIndexRef.current % MOCK_SIGNED.length];
      setSignedText(text);
      if (optionsRef.current.autoSpeak) browserSpeak(text);
      const t2 = window.setTimeout(() => {
        setSpokenText(MOCK_REPLIES[mockIndexRef.current % MOCK_REPLIES.length]);
        mockIndexRef.current += 1;
      }, 1600);
      mockTimersRef.current.push(t2);
    }, 1500);
    mockTimersRef.current.push(t);
  }

  function mockSignStop() {
    mockTimersRef.current.forEach((t) => window.clearTimeout(t));
    mockTimersRef.current = [];
    setSignedText((prev) => (prev === '...' ? '' : prev));
  }

  function startSigning() {
    if (!connectedRef.current || !admittedRef.current || signingRef.current) return;
    if (autoTriggerRef.current) return;
    signingRef.current = true;
    setSigning(true);
    if (mockRef.current) mockSignStart();
    else sendEvent({ type: 'slr.start' });
  }

  function stopSigning() {
    if (!signingRef.current) return;
    signingRef.current = false;
    setSigning(false);
    if (mockRef.current) mockSignStop();
    else sendEvent({ type: 'slr.stop' });
  }

  // Stop camera tracks if the component unmounts mid-session.
  useEffect(() => {
    return () => {
      try {
        pcRef.current?.close();
      } catch {
        // already closed
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return {
    status,
    mock,
    signedText,
    spokenText,
    usageSeconds,
    error,
    signing,
    admitted,
    autoTrigger,
    cameraStream,
    avatarStream,
    connect,
    disconnect,
    startSigning,
    stopSigning,
    speak,
    playPhrase,
  };
}
