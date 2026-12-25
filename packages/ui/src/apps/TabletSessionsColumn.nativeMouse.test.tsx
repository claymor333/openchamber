import { Capacitor } from '@capacitor/core';
import { afterEach, beforeEach, expect, jest, test } from 'bun:test';
import React, { act } from 'react';
import type { Root } from 'react-dom/client';

import { installDom, type TestDom } from '@/components/chat/engine/native/testing/dom';
import { closeTopmostBackLayer } from '@/lib/mobileBackLayers';
import { useUIStore } from '@/stores/useUIStore';

type Region = { id: number; left?: number; right?: number; top: number };
type MouseEventDetail = { id: number; at: string };
type MouseHandler = (event: MouseEventDetail) => void;

interface AndroidHost {
  region: Region | null;
  handlers: Map<string, MouseHandler>;
  mouse: { x: number; y: number } | null;
  reported: string | null;
  sent: number;
  watched: number;
  tell(at: string): void;
  isInside(): boolean;
  reset(): void;
}

const androidHost: AndroidHost = {
  region: null,
  handlers: new Map(),
  mouse: null,
  reported: null,
  sent: 0,
  watched: 0,
  tell(at: string) {
    if (!this.region || this.reported === at) return;
    this.reported = at;
    this.sent += 1;
    for (const handler of [...this.handlers.values()]) handler({ id: this.region.id, at });
  },
  isInside() {
    const { region, mouse } = this;
    return region !== null && mouse !== null && mouse.x >= (region.left ?? -Infinity) && mouse.x <= (region.right ?? Infinity) && mouse.y >= region.top;
  },
  reset() {
    Object.assign(this, { region: null, mouse: null, reported: null, sent: 0, watched: 0 });
    this.handlers.clear();
  },
};
let lastCallback = 0;
Object.assign(Capacitor, {
  PluginHeaders: [{
    name: 'MouseWatch',
    methods: [{ name: 'watch', rtype: 'promise' }, { name: 'stop', rtype: 'promise' }, { name: 'addListener' }, { name: 'removeListener' }],
  }],
  nativePromise: async (_plugin: string, method: string, region: Region) => {
    if (method === 'stop') {
      if (androidHost.region?.id === region.id) androidHost.region = null;
      return;
    }
    androidHost.region = region;
    androidHost.reported = null;
    androidHost.watched += 1;
    if (!androidHost.isInside()) androidHost.tell('out');
  },
  nativeCallback: async (_plugin: string, method: string, options: { callbackId: string }, handler: MouseHandler) => {
    if (method === 'removeListener') {
      androidHost.handlers.delete(options.callbackId);
      return undefined;
    }
    lastCallback += 1;
    const callbackId = `mouse-${lastCallback}`;
    androidHost.handlers.set(callbackId, handler);
    return callbackId;
  },
});

let listIsActive = false;
let rendersOfList = 0;
const List: React.FC<{ isShown: boolean }> = ({ isShown }) => {
  listIsActive = isShown;
  rendersOfList += 1;
  return <><button type="button" data-session="" /><input data-search="" /></>;
};

const { I18nProvider } = await import('@/lib/i18n');
const { createRoot } = await import('react-dom/client');
const { useIpadPanelSlide, useIpadSidebarResize } = await import('./ipadSidebarResize');
const { TabletSessionsColumn } = await import('./TabletSessionsColumn');

const DPR = 1.75;
let dom: TestDom;
let root: Root;

