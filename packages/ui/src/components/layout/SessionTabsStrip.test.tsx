import { afterEach, beforeEach, expect, jest, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { OpenCode } from '@opencode/client';
import { Window } from 'happy-dom';

import type { Session } from '@/lib/opencode/model';
import type { PendingBlockingRequests } from '@/sync/global-blocking-requests';
import { SESSION_TAB_EDGE_FADE_PX } from './sessionTabReveal';

let dom: Window;
let root: Root;
let host: HTMLDivElement;
let restoreGlobals: () => void;
let restoreIndicators: () => void;
let renderStrip: (renaming?: boolean, touch?: { onActiveTabPress: (tab: HTMLElement) => void; switcherOpen: boolean }) => Promise<void>;
let setPending: (entries: Array<[string, Partial<PendingBlockingRequests>]>) => Promise<void>;
let motion: ReturnType<Window['matchMedia']>;

const permission = { id: 'per_1', sessionID: 'waiting', action: 'bash', resources: [] };
const form = { id: 'frm_1', sessionID: 'waiting', title: 'Which one?' };

beforeEach(async () => {
  dom = new Window({ url: 'http://localhost' });
  motion = dom.matchMedia('(prefers-reduced-motion: reduce)');
  const globals = {
    window: dom, document: dom.document, navigator: dom.navigator, localStorage: dom.localStorage,
    matchMedia: (query: string) => query === motion.media ? motion : dom.matchMedia(query),
    Node: dom.Node, Element: dom.Element, HTMLElement: dom.HTMLElement,
    Event: dom.Event, CustomEvent: dom.CustomEvent, MouseEvent: dom.MouseEvent, TouchEvent: dom.TouchEvent, DOMRect: dom.DOMRect, CSS: { escape: (value: string) => value }, KeyboardEvent: dom.KeyboardEvent,
    MutationObserver: dom.MutationObserver, ResizeObserver: dom.ResizeObserver,
    getComputedStyle: dom.getComputedStyle.bind(dom),
    requestAnimationFrame: dom.requestAnimationFrame.bind(dom),
    cancelAnimationFrame: dom.cancelAnimationFrame.bind(dom),
    fetch: async (input: RequestInfo | URL) => {
      const path = new URL(input instanceof Request ? input.url : String(input), 'http://localhost').pathname;
      if (path.endsWith('/location')) return Response.json({ directory: '/repo', project: { id: 'project', directory: '/repo' } });
      if (path.endsWith('/session')) return Response.json({ data: [], cursor: {} });
      return Response.json([]);
    },
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  const previous = Object.keys(globals).map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
  for (const [name, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  }
  restoreGlobals = () => {
    for (const [name, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
  };
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);

  // Base UI reads the DOM globals when its modules load.
  const { I18nProvider } = await import('@/lib/i18n');
  const { SessionTabsStrip } = await import('./SessionTabsStrip');
  const { useSessionTabsStore } = await import('@/stores/useSessionTabsStore');
  const { useSessionDisplayStore } = await import('@/stores/useSessionDisplayStore');
  const { animatedActivityIndicators } = useSessionDisplayStore.getState();
  restoreIndicators = () => useSessionDisplayStore.setState({ animatedActivityIndicators });
  useSessionDisplayStore.setState({ animatedActivityIndicators: true });
  const { useGlobalSessionsStore } = await import('@/stores/useGlobalSessionsStore');
  const { useGlobalBlockingRequestsStore } = await import('@/sync/global-blocking-requests');
  const { useSessionUIStore } = await import('@/sync/session-ui-store');
  const { SyncRuntimeContext } = await import('@/sync/sync-runtime-context');
  const { ChildStoreManager } = await import('@/sync/child-store');
  const { SessionMessageLoader } = await import('@/sync/session-message-loader');
  const { opencodeClient } = await import('@/lib/opencode/client');
  const { ThemeSystemContext } = await import('@/contexts/theme-system-context');
  const { getDefaultTheme } = await import('@/lib/theme/themes');

  const childStores = new ChildStoreManager();
  const sync = {
    childStores, runtimeKey: 'test', sdk: OpenCode.make({ baseUrl: 'http://localhost' }),
    messageLoader: new SessionMessageLoader(childStores, { sdk: opencodeClient, runtimeKey: 'test' }),
    currentDirectory: { get: () => '/repo', subscribe: () => () => {} },
  };

  // SAFETY: the tab's project icon reads only `currentTheme`.
  const themeSystem = { currentTheme: getDefaultTheme(false) } as React.ContextType<typeof ThemeSystemContext>;

  const session = (id: string): Session => ({
    id, title: `Title ${id}`, projectID: 'project', directory: '/repo', cost: 0,
    tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
    time: { created: 1, updated: 1 },
  });
  useGlobalSessionsStore.setState({ activeSessions: [session('waiting'), session('other')] });
  useSessionUIStore.setState({ currentSessionId: 'other' });

  setPending = (entries) => act(async () => useGlobalBlockingRequestsStore.setState({
    bySession: new Map(entries.map(([id, entry]) => [id, { directory: '/repo', permissions: [], forms: [], pages: [], ...entry }])),
  }));
  renderStrip = async (renaming = false, touch) => {
    await act(async () => root.render(
      <I18nProvider>
        <ThemeSystemContext.Provider value={themeSystem}>
          <SyncRuntimeContext.Provider value={sync}>
            <SessionTabsStrip renderMenu={({ session, touch: onTouch, components: { Item, Sub, SubTrigger } }) => (
              <div data-menu-of={session.id} data-menu-touch={onTouch}>
                <Item>Row</Item>
                <Sub><SubTrigger>Submenu</SubTrigger></Sub>
              </div>
            )} suppressActiveTabControls={renaming} touch={touch}>
              {renaming ? <input aria-label="Rename" /> : <span>Active title</span>}
            </SessionTabsStrip>
          </SyncRuntimeContext.Provider>
        </ThemeSystemContext.Provider>
      </I18nProvider>,
    ));
    await act(async () => useSessionTabsStore.setState({ tabIds: ['waiting', 'other'] }));
  };
  jest.useFakeTimers();
});

afterEach(async () => {
  await setPending([]);
  await act(async () => root.unmount());
  restoreIndicators();
  jest.useRealTimers();
  await dom.happyDOM.close();
  restoreGlobals();
});

const second = () => act(async () => { jest.advanceTimersByTime(1000); });
const tab = (id: string) => {
  const element = host.querySelector<HTMLElement>(`[data-session-tab="${id}"]`);
  if (!element) throw new Error(`Expected the ${id} tab`);
  return element;
};
const dimmed = (id: string) => [...tab(id).querySelectorAll('.waiting-dim')];

for (const [name, pending, label] of [
  ['permission', { permissions: [permission] }, 'Permission required'],
  ['question', { forms: [form] }, 'Pending question'],
] as const) {
  test(`a pending ${name} animates only its icon until it clears`, async () => {
    await renderStrip();
    await setPending([['waiting', pending]]);
    expect(dimmed('waiting')).toEqual([]);

    await second();
    expect(tab('waiting').textContent).toContain('Title waiting');
    expect(dimmed('waiting')).toEqual([]);
    const mark = tab('waiting').querySelector(`[aria-label="${label}"]`);
    expect(mark?.querySelector('[data-progress-glyph]')?.getAttribute('data-progress-glyph')).toBe(name);
    expect(tab('other').querySelector('[data-progress-glyph]')).toBeNull();
    Object.defineProperty(motion, 'matches', { value: true, configurable: true });
    await act(async () => { motion.dispatchEvent(new dom.Event('change')); });
    expect(mark?.querySelector('[data-progress-glyph]')).toBeNull();
    expect(mark?.querySelector('use')?.getAttribute('href')).toBe(name === 'permission' ? '#oc-shield' : '#oc-question');
    await setPending([]);
    expect(tab('waiting').querySelector(`[aria-label="${label}"]`)).toBeNull();
  });
}

test('the active title stays still during and after renaming a waiting tab', async () => {
  await renderStrip(true);
  await setPending([['other', { permissions: [{ ...permission, sessionID: 'other' }] }]]);
  await second();
  expect(dimmed('other')).toEqual([]);
  expect(tab('other').querySelector('[data-progress-glyph="permission"]')).not.toBeNull();

  await renderStrip(false);
  expect(dimmed('other')).toEqual([]);
  expect(tab('other').querySelector('[data-progress-glyph="permission"]')).not.toBeNull();
});

for (const perWorkspace of [false, true]) {
  test(`an archived session leaves the ${perWorkspace ? 'workspace' : 'shared'} tabs and shows its title only while open`, async () => {
    const { useGlobalSessionsStore } = await import('@/stores/useGlobalSessionsStore');
    const { useSessionUIStore } = await import('@/sync/session-ui-store');
    const { useProjectsStore } = await import('@/stores/useProjectsStore');
    const { useUIStore } = await import('@/stores/useUIStore');
    const { useSessionTabsStore } = await import('@/stores/useSessionTabsStore');
    const { sessionTabsPerWorkspace } = useUIStore.getState();
    const { projects } = useProjectsStore.getState();
    const tabs = useSessionTabsStore.getState();
    const { activeSessions } = useGlobalSessionsStore.getState();
    useUIStore.setState({ sessionTabsPerWorkspace: perWorkspace });
    useProjectsStore.setState({ projects: [{ id: 'project', path: '/repo' }] });
    useSessionUIStore.setState({ currentSessionDirectory: '/repo' });
    const shown = () => [...host.querySelectorAll('[data-session-tab]')].map((element) => element.getAttribute('data-session-tab'));
    try {
      await act(async () => useGlobalSessionsStore.getState().applySnapshot(activeSessions, []));
      await renderStrip();
      expect(shown()).toEqual(['waiting', 'other']);

      const archived = activeSessions.filter(({ id }) => id === 'waiting').map((session) => ({ ...session, time: { ...session.time, archived: 2 } }));
      await act(async () => useGlobalSessionsStore.getState().applySnapshot(activeSessions.filter(({ id }) => id !== 'waiting'), archived));
      expect(shown()).toEqual(['other']);
      expect(host.textContent).not.toContain('Title waiting');

      await act(async () => useSessionUIStore.setState({ currentSessionId: 'waiting', currentSessionDirectory: '/repo' }));
      expect(shown()).toEqual(['other']);
      expect(host.querySelector('[role="tab"][data-active="true"]')?.textContent).toContain('Active title');
    } finally {
      await act(async () => {
        useUIStore.setState({ sessionTabsPerWorkspace });
        useProjectsStore.setState({ projects });
        useSessionTabsStore.setState(tabs);
        useGlobalSessionsStore.getState().applySnapshot([], []);
      });
    }
  });
}

const TOUCH = { onActiveTabPress: () => {}, switcherOpen: false };
const shownIds = () => [...host.querySelectorAll('[data-session-tab]')].map((element) => element.getAttribute('data-session-tab'));
const openMenu = () => document.querySelector('[data-menu-of]')?.getAttribute('data-menu-of') ?? null;
const placeTabs = () => {
  for (const element of host.querySelectorAll<HTMLElement>('[data-session-tab]')) {
    element.getBoundingClientRect = () => {
      const left = [...host.querySelectorAll('[data-session-tab]')].indexOf(element) * 180;
      return new DOMRect(left, 0, 176, 40);
    };
  }
};
const touchAt = (target: EventTarget, type: string, x: number, y = 20) => act(async () => {
  const point = { identifier: 1, target, clientX: x, clientY: y, pageX: x, pageY: y, screenX: x, screenY: y };
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.setPrototypeOf(event, TouchEvent.prototype);
  const held = type === 'touchend' ? [] : [point];
  for (const [name, value] of Object.entries({ touches: held, targetTouches: held, changedTouches: [point] })) {
    Object.defineProperty(event, name, { value });
  }
  target.dispatchEvent(event);
});
const tabFace = (id: string) => {
  const face = tab(id).querySelector<HTMLElement>('[role="tab"]');
  if (!face) throw new Error(`Expected the face of the ${id} tab`);
  return face;
};
const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });

test('a hold that ends where it began opens the menu of that tab, only once the finger is up', async () => {
  await renderStrip(false, TOUCH);
  placeTabs();
  await touchAt(tabFace('waiting'), 'touchstart', 40);
  await wait(900);
  expect(openMenu()).toBeNull();
  await touchAt(tabFace('waiting'), 'touchend', 40);
  await wait(50);
  expect(openMenu()).toBe('waiting');
  expect(shownIds()).toEqual(['waiting', 'other']);
});

test('a hold that moves reorders the tabs and opens no menu', async () => {
  await renderStrip(false, TOUCH);
  placeTabs();
  await touchAt(tabFace('waiting'), 'touchstart', 40);
  await wait(400);
  for (const x of [80, 140, 230]) {
    await touchAt(tabFace('waiting'), 'touchmove', x);
    await wait(50);
  }
  await touchAt(tabFace('waiting'), 'touchend', 230);
  await wait(50);
  expect(shownIds()).toEqual(['other', 'waiting']);
  expect(openMenu()).toBeNull();
});

test('a swipe over the tabs neither reorders nor opens a menu', async () => {
  await renderStrip(false, TOUCH);
  placeTabs();
  await touchAt(tabFace('waiting'), 'touchstart', 200);
  await wait(60);
  await touchAt(tabFace('waiting'), 'touchmove', 120);
  await wait(900);
  await touchAt(tabFace('waiting'), 'touchend', 20);
  await wait(50);
  expect(shownIds()).toEqual(['waiting', 'other']);
  expect(openMenu()).toBeNull();
});

test('the platform long-press menu event of a finger is ignored, a mouse still gets the menu', async () => {
  await renderStrip(false, TOUCH);
  const press = (pointerType: string) => act(async () => {
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: 40, clientY: 20 });
    Object.defineProperty(event, 'pointerType', { value: pointerType });
    tabFace('waiting').dispatchEvent(event);
  });
  await press('touch');
  expect(openMenu()).toBeNull();
  await press('mouse');
  expect(openMenu()).toBe('waiting');
});

