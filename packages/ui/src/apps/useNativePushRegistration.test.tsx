/**
 * A build whose package has no Firebase client has no FirebaseApp, and there
 * `PushNotifications.register()` throws on Capacitor's plugin thread, which
 * ends the app. These tests run the hook through Capacitor's real plugin proxy.
 */
import { afterAll, afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

const nativeCalls: string[] = [];
let pushConfigured = true;
let platform: 'android' | 'ios' = 'android';
let refused = Promise.withResolvers<void>();
let registered = Promise.withResolvers<void>();

const promise = (name: string) => ({ name, rtype: 'promise' });
const capacitor = {
  PluginHeaders: [
    { name: 'PushSettings', methods: [promise('open'), promise('available')] },
    {
      name: 'PushNotifications',
      methods: [promise('checkPermissions'), promise('requestPermissions'), promise('register'), { name: 'addListener', rtype: 'callback' }, promise('removeListener')],
    },
  ],
  nativePromise: async (plugin: string, method: string) => {
    nativeCalls.push(`${plugin}.${method}`);
    if (method === 'available') {
      if (!pushConfigured) refused.resolve();
      return { available: pushConfigured };
    }
    if (method === 'register') registered.resolve();
    if (method.endsWith('Permissions')) return { receive: 'granted' };
  },
  nativeCallback: async () => 'callback-id',
};

const dom = new Window({ url: 'http://localhost/mobile.html' });
const originals = new Map<string, PropertyDescriptor | undefined>();
for (const [name, value] of Object.entries({
  Capacitor: capacitor,
  window: dom,
  document: dom.document,
  localStorage: dom.localStorage,
  HTMLElement: dom.HTMLElement,
  Element: dom.Element,
  Event: dom.Event,
  CustomEvent: dom.CustomEvent,
  IS_REACT_ACT_ENVIRONMENT: true,
})) {
  originals.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
  Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
}
// The core module replaces the platform methods on the global object, so the page gets its own.
Reflect.set(dom, 'Capacitor', { isNativePlatform: () => true, getPlatform: () => platform });

const { useUIStore } = await import('@/stores/useUIStore');
const { turnOnPhoneNotifications } = await import('@/lib/account/phoneNotifications');
const { useNativePushRegistration } = await import('./useNativePushRegistration');

const Registration: React.FC = () => {
  useNativePushRegistration({ enabled: true });
  return null;
};

let root: Root;

const mountRegistration = async () => {
  await act(async () => root.render(<Registration />));
  await act(async () => Promise.race([refused.promise, registered.promise]));
};

beforeEach(() => {
  nativeCalls.length = 0;
  pushConfigured = true;
  platform = 'android';
  refused = Promise.withResolvers();
  registered = Promise.withResolvers();
  useUIStore.setState({ nativeNotificationsEnabled: false });
  root = createRoot(document.body);
});

afterEach(async () => {
  await act(async () => root.unmount());
});

afterAll(() => {
  for (const [name, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else Reflect.deleteProperty(globalThis, name);
  }
});

describe('an Android build without a Firebase client', () => {
  test('never registers, even when a synced setting has notifications on', async () => {
    pushConfigured = false;
    useUIStore.setState({ nativeNotificationsEnabled: true });
    await mountRegistration();
    expect(nativeCalls.filter((call) => call.startsWith('PushNotifications.'))).toEqual([]);
  });

  test('says notifications are unavailable and leaves them off', async () => {
    pushConfigured = false;
    expect(await turnOnPhoneNotifications()).toBe('unavailable');
    expect(useUIStore.getState().nativeNotificationsEnabled).toBe(false);
  });
});

describe('a build that can receive push', () => {
  for (const target of ['android', 'ios'] as const) {
    test(`registers on ${target}`, async () => {
      platform = target;
      expect(await turnOnPhoneNotifications()).toBe('on');
      await mountRegistration();
      expect(nativeCalls).toContain('PushNotifications.register');
    });
  }
});
