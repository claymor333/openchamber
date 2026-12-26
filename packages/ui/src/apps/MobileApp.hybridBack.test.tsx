import { afterAll, beforeAll, beforeEach, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { Window } from 'happy-dom';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

/**
 * Back on the whole tablet app, on real modules. The network is stubbed,
 * Android's button comes over Capacitor's native bridge, and the browser's
 * history is replaced: Happy DOM reloads the document on Back instead of
 * traversing.
 */

// Loading the whole app takes seconds on a busy machine.
setDefaultTimeout(60_000);

const DIRECTORY = '/work/repo';

let backButton: (() => void) | null = null;
let listening: () => void = () => {};
let minimized = 0;
/** Capacitor's native bridge, offering the one plugin that delivers Android's Back button. */
const bridge = {
  PluginHeaders: [{ name: 'App', methods: [
    { name: 'addListener', rtype: 'callback' }, { name: 'removeListener', rtype: 'promise' },
    { name: 'minimizeApp', rtype: 'promise' }, { name: 'getState', rtype: 'promise' },
    { name: 'getInfo', rtype: 'promise' }, { name: 'getLaunchUrl', rtype: 'promise' },
  ] }],
  nativeCallback: (_plugin: string, _method: string, options: { eventName: string }, callback: () => void) => {
    if (options.eventName === 'backButton') {
      backButton = callback;
      listening();
    }
    return options.eventName;
  },
  nativePromise: async (_plugin: string, method: string) => {
    if (method === 'minimizeApp') minimized += 1;
    if (method === 'getState') return { isActive: true };
    if (method === 'getInfo') return { version: '1.0.0', build: '1' };
    return undefined;
  },
};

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

const settle = () => act(async () => {});
const button = (label: string) => document.querySelector<HTMLButtonElement>(`header button[aria-label="${label}"]`);
const appears = (selector: string) => new Promise<void>((resolve) => {
  if (document.querySelector(selector)) return resolve();
  const observer = new MutationObserver(() => {
    if (!document.querySelector(selector)) return;
    observer.disconnect();
    resolve();
  });
  observer.observe(document.body, { childList: true, subtree: true });
});
/** Resolves with the first render in which the header offers the button. */
const shown = (label: string) => appears(`header button[aria-label="${label}"]`);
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

type EntryState = { __openchamberBackGuard?: boolean; __openchamberRoutePosition?: number } | null;
let entries: EntryState[] = [null];
let index = 0;
const traverse = (delta: number) => queueMicrotask(() => {
  if (index + delta < 0) return;
  index += delta;
  dom.dispatchEvent(new dom.PopStateEvent('popstate'));
});
Object.defineProperty(dom, 'history', { configurable: true, value: {
  get state() { return entries[index]; },
  pushState: (state: EntryState) => { entries.splice(index + 1); entries.push(state); index += 1; },
  replaceState: (state: EntryState) => { entries[index] = state; },
  back: () => traverse(-1),
} });

/** The same build answers as the Android app or as a page in a browser. */
const host: Window & { Capacitor?: typeof bridge & { isNativePlatform?: () => boolean; getPlatform?: () => string } } = dom;
const mountApp = async ({ native }: { native: boolean }) => {
  const container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  const { createWebAPIs } = await import('../../../web/src/api');
  const apis = createWebAPIs();
  host.Capacitor = undefined;
  app.useUIStore.setState({ hybridTabletUIEnabled: true, sessionTabsEnabled: false });
  // No server answers here, so the connection declared below stays as declared.
  app.useConfigStore.setState({ initializeApp: async () => {}, isConnected: false });
  await act(async () => root.render(<app.I18nProvider><app.ThemeSystemProvider><app.MobileApp apis={apis} /></app.ThemeSystemProvider></app.I18nProvider>));
  // The app mounts as a web page; as the Android app it answers as one from here on.
  if (native) host.Capacitor = { ...bridge, isNativePlatform: () => true, getPlatform: () => 'android' };
  const registered = new Promise<void>((resolve) => { listening = resolve; });
  await act(async () => {
    app.useDirectoryStore.setState({ currentDirectory: DIRECTORY });
    // `hasEverConnected` keeps the shell up when the unanswered event stream drops.
    app.useConfigStore.setState({ isConnected: true, isInitialized: true, hasEverConnected: true, connectionPhase: 'connected' });
  });
  // Outside `act`, so the app renders while the test waits for it.
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', false);
  await shown('Open session switcher');
  if (native) await registered;
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
  await settle();
};

const unmountApp = async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  backButton = null;
  entries = [null];
  index = 0;
};