test('a hold in the rename field of a tab is left to the field: no drag, no tab menu, the platform menu stays', async () => {
  await renderStrip(true, TOUCH);
  placeTabs();
  const field = tab('other').querySelector<HTMLInputElement>('input');
  if (!field) throw new Error('Expected the rename field');

  await touchAt(field, 'touchstart', 220);
  await wait(900);
  expect(tab('other').className).not.toContain('opacity-60');
  const platformMenu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: 220, clientY: 20 });
  Object.defineProperty(platformMenu, 'pointerType', { value: 'touch' });
  await act(async () => { field.dispatchEvent(platformMenu); });
  expect(platformMenu.defaultPrevented).toBe(false);
  await touchAt(field, 'touchend', 220);
  await wait(900);

  expect(openMenu()).toBeNull();
  expect(shownIds()).toEqual(['waiting', 'other']);

  await renderStrip(false, TOUCH);
  placeTabs();
  await touchAt(tabFace('other'), 'touchstart', 220);
  await wait(400);
  await touchAt(tabFace('other'), 'touchend', 220);
  await wait(50);
  expect(openMenu()).toBe('other');
});

test('on touch every tab shows its close button at rest, and the active tab opens the switcher', async () => {
  const pressed: HTMLElement[] = [];
  await renderStrip(false, { onActiveTabPress: (element) => pressed.push(element), switcherOpen: false });
  for (const id of ['waiting', 'other']) {
    const close = tab(id).querySelector('[aria-label="Close tab"]');
    expect(close?.className).not.toContain('opacity-0');
  }
  await act(async () => tabFace('waiting').click());
  expect(pressed).toEqual([]);
  const { useSessionUIStore } = await import('@/sync/session-ui-store');
  await act(async () => useSessionUIStore.setState({ currentSessionId: 'other' }));
  await act(async () => tabFace('other').click());
  expect(pressed).toEqual([tabFace('other')]);
  expect(tabFace('other').getAttribute('aria-haspopup')).toBe('dialog');
});

