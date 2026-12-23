import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Android/iOS shell for Relay.
 *
 * The WebView loads the Next.js app over HTTPS (or a LAN dev server with
 * RELAY_WEB_URL=http://<ip>:3000). The native overlay plugin is what makes the
 * floating caption window possible on Android.
 */
const config: CapacitorConfig = {
  appId: 'com.found34.relay',
  appName: 'Relay',
  webDir: 'public',
  server: {
    url: process.env.RELAY_WEB_URL || 'https://speechsign.vercel.app',
    cleartext: true,
  },
};

export default config;