const closeLayers = async () => {
  await act(async () => app.useUIStore.setState({ hybridTabletUIEnabled: true, runOverviewKey: null }));
  await settle();
  if (switcherIsOpen()) await press(button('Open session switcher'));
  if (panelIsOpen()) await press(workspaceButton());
};

const setHybrid = async (enabled: boolean) => {
  await act(async () => app.useUIStore.setState({ hybridTabletUIEnabled: enabled }));
  await settle();
};
const history = () => `${index}/${entries.length}`;
const overviewKey = () => app.useUIStore.getState().runOverviewKey;
const openOverview = async () => {
  await act(async () => app.useUIStore.getState().setRunOverviewKey('run'));
  await settle();
};

beforeAll(async () => {
  dom.localStorage.setItem('lastDirectory', DIRECTORY);
  // Capacitor reads the bridge once, as it loads.
  Object.assign(dom, { Capacitor: { ...bridge } });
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
});

afterAll(async () => {
  await dom.happyDOM.abort();
  for (const [name, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else Reflect.deleteProperty(globalThis, name);
  }
});

describe('Android Back on the tablet', () => {
  beforeAll(() => mountApp({ native: true }));
  afterAll(unmountApp);
  beforeEach(async () => {
    await closeLayers();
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

  test('closes the session switcher when Settings covers the shell, so one Back reaches Settings', async () => {
    const settingsClose = '[aria-label="Close settings"]';
    const settingsIsOpen = () => document.querySelector(settingsClose) !== null;
    await press(button('Open session switcher'));
    await act(async () => app.useUIStore.setState({ settingsPage: 'home' }));
    await act(async () => app.useUIStore.getState().setSettingsDialogOpen(true));
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', false);
    await appears(settingsClose);
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
    await settle();

    await androidBack();
    expect([settingsIsOpen(), switcherIsOpen(), minimized]).toEqual([false, false, 0]);
  });

  test('with the hybrid layout off, Back still passes the session switcher by', async () => {
    await setHybrid(false);
    await press(button('Open session switcher'));
    await androidBack();
    expect([switcherIsOpen(), minimized]).toEqual([true, 1]);
  });

  test('closes the run overview before the panel beside it', async () => {
    await press(workspaceButton());
    await openOverview();
    expect([overviewKey(), panelIsOpen()]).toEqual(['run', true]);

    await androidBack();
    expect([overviewKey(), panelIsOpen(), minimized]).toEqual([null, true, 0]);
  });

  test('closes an expanded panel before the run overview it covers', async () => {
    await press(workspaceButton());
    await openOverview();
    await act(async () => app.useUIStore.getState().toggleContextPanelExpanded(DIRECTORY));
    await settle();
    expect([overviewKey(), panelIsOpen(), app.useUIStore.getState().expandedContextZone]).toEqual(['run', true, 'right']);

    await androidBack();
    expect([overviewKey(), panelIsOpen(), minimized]).toEqual(['run', false, 0]);
    await androidBack();
    expect([overviewKey(), minimized]).toEqual([null, 0]);
  });

  test('with the hybrid layout off, Back still leaves the app from a run overview', async () => {
    await setHybrid(false);
    await openOverview();
    await androidBack();
    expect([overviewKey(), minimized]).toEqual(['run', 1]);
  });
});

describe('browser Back on the tablet', () => {
  beforeAll(() => mountApp({ native: false }));
  afterAll(unmountApp);
  beforeEach(closeLayers);

  const browserBack = async () => {
    await act(async () => window.history.back());
    await settle();
  };

  test('closes the run overview and stays on the page', async () => {
    const before = index;
    await openOverview();
    await browserBack();
    expect([overviewKey(), index]).toEqual([null, before]);
  });

  test('with the hybrid layout off, the run overview holds no Back step', async () => {
    await setHybrid(false);
    const before = history();
    await openOverview();
    expect(history()).toBe(before);
    expect(overviewKey()).toBe('run');
  });
});