test('without the touch controls the close button waits for a hover, as on the desktop', async () => {
  await renderStrip();
  expect(tab('waiting').querySelector('[aria-label="Close tab"]')?.className).toContain('opacity-0');
  expect(tabFace('other').hasAttribute('aria-haspopup')).toBe(false);
});

for (const [where, touch, expected] of [['tablet', TOUCH, 244 + SESSION_TAB_EDGE_FADE_PX], ['desktop', undefined, 0]] as const) {
  test(`on the ${where} a strip that gets narrower ${touch ? 'keeps' : 'does not scroll to'} the active tab`, async () => {
    const observers = new Map<Element, Set<() => void>>();
    Object.defineProperty(globalThis, 'ResizeObserver', { configurable: true, writable: true, value: class {
      constructor(private readonly notify: () => void) {}
      observe(element: Element) { observers.set(element, (observers.get(element) ?? new Set()).add(this.notify)); }
      disconnect() { for (const notifiers of observers.values()) notifiers.delete(this.notify); }
    } });
    await renderStrip(false, touch);
    const scroller = host.querySelector<HTMLElement>('.session-tabs-scroll');
    if (!scroller) throw new Error('Expected the scroller of the tabs');
    let width = 900;
    Object.defineProperty(scroller, 'clientWidth', { get: () => width });
    scroller.getBoundingClientRect = () => new DOMRect(0, 0, width, 40);
    tab('other').getBoundingClientRect = () => new DOMRect(568 - scroller.scrollLeft, 0, 176, 40);
    const resizeTo = (next: number) => act(async () => {
      width = next;
      for (const notify of [...observers.get(scroller) ?? []]) notify();
    });

    scroller.scrollLeft = 0;
    await resizeTo(880);
    expect(scroller.scrollLeft).toBe(0);
    await resizeTo(500);
    expect(scroller.scrollLeft).toBe(expected);

    scroller.scrollLeft = 0;
    await resizeTo(500);
    expect(scroller.scrollLeft).toBe(0);
  });
}

