import { afterAll, beforeAll, beforeEach, describe, expect, mock, setDefaultTimeout, test } from 'bun:test';
import { Window } from 'happy-dom';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

/**
 * Android Back on the whole tablet app, on real modules. Only the network and
 * the native App plugin, which delivers the button, are stubbed.
 */

// Loading the whole app takes seconds on a busy machine.
setDefaultTimeout(60_000);

const DIRECTORY = '/work/repo';

let backButton: (() => void) | null = null;
let minimized = 0;
mock.module('@capacitor/app', () => ({
  App: {
    addListener: async (name: string, handler: () => void) => {
      if (name === 'backButton') backButton = handler;
      return { remove: async () => {} };
    },
    minimizeApp: async () => { minimized += 1; },
    getState: async () => ({ isActive: true }),
    getInfo: async () => ({ version: '1.0.0', build: '1' }),
    getLaunchUrl: async () => undefined,
  },
}));

const dom = new Window({ url: 'http://localhost/mobile.html', width: 1468, height: 917 });
const originals = new Map<string, PropertyDescriptor | undefined>();
let root: Root;

const answer = async (input: RequestInfo | URL): Promise<Response> => {
  const url = new URL(input instanceof Request ? input.url : input, 'http://localhost');
  if (url.pathname === '/api/fs/home') return Response.json({ home: '/home/a', chatsRoot: '/home/a/chats' });
  return new Response(null, { status: 404 });
};

const load = async () => {
  const [{ MobileApp }, { I18nProvider }, { ThemeSystemProvider }, { useConfigStore }, { useUIStore }, { useDirectoryStore }] = await Promise.all([
    import('./MobileApp'), import('@/lib/i18n'), import('@/contexts/ThemeSystemContext'), import('@/stores/useConfigStore'),
    import('@/stores/useUIStore'), import('@/stores/useDirectoryStore'),
  ]);
  return { MobileApp, I18nProvider, ThemeSystemProvider, useConfigStore, useUIStore, useDirectoryStore };
};
let app: Awaited<ReturnType<typeof load>>;

const settle = async (ms = 50) => {
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });
};
const button = (label: string) => document.querySelector<HTMLButtonElement>(`header button[aria-label="${label}"]`);
const until = async (ready: () => boolean) => {
  for (let turn = 0; turn < 200 && !ready(); turn += 1) await settle(20);
  if (!ready()) throw new Error(`The app never got there: ${document.body.innerHTML.replace(/<svg.*?<\/svg>/gs, '').slice(0, 1500)} back=${backButton !== null} connected=${app.useConfigStore.getState().isConnected}`);
};
const press = async (element: HTMLElement | null) => {
  if (!element) throw new Error('Nothing to press');
  await act(async () => element.click());
  await settle();
};
const androidBack = async () => {
  await act(async () => backButton?.());
  await settle();
};
/** The header's own button, since an open panel has close buttons of its own. */
const workspaceButton = () => document.querySelector<HTMLButtonElement>('.oc-header-row > button:last-child');
const panelIsOpen = () => workspaceButton()?.getAttribute('aria-label') === 'Close panel';
const switcherIsOpen = () => button('Open session switcher')?.getAttribute('aria-expanded') === 'true';

beforeAll(async () => {
  dom.localStorage.setItem('lastDirectory', DIRECTORY);
  const missing = Object.entries(Object.getOwnPropertyDescriptors(dom))
    .filter(([name]) => !(name in globalThis) && /^[A-Za-z]/.test(name))
    .map(([name, descriptor]): [string, unknown] => [name, descriptor.get ? descriptor.get.call(dom) : descriptor.value]);
  const replaced = {
    window: dom, document: dom.document, navigator: dom.navigator, localStorage: dom.localStorage,
    Event: dom.Event, CustomEvent: dom.CustomEvent, fetch: answer, IS_REACT_ACT_ENVIRONMENT: true,
  };
  for (const [name, value] of [...missing, ...Object.entries(replaced)]) {
    originals.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  }
  Reflect.set(dom, '__OPENCHAMBER_SURFACE__', 'mobile');
  app = await load();

  const container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  const { createWebAPIs } = await import('../../../web/src/api');
  const apis = createWebAPIs();
  app.useUIStore.setState({ hybridTabletUIEnabled: true, sessionTabsEnabled: false });
  // No server answers here, so the connection the test declares below stays as declared.
  app.useConfigStore.setState({ initializeApp: async () => {} });
  await act(async () => root.render(<app.I18nProvider><app.ThemeSystemProvider><app.MobileApp apis={apis} /></app.ThemeSystemProvider></app.I18nProvider>));
  // The app mounted as a web page; from here on it answers as the Android app.
  Object.assign(dom, { Capacitor: { isNativePlatform: () => true, getPlatform: () => 'android' } });
  await act(async () => {
    app.useDirectoryStore.setState({ currentDirectory: DIRECTORY });
    // `hasEverConnected` keeps the shell up when the unanswered event stream drops.
    app.useConfigStore.setState({ isConnected: true, isInitialized: true, hasEverConnected: true, connectionPhase: 'connected' });
  });
  await until(() => button('Open session switcher') !== null && backButton !== null);
});

afterAll(async () => {
  await act(async () => root.unmount());
  await dom.happyDOM.abort();
  for (const [name, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else Reflect.deleteProperty(globalThis, name);
  }
});

describe('Android Back on the tablet', () => {
  beforeEach(async () => {
    await act(async () => app.useUIStore.setState({ hybridTabletUIEnabled: true, runOverviewKey: null }));
    await settle();
    if (switcherIsOpen()) await press(button('Open session switcher'));
    if (panelIsOpen()) await press(workspaceButton());
    minimized = 0;
  });

  test('closes the session switcher before the panel beside it', async () => {
    await press(workspaceButton());
    await press(button('Open session switcher'));
    expect([switcherIsOpen(), panelIsOpen()]).toEqual([true, true]);

    await androidBack();
    expect([switcherIsOpen(), panelIsOpen()]).toEqual([false, true]);
    await androidBack();
    expect(panelIsOpen()).toBe(false);
    expect(minimized).toBe(0);
  });

  test('with the hybrid layout off, Back still passes the session switcher by', async () => {
    await act(async () => app.useUIStore.setState({ hybridTabletUIEnabled: false }));
    await settle();
    await press(button('Open session switcher'));
    await androidBack();
    expect([switcherIsOpen(), minimized]).toEqual([true, 1]);
  });
});