const Shell: React.FC<{ isHybridTablet: boolean; isCovered: boolean }> = (layout) => {
  const resize = useIpadSidebarResize('left', 'test.sidebar', 320);
  const slide = useIpadPanelSlide(false);
  return (
    <TabletSessionsColumn resize={resize} slide={slide} width={0} isOpen={false} className="docked" {...layout}>
      {(isShown) => <List isShown={isShown} />}
    </TabletSessionsColumn>
  );
};
const list = () => {
  const element = document.querySelector('aside')?.firstElementChild;
  if (!(element instanceof HTMLElement)) throw new Error('No list');
  return element;
};
const isPeeking = () => list().dataset.sidebarPeek === 'in';
const pass = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
const render = (isHybridTablet = true, isCovered = false) => act(async () => root.render(
  <I18nProvider><Shell isHybridTablet={isHybridTablet} isCovered={isCovered} /></I18nProvider>,
));
const setPlatform = (platform: 'android' | 'ios' | 'web') => {
  Object.assign(window, { Capacitor: { isNativePlatform: () => platform !== 'web', getPlatform: () => platform } });
};
const mouseTo = (x: number, y = 300) => act(async () => {
  androidHost.mouse = { x: x * DPR, y: y * DPR };
  androidHost.tell(androidHost.isInside() ? 'over' : 'out');
});
const mouseLeavesWindow = () => act(async () => { androidHost.mouse = null; androidHost.tell('out'); });
const pageMouse = (type: string, target: EventTarget, init: PointerEventInit) => act(async () => {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'mouse', buttons: 0, ...init }));
});

beforeEach(async () => {
  dom = installDom();
  setPlatform('android');
  Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value: DPR });
  const mount = document.createElement('div');
  mount.id = 'root';
  document.body.append(mount);
  root = createRoot(mount);
  jest.useFakeTimers();
  useUIStore.setState({ layoutAnimations: false, sidebarEdgePeekEnabled: true });
  await render();
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
  useUIStore.setState(useUIStore.getInitialState(), true);
  androidHost.reset();
  await dom.restore();
});

test('without any hover from the WebView the edge opens the list, the list keeps it, and leaving closes it', async () => {
  await mouseTo(4);
  await pass(80);
  expect(isPeeking()).toBe(true);
  await mouseTo(200);
  await pass(1000);
  expect(isPeeking()).toBe(true);
  await mouseTo(700);
  await pass(200);
  expect(isPeeking()).toBe(true);
  await pass(200);
  expect(isPeeking()).toBe(false);
  expect(listIsActive).toBe(false);
});

test('a mouse that only crosses the edge opens nothing', async () => {
  await mouseTo(4);
  await pass(30);
  await mouseTo(60);
  await pass(200);
  expect(listIsActive).toBe(false);
});

test('the header row beside the edge opens nothing', async () => {
  await mouseTo(4, 20);
  await pass(200);
  expect(listIsActive).toBe(false);
});

test('a mouse that comes back in time keeps the list', async () => {
  await mouseTo(4);
  await pass(80);
  await mouseTo(700);
  await pass(200);
  await mouseTo(200);
  await pass(1000);
  expect(isPeeking()).toBe(true);
});

test('a mouse that leaves the window closes the list', async () => {
  await mouseTo(4);
  await pass(80);
  expect(isPeeking()).toBe(true);
  await mouseLeavesWindow();
  await pass(400);
  expect(isPeeking()).toBe(false);
});

test('a mouse that flicks away before the list is watched still closes it', async () => {
  await mouseTo(4);
  androidHost.mouse = { x: 1200, y: 500 };
  await pass(80);
  expect(isPeeking()).toBe(true);
  await pass(400);
  expect(isPeeking()).toBe(false);
});

test('a click in the list, which Android starts by ending the hover, keeps it', async () => {
  await mouseTo(4);
  await pass(80);
  await mouseTo(100);
  await act(async () => { androidHost.tell('out'); androidHost.tell('press'); });
  await pass(1000);
  expect(isPeeking()).toBe(true);
  await mouseTo(700);
  await pass(400);
  expect(isPeeking()).toBe(false);
});

test('a page that still believes the mouse is in the list cannot hold it open', async () => {
  await mouseTo(4);
  await pass(80);
  expect(isPeeking()).toBe(true);
  await mouseTo(700);
  await pass(100);
  await pageMouse('pointerover', list(), { clientX: 100, clientY: 300, relatedTarget: null });
  await pass(400);
  expect(isPeeking()).toBe(false);
});

