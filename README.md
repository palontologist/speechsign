# SpeechSign

**A browser-based ASL ↔ English communication bridge.** SpeechSign gives Deaf and hard-of-hearing people and their hearing conversation partners a place to try speech-to-sign and two-way live relay.

## What works today

- **Live two-way relay:** Sign-Speak `slr`, `asr`, and `slg` over a browser WebRTC session. Signs can become text and voice; speech can return as a signing avatar.
- **Transcript to signing video:** Type or dictate a phrase, or receive a transcript from Omi. Sign-Speak generates a signing video asynchronously.
- **Omi transcript webhook:** Omi posts transcript segments to SpeechSign; the open page picks up new transcripts and displays their signing output.
- **Fallback pose renderer:** If Sign-Speak generation is not configured or unavailable, SpeechSign uses the existing SpeechSign `spoken_text_to_signed_pose` cloud function and renders its `.pose` output.
- **Found 34:** Shown as a related direction in development; it is not wired into the live demo yet.

See [the landing-page research](docs/landing-page-research.md) for the UX references and [the sign-generation guide](docs/sign-generation.md) for the API and Omi flow.

## Run locally

Requirements: Node.js 20+, a Turso database, and (optionally) a Sign-Speak API key.

```bash
npm install
npm run dev
```

Set these in `.env`:

```env
TURSO_DATABASE_URL="your_url"
TURSO_AUTH_TOKEN="your_token"
SIGN_SPEAK_API_KEY="s8k_sk_..." # optional; IRIS is accepted as an alias
SIGN_SPEAK_BETA=""              # optional: slr-continuous,sign-activity-detection
```

The Sign-Speak key is used only by server routes. Without it, transcript-to-sign falls back to the legacy pose endpoint and the WebRTC relay is clearly labeled as mock mode.

## Connect Omi

1. Install [SpeechSign from the Omi App Store](https://app.omi.me/my-apps/01KWRHPZCB704KG9W0RF2ZMDS2).
2. Set the webhook URL to `https://speechsign.vercel.app/api/omi/interpret`.
3. Select **Transcript Segment Processed** and start live listen.
4. Keep the SpeechSign page open to receive new transcripts and render signing output.

The webhook stores transcript text in Turso. The page then submits new text to Sign-Speak. This is a lightweight bridge, not a durable background job queue; see [the integration notes](docs/sign-generation.md#omi-webhook-flow).

## Safety and scope

The current sign-language paths target ASL. Machine-generated sign output is assistive and may omit nuance; it is not a substitute for a qualified interpreter in high-stakes conversations.

## Mobile relay

The Android Capacitor shell adds a floating captions overlay. Build it with `RELAY_WEB_URL=<your-deploy-url> npx cap sync android`, then `cd android && ./gradlew assembleDebug`. See [docs/mobile.md](docs/mobile.md) for platform details.

## License

MIT. See `LICENSE`.
