import { describe, expect, test } from 'bun:test';
import { lightTap, type HapticsHost } from './mobileHaptics';

const tapsOn = async (host: Partial<HapticsHost>): Promise<number> => {
  let taps = 0;
  const { lightImpact = async () => {}, ...rest } = host;
  await lightTap({
    isNativeApp: () => true,
    hasPlugin: () => true,
    lightImpact: () => { taps += 1; return lightImpact(); },
    ...rest,
  });
  return taps;
};

describe('session swipe vibration', () => {
  test('gives one light tap in the native app', async () => {
    expect(await tapsOn({})).toBe(1);
  });

  test('does nothing in a browser', async () => {
    expect(await tapsOn({ isNativeApp: () => false })).toBe(0);
  });

  test('does nothing in a native build without the plugin', async () => {
    expect(await tapsOn({ hasPlugin: () => false })).toBe(0);
  });

  test('swallows a failure from the device', async () => {
    expect(await tapsOn({ lightImpact: async () => { throw new Error('no vibration motor'); } })).toBe(1);
  });
});