test('a late report about the edge does not close the list that opened meanwhile', async () => {
  const edge = androidHost.region?.id;
  if (edge === undefined) throw new Error('No region');
  await mouseTo(4);
  await pass(80);
  await act(async () => { for (const handler of [...androidHost.handlers.values()]) handler({ id: edge, at: 'out' }); });
  await pass(1000);
  expect(isPeeking()).toBe(true);
});

test('Back closes the list and a mouse resting where it was does not reopen it', async () => {
  await mouseTo(4);
  await pass(80);
  expect(isPeeking()).toBe(true);
  await act(async () => { expect(closeTopmostBackLayer()).toBe(true); });
  await pass(1000);
  expect(isPeeking()).toBe(false);
});

test('where the WebView does deliver hover, one visit opens and closes the list once', async () => {
  const changes: boolean[] = [];
  const observer = new MutationObserver(() => { if (changes.at(-1) !== isPeeking()) changes.push(isPeeking()); });
  observer.observe(list(), { attributes: true });
  const both = async (x: number) => {
    await pageMouse('pointermove', document.body, { clientX: x, clientY: 300 });
    await mouseTo(x);
  };
  await both(4);
  await pass(20);
  await both(5);
  await pass(80);
  await pageMouse('pointerover', list(), { clientX: 5, clientY: 300, relatedTarget: document.body });
  await both(200);
  await pass(500);
  await pageMouse('pointerout', list(), { clientX: 700, clientY: 300, relatedTarget: document.body });
  await both(700);
  await pass(100);
  await both(710);
  await pass(1000);
  observer.disconnect();
  expect(changes).toEqual([true, false]);
});

test('the page hears only that the mouse came or went, not its way', async () => {
  for (let x = 0; x <= 18; x += 1) await mouseTo(x);
  await pass(80);
  const shown = rendersOfList;
  for (let x = 20; x <= 300; x += 5) await mouseTo(x);
  expect(rendersOfList).toBe(shown);
  expect(androidHost.sent).toBeLessThanOrEqual(3);
});

test('nothing is watched while the list cannot be shown', async () => {
  expect(androidHost.region).not.toBeNull();
  await act(async () => useUIStore.setState({ sidebarEdgePeekEnabled: false }));
  expect(androidHost.region).toBeNull();
  await act(async () => useUIStore.setState({ sidebarEdgePeekEnabled: true }));
  expect(androidHost.region).not.toBeNull();
  await render(true, true);
  expect(androidHost.region).toBeNull();
  await render(false);
  expect(androidHost.region).toBeNull();
});

test('only the Android app asks for it', async () => {
  await act(async () => root.render(null));
  for (const platform of ['ios', 'web'] as const) {
    setPlatform(platform);
    androidHost.watched = 0;
    await render();
    expect(androidHost.watched).toBe(0);
    await act(async () => root.render(null));
  }
});

test('in a right to left layout the list opens from the right edge and closes past its other side', async () => {
  const { useI18nStore } = await import('@/lib/i18n/store');
  const locale = useI18nStore.getState().locale;
  await act(async () => { useI18nStore.setState({ locale: 'ar' }); });
  const column = document.querySelector('aside');
  if (!column) throw new Error('No column');
  column.getBoundingClientRect = () => new DOMRect(window.innerWidth, 0, 0, 700);
  await mouseTo(4);
  await pass(80);
  expect(isPeeking()).toBe(false);
  await mouseTo(window.innerWidth - 4);
  await pass(80);
  expect(isPeeking()).toBe(true);
  await mouseTo(window.innerWidth - 300);
  await pass(400);
  expect(isPeeking()).toBe(true);
  await mouseTo(window.innerWidth - 330);
  await pass(400);
  expect(isPeeking()).toBe(false);
  await act(async () => { useI18nStore.setState({ locale }); });
});
