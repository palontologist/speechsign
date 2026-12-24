'use client';

import { useEffect, useRef, useState } from 'react';
import { usePhraseMemory } from '@/hooks/usePhraseMemory';
import { useRelaySession, type RelayStatus } from '@/hooks/useRelaySession';
import { ensureOverlayPermission, isAndroid, RelayOverlay } from '@/lib/relay/overlay';
import { PHRASE_PACKS } from '@/lib/relay/packs';

const STATUS_LABEL: Record<RelayStatus, string> = {
  idle: 'offline',
  connecting: 'connecting',
  waiting: 'waiting room',
  live: 'live',
  error: 'error',
};

const STATUS_STYLE: Record<RelayStatus, string> = {
  idle: 'bg-surface-2 text-fg-2',
  connecting: 'bg-accent-tint text-accent-text',
  waiting: 'bg-warning-tint text-warning-text',
  live: 'bg-success-tint text-success-text',
  error: 'bg-danger-tint text-danger-text',
};

type DocumentPipApi = {
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>;
};

function documentPip(): DocumentPipApi | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { documentPictureInPicture?: DocumentPipApi })
    .documentPictureInPicture;
}

const FLOAT_CSS = `
  :root { color-scheme: dark; }
  body { margin:0; font-family: ui-sans-serif, system-ui, sans-serif; background:#0a0f1e; color:#f3f5fb; display:flex; flex-direction:column; height:100vh; }
  header { display:flex; justify-content:space-between; padding:10px 14px; border-bottom:1px solid #263356; font-size:12px; font-weight:700; letter-spacing:.04em; color:#9aa8c7; }
  #pip-signed { flex:1; margin:0; padding:14px; font-size:22px; font-weight:700; line-height:1.3; overflow:auto; }
  #pip-spoken { margin:0; padding:0 14px 12px; font-size:14px; color:#5eead4; min-height:1.5em; }
  #pip-sign { margin:0 14px 14px; padding:14px; border:0; border-radius:12px; background:#ffcf5c; color:#241800; font-weight:800; font-size:16px; }
  #pip-sign:disabled { opacity:.45; }
`;

const FLOAT_BODY = `
<header><span>Relay</span><span id="pip-status">offline</span></header>
<p id="pip-signed">Waiting...</p>
<p id="pip-spoken"></p>
<button id="pip-sign" disabled>Hold to sign</button>
`;

type FloatData = {
  signedText: string;
  spokenText: string;
  status: RelayStatus;
  admitted: boolean;
  autoTrigger: boolean;
  signing: boolean;
};

function syncFloat(win: Window, data: FloatData) {
  const doc = win.document;
  const signed = doc.getElementById('pip-signed');
  const spoken = doc.getElementById('pip-spoken');
  const status = doc.getElementById('pip-status');
  const sign = doc.getElementById('pip-sign') as HTMLButtonElement | null;
  if (signed) signed.textContent = data.signedText || 'Waiting...';
  if (spoken) spoken.textContent = data.spokenText;
  if (status) status.textContent = STATUS_LABEL[data.status];
  if (sign) {
    sign.disabled = !data.admitted || data.autoTrigger;
    sign.textContent = data.signing ? 'Signing - release' : 'Hold to sign';
  }
}

