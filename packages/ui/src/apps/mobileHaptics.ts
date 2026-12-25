import { Capacitor } from '@capacitor/core';

import { isCapacitorApp } from '@/lib/platform';

export type HapticsHost = {
  isNativeApp: () => boolean;
  hasPlugin: () => boolean;
  lightImpact: () => Promise<void>;
};

const nativeHapticsHost: HapticsHost = {
  isNativeApp: isCapacitorApp,
  hasPlugin: () => Capacitor.isPluginAvailable('Haptics'),
  lightImpact: async () => {
    const { Haptics, ImpactStyle } = await import('@capacitor/haptics');
    await Haptics.impact({ style: ImpactStyle.Light });
  },
};

export const lightTap = async (host: HapticsHost): Promise<void> => {
  if (!host.isNativeApp() || !host.hasPlugin()) return;
  await host.lightImpact().catch(() => undefined);
};

export const notifySessionSwipeReady = (): void => {
  void lightTap(nativeHapticsHost);
};