test('on the tablet the wider rename field of the active tab comes into view with its buttons', async () => {
  await renderStrip(false, TOUCH);
  const scroller = host.querySelector<HTMLElement>('.session-tabs-scroll');
  if (!scroller) throw new Error('Expected the scroller of the tabs');
  let tabWidth = 176;
  scroller.getBoundingClientRect = () => new DOMRect(0, 0, 400, 40);
  tab('other').getBoundingClientRect = () => new DOMRect(200 - scroller.scrollLeft, 0, tabWidth, 40);
  scroller.scrollLeft = 0;

  tabWidth = 288;
  await renderStrip(true, TOUCH);
  expect(scroller.scrollLeft).toBe(88 + SESSION_TAB_EDGE_FADE_PX);
});

test('on the tablet an open session without a stored tab comes into view and opens the switcher', async () => {
  const pressed: HTMLElement[] = [];
  await renderStrip(false, { onActiveTabPress: (element) => pressed.push(element), switcherOpen: false });
  const scroller = host.querySelector<HTMLElement>('.session-tabs-scroll');
  if (!scroller) throw new Error('Expected the scroller of the tabs');
  scroller.getBoundingClientRect = () => new DOMRect(0, 0, 400, 40);
  scroller.scrollLeft = 0;
  const { getBoundingClientRect } = dom.HTMLElement.prototype;
  dom.HTMLElement.prototype.getBoundingClientRect = () => new dom.DOMRect(364 - scroller.scrollLeft, 0, 176, 40);
  try {
    const { useSessionUIStore } = await import('@/sync/session-ui-store');
    await act(async () => useSessionUIStore.setState({ currentSessionId: 'archived' }));
  } finally {
    dom.HTMLElement.prototype.getBoundingClientRect = getBoundingClientRect;
  }
  expect(shownIds()).not.toContain('archived');
  expect(scroller.scrollLeft).toBe(140 + SESSION_TAB_EDGE_FADE_PX);
  const open = host.querySelector<HTMLElement>('[role="tab"][data-active="true"]');
  await act(async () => open?.click());
  expect(pressed).toEqual([open]);
});

for (const [where, touch] of [['tablet', TOUCH], ['desktop', undefined]] as const) {
  test(`the rows of the tab menu ${touch ? 'are 40 px high' : 'keep their height'} on the ${where}`, async () => {
    await renderStrip(false, touch);
    await act(async () => {
      tabFace('waiting').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: 40, clientY: 20 }));
    });
    expect(document.querySelector('[data-menu-touch]')?.getAttribute('data-menu-touch')).toBe(String(touch !== undefined));
    const rows = [...document.querySelectorAll('[role="menuitem"]')];
    expect(rows.map((row) => row.textContent)).toEqual(['Row', 'Submenu']);
    expect(rows.map((row) => row.classList.contains('min-h-10'))).toEqual(rows.map(() => touch !== undefined));
  });
}
