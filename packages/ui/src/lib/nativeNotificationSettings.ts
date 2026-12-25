import React from 'react';
import { registerPlugin } from '@capacitor/core';

import { isAndroidApp } from '@/lib/platform';

type PushSettingsPlugin = {
  open: () => Promise<void>;
  available: () => Promise<{ available: boolean }>;
};

const PushSettings = registerPlugin<PushSettingsPlugin>('PushSettings');

export const openNativeNotificationSettings = (): Promise<void> => PushSettings.open();

export const isNativePushAvailable = async (): Promise<boolean> => (
  !isAndroidApp() || PushSettings.available().then((result) => result.available, () => false)
);

export const useNativePushUnavailable = (): boolean => {
  const [unavailable, setUnavailable] = React.useState(false);
  React.useEffect(() => {
    let current = true;
    void isNativePushAvailable().then((available) => {
      if (current) setUnavailable(!available);
    });
    return () => { current = false; };
  }, []);
  return unavailable;
};
