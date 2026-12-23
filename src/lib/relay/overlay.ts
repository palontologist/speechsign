import { Capacitor, registerPlugin } from '@capacitor/core';

export type OverlayText = {
  signedText?: string;
  spokenText?: string;
  status?: string;
};

export type OverlayEvent = { event: 'signStart' | 'signStop' };
type OverlayListenerHandle = { remove: () => Promise<void> };

interface RelayOverlayPlugin {
  checkPermission(): Promise<{ granted: boolean }>;
  requestPermission(): Promise<{ granted: boolean }>;
  show(options: OverlayText): Promise<void>;
  update(options: OverlayText): Promise<void>;
  hide(): Promise<void>;
  addListener(
    eventName: 'overlayEvent',
    listener: (data: OverlayEvent) => void,
  ): Promise<OverlayListenerHandle>;
}

/** Native Android overlay, implemented in android/.../RelayOverlayPlugin.java */
export const RelayOverlay = registerPlugin<RelayOverlayPlugin>('RelayOverlay');

export function isAndroid(): boolean {
  return Capacitor.getPlatform() === 'android';
}

export async function ensureOverlayPermission(): Promise<boolean> {
  const { granted } = await RelayOverlay.checkPermission();
  if (granted) return true;
  const result = await RelayOverlay.requestPermission();
  return result.granted;
}