function Pack({
  name,
  phrases,
  onPick,
}: {
  name: string;
  phrases: string[];
  onPick: (text: string) => void;
}) {
  return (
    <div>
      <h4 className="mb-1 text-xs font-bold uppercase tracking-wider text-fg-2">
        {name}
      </h4>
      <div className="flex flex-wrap gap-2">
        {phrases.map((phrase) => (
          <button
            key={phrase}
            type="button"
            onClick={() => onPick(phrase)}
            className="min-h-[44px] rounded-full border border-line bg-surface-2 px-4 py-2.5 text-left text-sm font-medium text-fg transition-colors hover:border-accent hover:text-accent-text"
            title="Plays from phrase memory: no sign recognition needed"
          >
            {phrase}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function RelayConsole({ compact = false }: { compact?: boolean }) {
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [avatarEnabled, setAvatarEnabled] = useState(true);
  const [voice, setVoice] = useState('default-female');
  const [callMode, setCallMode] = useState(false);

  const relay = useRelaySession({ autoSpeak, avatarEnabled, voice });
  const { stats, recents, remember, recordHit } = usePhraseMemory();

  const cameraRef = useRef<HTMLVideoElement | null>(null);
  const avatarRef = useRef<HTMLVideoElement | null>(null);
  const pipRef = useRef<Window | null>(null);
  const [floatNote, setFloatNote] = useState('');
  const [overlayOn, setOverlayOn] = useState(false);

  // The overlay listener is registered once; this ref keeps it using the
  // latest session callbacks without re-subscribing every render.
  const relayRef = useRef(relay);
  useEffect(() => {
    relayRef.current = relay;
  });

  useEffect(() => {
    if (cameraRef.current) cameraRef.current.srcObject = relay.cameraStream;
  }, [relay.cameraStream]);

  useEffect(() => {
    if (avatarRef.current) avatarRef.current.srcObject = relay.avatarStream;
  }, [relay.avatarStream]);

  // Anything recognized (or replayed from the phrasebook) joins local memory.
  useEffect(() => {
    const text = relay.signedText;
    if (!text || text === '...') return;
    const timer = window.setTimeout(() => remember(text), 1200);
    return () => window.clearTimeout(timer);
  }, [relay.signedText, remember]);

  // Mirror the conversation into the always-on-top window while it is open.
  useEffect(() => {
    const win = pipRef.current;
    if (!win || win.closed) return;
    syncFloat(win, {
      signedText: relay.signedText,
      spokenText: relay.spokenText,
      status: relay.status,
      admitted: relay.admitted,
      autoTrigger: relay.autoTrigger,
      signing: relay.signing,
    });
  }, [
    relay.signedText,
    relay.spokenText,
    relay.status,
    relay.admitted,
    relay.autoTrigger,
    relay.signing,
  ]);

  // Android floating overlay: mirror captions and wire its controls back.
  useEffect(() => {
    if (!isAndroid()) return;
    let disposed = false;
    let handle: { remove: () => Promise<void> } | null = null;
    RelayOverlay.addListener('overlayEvent', (data) => {
      if (data.event === 'signStart') relayRef.current.startSigning();
      if (data.event === 'signStop') relayRef.current.stopSigning();
    })
      .then((h) => {
        if (disposed) void h.remove();
        else handle = h;
      })
      .catch(() => {
        // overlay plugin is only present in the native Android build
      });
    return () => {
      disposed = true;
      if (handle) void handle.remove();
    };
  }, []);

  useEffect(() => {
    if (!overlayOn) return;
    void RelayOverlay.update({
      signedText: relay.signedText,
      spokenText: relay.spokenText,
      status: STATUS_LABEL[relay.status],
    });
  }, [overlayOn, relay.signedText, relay.spokenText, relay.status]);

  useEffect(
    () => () => {
      if (isAndroid()) void RelayOverlay.hide();
    },
    [],
  );

  async function toggleOverlay() {
    if (!isAndroid()) {
      setFloatNote('The floating overlay is Android-only; use Float window on desktop.');
      return;
    }
    if (overlayOn) {
      await RelayOverlay.hide();
      setOverlayOn(false);
      return;
    }
    if (!relay.admitted) {
      setFloatNote('Start Relay first.');
      return;
    }
    try {
      const granted = await ensureOverlayPermission();
      if (!granted) {
        setFloatNote('Allow "Display over other apps" to use the overlay.');
        return;
      }
      await RelayOverlay.show({
        signedText: relay.signedText,
        spokenText: relay.spokenText,
        status: STATUS_LABEL[relay.status],
      });
      setOverlayOn(true);
      setFloatNote('');
    } catch {
      setFloatNote('The Android overlay is available in the native app build.');
    }
  }

  function floatApp() {
    if (isAndroid()) void toggleOverlay();
    else void openFloat();
  }

  async function openFloat() {
    const api = documentPip();
    if (!api) {
      setFloatNote('Floating needs Chrome, Edge or Firefox on desktop.');
      return;
    }
    setFloatNote('');
    const win = await api.requestWindow({ width: 420, height: 320 });
    pipRef.current = win;
    win.document.title = 'Relay';
    const style = win.document.createElement('style');
    style.textContent = FLOAT_CSS;
    win.document.head.appendChild(style);
    win.document.body.innerHTML = FLOAT_BODY;
    const signBtn = win.document.getElementById('pip-sign');
    signBtn?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      relay.startSigning();
    });
    signBtn?.addEventListener('pointerup', relay.stopSigning);
    signBtn?.addEventListener('pointercancel', relay.stopSigning);
    syncFloat(win, {
      signedText: relay.signedText,
      spokenText: relay.spokenText,
      status: relay.status,
      admitted: relay.admitted,
      autoTrigger: relay.autoTrigger,
      signing: relay.signing,
    });
    win.addEventListener('pagehide', () => {
      pipRef.current = null;
    });
  }

  const pick = (text: string) => {
    recordHit();
    remember(text);
    relay.playPhrase(text);
  };

  const active = relay.status !== 'idle' && relay.status !== 'error';

  return (
    <section
      id="panel-relay"
      aria-labelledby="relay-heading"
      className={`relay-enter ${compact ? '' : 'mt-8'} ${callMode ? 'mx-auto max-w-2xl' : ''}`}
    >
      <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="relay-heading" className="text-lg font-bold tracking-tight text-fg">Two-way Relay</h2>
            <span
              className={`rounded-full px-2 py-1 text-xs font-semibold ${
                relay.mock ? 'bg-warning-tint text-warning-text' : 'bg-accent-tint text-accent-text'
              }`}
            >
              {relay.mock ? 'Mock mode' : 'Sign-Speak IRIS 5'}
            </span>
            <span
              className={`rounded-full px-2 py-1 text-xs font-semibold ${STATUS_STYLE[relay.status]}`}
            >
              {STATUS_LABEL[relay.status]}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!compact && (
              <>
                <button
                  type="button"
                  onClick={floatApp}
                  title="Float over other apps: Android overlay in the native build, always-on-top window on desktop"
                  className="min-h-[44px] rounded-lg border border-line-strong px-4 text-sm font-semibold text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg"
                >
                  {overlayOn ? 'Hide overlay' : 'Float captions'}
                </button>
                {floatNote && <span className="text-xs text-fg-2">{floatNote}</span>}
                <button
                  type="button"
                  onClick={() => setCallMode((v) => !v)}
                  aria-pressed={callMode}
                  className="min-h-[44px] rounded-lg border border-line-strong px-4 text-sm font-semibold text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg"
                >
                  {callMode ? 'Exit call mode' : 'Call mode'}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => void (active ? relay.disconnect() : relay.connect())}
              className={`min-h-[44px] rounded-lg px-5 text-sm font-semibold text-white transition-all ${
                active ? 'bg-danger-fill hover:brightness-110' : 'bg-accent-fill hover:brightness-110'
              }`}
            >
              {active ? 'End conversation' : 'Start conversation'}
            </button>
          </div>
        </div>

        {relay.error && (
          <p
            role="alert"
            className="mb-4 rounded-lg border border-line bg-danger-tint px-3 py-2 text-sm text-danger-text"
          >
            {relay.error}
          </p>
        )}

        <div className={`grid gap-4 ${callMode ? '' : 'md:grid-cols-2'}`}>
          <div className="rounded-xl border border-line border-t-4 border-t-sign bg-surface p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-bold text-fg">You sign</h3>
              <span className="text-xs font-semibold uppercase tracking-wide text-sign-text">
                {relay.signing ? 'signing' : relay.admitted ? 'ready' : 'idle'}
              </span>
            </div>
            <div className="relative aspect-video overflow-hidden rounded-lg bg-black">
              <video
                ref={cameraRef}
                autoPlay
                muted
                playsInline
                className="h-full w-full object-cover"
              />
              {relay.avatarStream && (
                <video
                  ref={avatarRef}
                  autoPlay
                  muted
                  playsInline
                  className="absolute bottom-2 right-2 aspect-[3/4] w-2/5 max-w-[160px] rounded-md border-2 border-line-strong bg-black object-cover"
                />
              )}
              {!relay.cameraStream && (
                <div className="absolute inset-0 grid place-items-center px-4 text-center text-sm text-white/60">
                  Camera starts when you press Start
                </div>
              )}
            </div>
            <p className="mt-2 text-xs leading-5 text-fg-2">
              Sign input: frame your hands, then hold the button while signing. When sign detection is enabled, it can trigger automatically.
            </p>
            <p
              aria-live="polite"
              className={`mt-3 min-h-[3rem] rounded-lg border border-dashed border-line-strong bg-surface-2 p-3 font-semibold text-fg ${
                callMode ? 'text-xl' : ''
              }`}
            >
              {relay.signedText || 'Waiting...'}
            </p>
            <button
              type="button"
              aria-pressed={relay.signing}
              disabled={!relay.admitted || relay.autoTrigger}
              onPointerDown={(e) => {
                e.preventDefault();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // pointer capture is a nicety, not required
                }
                relay.startSigning();
              }}
              onPointerUp={relay.stopSigning}
              onPointerCancel={relay.stopSigning}
              onKeyDown={(e) => {
                if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                  e.preventDefault();
                  relay.startSigning();
                }
              }}
              onKeyUp={(e) => {
                if (e.key === ' ' || e.key === 'Enter') relay.stopSigning();
              }}
              className={`mt-3 min-h-[62px] w-full touch-none select-none rounded-xl px-4 py-4 text-base font-bold transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
                relay.signing
                  ? 'bg-speech-btn text-on-speech shadow-sm'
                  : 'bg-sign-btn text-on-sign hover:brightness-105'
              }`}
            >
              {relay.autoTrigger
                ? 'Listening for signs...'
                : relay.signing
                  ? 'Signing - release to send'
                  : 'Hold to sign'}
            </button>
          </div>

          <div className="rounded-xl border border-line border-t-4 border-t-speech bg-surface p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-bold text-fg">They speak</h3>
              <span className="text-xs font-semibold uppercase tracking-wide text-speech-text">
                {relay.usageSeconds ? `${relay.usageSeconds.toFixed(1)} s API` : '0 s API'}
              </span>
            </div>
            <p
              aria-live="polite"
              className={`min-h-[8rem] rounded-lg border border-dashed border-line-strong bg-surface-2 p-3 font-semibold text-fg ${
                callMode ? 'text-3xl' : 'text-2xl'
              }`}
            >
              {relay.spokenText || 'Waiting for speech...'}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-fg-2">
              <label className="flex items-center gap-2 font-medium">
                Voice
                <select
                  value={voice}
                  onChange={(e) => setVoice(e.target.value)}
                  className="min-h-[44px] rounded-md border border-line bg-surface-2 px-2 py-1.5 text-fg"
                >
                  <option value="default-female">Female</option>
                  <option value="default-male">Male</option>
                </select>
              </label>
              <label className="flex items-center gap-2 font-medium">
                <input
                  type="checkbox"
                  checked={autoSpeak}
                  onChange={(e) => setAutoSpeak(e.target.checked)}
                  className="h-5 w-5 accent-accent"
                />
                Auto-speak
              </label>
              <label className="flex items-center gap-2 font-medium">
                <input
                  type="checkbox"
                  checked={avatarEnabled}
                  onChange={(e) => setAvatarEnabled(e.target.checked)}
                  className="h-5 w-5 accent-accent"
                />
                Avatar
              </label>
            </div>
          </div>
        </div>

        {!compact && !callMode && (
          <div className="mt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold tracking-tight text-fg">Muscle-memory phrasebook</h3>
              <span className="rounded-full bg-surface-2 px-2 py-1 text-xs font-semibold text-fg-2">
                {stats.hits} hits &middot; ~{stats.secondsSaved.toFixed(0)} s of
                recognition avoided
              </span>
            </div>
            <p className="mb-3 text-sm text-fg-2">
              Cached phrases are spoken directly: no recognition runs, so they work offline
              and cost no API seconds.
            </p>
            <div className="space-y-3">
              {recents.length > 0 && (
                <Pack name="Recent" phrases={recents} onPick={pick} />
              )}
              {PHRASE_PACKS.map((pack) => (
                <Pack
                  key={pack.id}
                  name={pack.name}
                  phrases={pack.phrases}
                  onPick={pick}
                />
              ))}
            </div>
          </div>
        )}

        {!compact && !callMode && (
          <div className="mt-5 rounded-xl border border-line bg-surface-2 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold tracking-tight text-fg">Android overlay app</h3>
                <p className="text-sm text-fg-2">
                  Install the APK, allow &ldquo;Display over other apps&rdquo;, then press{' '}
                  <strong>Float captions</strong> in Relay.
                </p>
              </div>
              <a
                href="/relay-android.apk"
                download
                className="inline-flex min-h-[44px] items-center rounded-lg bg-accent-fill px-5 text-sm font-semibold text-white transition-all hover:brightness-110"
              >
                Download APK
              </a>
            </div>
            <ol className="mt-3 list-inside list-decimal space-y-1 text-sm text-fg-2">
              <li>Download and open the APK (allow install from this source if asked).</li>
              <li>
                Open Relay, start a session, press <strong>Float captions</strong>, and grant
                &ldquo;Display over other apps&rdquo;.
              </li>
              <li>The bubble stays above Zoom, Meet or any other app; tap it for captions.</li>
            </ol>
            <p className="mt-2 text-xs text-fg-2">
              No Android phone? Use <strong>Float captions</strong> on desktop (Picture-in-Picture) or
              open Relay on a second device.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
