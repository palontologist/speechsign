# Floating Relay on mobile

How the two-way Relay can float over other apps, what each platform actually
allows, and how the pieces are implemented.

## Summary

| Platform | Floating mechanism | Can it listen during a Zoom/Meet call? |
| --- | --- | --- |
| Desktop browser | Document Picture-in-Picture (implemented: **Float** button) | Yes, browser shares camera/mic across tabs; use headphones |
| Android native shell | `SYSTEM_ALERT_WINDOW` overlay hosted by a foreground service (implemented in `android/`) | No for an ordinary overlay: the call app wins the mic. Works when Relay owns the call or the overlay is display-only |
| iOS | No general overlay. Video-call Picture-in-Picture (`AVPictureInPictureVideoCallViewController`) or Live Activity; otherwise a second device | Only as a PiP video-call app with the right background modes |

## Android

The Capacitor shell lives in `android/`:

- `RelayOverlayPlugin.java` - Capacitor bridge (`show`, `update`, `hide`,
  `checkPermission`, `requestPermission`, `overlayEvent` listener).
- `RelayOverlayService.java` - foreground service with a draggable bubble that
  expands into a caption card. The card mirrors the signed and spoken text and
  has a hold-to-sign button that reports back to the web app.
- `AndroidManifest.xml` - `SYSTEM_ALERT_WINDOW`,
  `FOREGROUND_SERVICE_SPECIAL_USE`, `POST_NOTIFICATIONS`, and the service with
  `foregroundServiceType="specialUse"`.

The overlay itself does not capture media, so it uses the `specialUse` FGS type.
The Relay WebView keeps the camera/microphone.

### Build

```bash
# point the WebView at your deployed app (or a LAN dev server)
RELAY_WEB_URL=https://speechsign.vercel.app npx cap sync android
cd android
ANDROID_HOME=$HOME/Android/Sdk ./gradlew assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

Install with `adb install -r app-debug.apk`, grant "Display over other apps"
when the **Float** button asks, then start Relay and press **Float**.

### Capture limits (why the overlay is display-first)

Android shares audio input by priority (`developer.android.com/media/platform/sharing-audio-input`):

- during a voice/VoIP call the call app always receives audio;
- an ordinary app capturing at the same time receives silence;
- only an accessibility service (or a preinstalled privileged app with
  `CAPTURE_AUDIO_OUTPUT`) can share call audio;
- camera access is likewise usually exclusive while a call uses it.

Foreground services that need the camera or microphone must declare the
matching FGS types and while-in-use permissions (Android 14+), and on Android 15
the `SYSTEM_ALERT_WINDOW` exemption for background starts requires a visible
overlay window. The practical options are therefore:

1. Relay is the call app (no Zoom/Meet), so it owns camera and mic.
2. The overlay is display-only while the meeting app owns the call.
3. A second device runs Relay.

## iOS

There is no generic "draw over other apps" API for third-party apps.
The closest options:

- **Video-call Picture-in-Picture** - `AVPictureInPictureVideoCallViewController`
  (iOS 15+) + `AVPictureInPictureController`. The window shows a video layer
  (`AVSampleBufferDisplayLayer`), receives no touches, and needs the app to
  behave like a video-call app (audio session, background modes). Camera in PiP
  needs `isMultitaskingCameraAccessEnabled` on iOS 16+ (entitlement before).
- **Live Activity** (iOS 16.1+) - captions/status in the Dynamic Island and
  Lock Screen, but not floating over another app.
- **Second device / iPad split view** - the reliable fallback.

## Avatar clip caching

Two tiers, both content-addressed by
`sha256(normalized text):avatar:model:quality:fps`:

- **Client** - IndexedDB/OPFS video blobs, LRU with a size cap, prewarmed
  phrase packs, TTS audio cached too.
- **Server** - object storage + metadata table, shared across devices. The
  generation endpoint returns a short-lived download URL, so download and
  persist the bytes immediately; version the namespace by avatar/model.

A 5 s 480p avatar clip at ~1 Mbps is ~0.6 MB; 100 phrases is ~60 MB before
eviction. Precedent: GenASL pre-renders per-gloss clips, Talksign returns
pre-rendered playlists, Stable Signer V3 ships ~9.6 MB per-identity packages.

## Sources

- Android: Sharing audio input; Foreground service types; Restrictions on
  starting foreground services from the background (developer.android.com).
- Apple: "Adopting Picture in Picture for video calls",
  `AVPictureInPictureVideoCallViewController` (developer.apple.com).
- Document Picture-in-Picture: developer.chrome.com, MDN.
- `capacitor-floating-bubble` (Android-only floating WebView plugin).
