# SpeechSign sign-generation and Omi flow

This documents the current path from a spoken phrase to a signing avatar, including the Sign-Speak primary provider and the legacy pose fallback.

## Which path to use

| Use case | Path | Output |
| --- | --- | --- |
| Live two-way conversation in the browser | Sign-Speak WebRTC through `/api/signspeak/session` and `useRelaySession` | Live speech/sign events and avatar video stream |
| Omi transcript or a typed/dictated phrase | `/api/signspeak/generate` | Asynchronous signing video (MP4) |
| No Sign-Speak key, or Sign-Speak generation unavailable | `/api/proxy-sign` | Legacy `.pose` data rendered by `pose-viewer` |

The WebRTC relay is the real-time streamed experience. REST sign generation runs in the background and can take a moment; the UI shows its job status while it is being prepared.

## Sign-Speak transcript generation

The browser posts text to `POST /api/signspeak/generate`. The server reads `SIGN_SPEAK_API_KEY` (or the existing `IRIS` alias) and keeps the secret off the client. It sends:

```json
{
  "model": "slg.3.md",
  "input": { "text": "Hello. How can I help?" },
  "avatar": "default-female"
}
```

to `POST https://api.sign-speak.com/v1/sign/generations`. Sign-Speak returns a queued job with an id. The browser polls `GET /api/signspeak/generate?generationId=...`, which proxies the corresponding Sign-Speak generation status request. When the job completes, the response contains a same-origin `videoUrl` under `/api/signspeak/video`. That route resolves a fresh provider URL, forwards browser byte-range requests, and serves the MP4 as `video/mp4`; the provider's object store can label these bytes as `application/octet-stream`, which some browsers do not play reliably.

The Sign-Speak API supports up to 10,000 input characters. The current UI allows up to that documented maximum. Sign-Speak generation lifecycle and output details are in its [generation endpoint](https://docs.sign-speak.com/api-reference/sign/generate-a-signing-avatar-video), [get-generation endpoint](https://docs.sign-speak.com/api-reference/sign/get-a-sign-generation), and [background jobs guide](https://docs.sign-speak.com/guides/jobs).

## Omi webhook flow

Configure the Omi app with:

- **Webhook URL:** `https://speechsign.vercel.app/api/omi/interpret`
- **Trigger:** `Transcript Segment Processed`

Omi's real-time transcript trigger sends a POST with a top-level array of transcript segments. `/api/omi/interpret` normalizes that and other known text shapes, then stores the transcript in Turso. It responds quickly to Omi; it does **not** wait for a signing video to finish.

When the SpeechSign page is open, `TranscriptSignPanel` checks `/api/omi/latest` every 1.5 seconds. A newly stored record is sent to `/api/signspeak/generate`, then the UI polls the job until the MP4 is available. Keep the SpeechSign page open during the Omi session. This is a latest-record bridge, not a durable transcript queue; it does not replay older records when the page first opens and fast successive webhook records can be skipped between polls.

## Live WebRTC relay

`POST /api/signspeak/session` mints a short-lived, single-session client secret using the server-side Sign-Speak key. The browser then opens the WebRTC session directly with Sign-Speak and uses the `slr` (sign recognition), `asr` (speech recognition), and `slg` (sign generation) modalities. The secret key stays server-side; the temporary client secret is used only to establish that one session. `useRelaySession` handles camera/microphone consent, session events, avatar video, and closing the call.

See the [Sign-Speak real-time guide](https://docs.sign-speak.com/guides/realtime) for the provider protocol.

## Existing API fallback: SpeechSign sign-mt cloud function

The original transcript-to-sign source is retained as a fallback:

1. `/api/proxy-sign` receives `text`, `spoken` (default `en`), and `signed` (default `ase`) as query parameters.
2. It requests `spoken_text_to_signed_pose` at `us-central1-sign-mt.cloudfunctions.net`.
3. It passes the binary response through as pose data; the browser renders it with `pose-viewer`.

The current fallback route is `/api/proxy-sign?text=...&spoken=en&signed=ase`. The new generation route returns this fallback when no Sign-Speak key is configured or a Sign-Speak request fails. If a job is accepted but later fails, the browser explicitly retries that phrase through the fallback.

This is a different media format from Sign-Speak's MP4 output. Do not feed the legacy `.pose` response into a video element or the Sign-Speak video URL into `pose-viewer`.

## Configuration

```env
SIGN_SPEAK_API_KEY="s8k_sk_..."
```

Configure the key in the Vercel project environment for production. Never put it in a `NEXT_PUBLIC_*` variable or browser bundle. With no key, transcript generation falls back to sign-mt; the WebRTC relay reports mock mode.
