import { afterEach, beforeEach, expect, jest, test } from 'bun:test';
import React, { act } from 'react';
import type { Root } from 'react-dom/client';

import { installDom, type TestDom } from '@/components/chat/engine/native/testing/dom';
import { closeTopmostBackLayer } from '@/lib/mobileBackLayers';
import { useUIStore } from '@/stores/useUIStore';

let listIsActive = false;
const List: React.FC<{ isShown: boolean }> = ({ isShown }) => {
  listIsActive = isShown;
  return <><button type="button" data-session="" /><input data-search="" /></>;
};

const { I18nProvider } = await import('@/lib/i18n');
const { createRoot } = await import('react-dom/client');
const { useIpadPanelSlide, useIpadSidebarResize } = await import('./ipadSidebarResize');
const { TabletSessionsColumn } = await import('./TabletSessionsColumn');

let dom: TestDom;
let root: Root;
let isOpen: boolean;
let toggle: () => void;

const Shell: React.FC<{ isHybridTablet: boolean; isCovered: boolean }> = (layout) => {
  const [open, setOpen] = React.useState(false);
  isOpen = open;
  toggle = () => setOpen((current) => !current);
  const resize = useIpadSidebarResize('left', 'test.sidebar', 320);
  const slide = useIpadPanelSlide(open);
  return (
    <TabletSessionsColumn
      resize={resize} slide={slide} width={slide.placed ? resize.width : 0} isOpen={open} className="docked"
      {...layout}
    >
      {(isShown) => <List isShown={isShown} />}
    </TabletSessionsColumn>
  );
};

const column = () => {
  const element = document.querySelector('aside');
  if (!element) throw new Error('No column');
  return element;
};
const list = () => {
  const element = column().firstElementChild;
  if (!(element instanceof HTMLElement)) throw new Error('No list');
  return element;
};
const isPeeking = () => list().dataset.sidebarPeek === 'in';
const pass = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
const point = (type: string, target: EventTarget, init: PointerEventInit) => act(async () => {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, buttons: 0, ...init }));
});
const restOnEdge = async (pointerType: string) => {
  await point('pointermove', document, { pointerType, clientX: 4, clientY: 300 });
  await pass(80);
};
const render = (isHybridTablet = true, isCovered = false) => act(async () => root.render(
  <I18nProvider><Shell isHybridTablet={isHybridTablet} isCovered={isCovered} /></I18nProvider>,
));

beforeEach(async () => {
  dom = installDom();
  const host = document.createElement('div');
  host.id = 'root';
  document.body.append(host);
  root = createRoot(host);
  jest.useFakeTimers();
  useUIStore.setState({ layoutAnimations: false, sidebarEdgePeekEnabled: true });
  await render();
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
  useUIStore.setState(useUIStore.getInitialState(), true);
  await dom.restore();
});

test('a mouse at the start edge shows the closed list over the chat without giving it width', async () => {
  await restOnEdge('mouse');
  expect(isPeeking()).toBe(true);
  expect(listIsActive).toBe(true);
  expect(list().inert).toBe(false);
  expect(column().getAttribute('aria-hidden')).toBe('false');
  expect(column().style.width).toBe('0px');
  expect(isOpen).toBe(false);
});

test('the shown list leaves the page scroll lock, which would cut it to a column without width', async () => {
  expect(column().dataset.pageScrollLock).toBe('true');
  await restOnEdge('mouse');
  expect(isPeeking()).toBe(true);
  expect(column().dataset.pageScrollLock).toBeUndefined();
});

test('a finger or a stylus at the start edge shows nothing', async () => {
  for (const pointerType of ['touch', 'pen']) {
    await restOnEdge(pointerType);
    expect(listIsActive).toBe(false);
  }
});

test('the closed list is paused until it is shown', async () => {
  expect(list().inert).toBe(true);
  expect(list().style.contentVisibility).toBe('hidden');
  await restOnEdge('mouse');
  expect(list().style.contentVisibility).toBe('');
});

test('it stays after a session is picked and while its search field has the focus, then leaves with the mouse', async () => {
  await restOnEdge('mouse');
  await act(async () => document.querySelector<HTMLButtonElement>('[data-session]')?.click());
  await pass(1000);
  expect(isPeeking()).toBe(true);
  const search = document.querySelector<HTMLInputElement>('[data-search]');
  await act(async () => search?.focus());
  await point('pointerout', list(), { pointerType: 'mouse', relatedTarget: document.body });
  await pass(1000);
  expect(isPeeking()).toBe(true);
  await act(async () => search?.blur());
  await pass(400);
  expect(isPeeking()).toBe(false);
  expect(listIsActive).toBe(false);
  expect(isOpen).toBe(false);
});

test('it leaves with a mouse that was gone before the list could notice it', async () => {
  await restOnEdge('mouse');
  await point('pointermove', document.body, { pointerType: 'mouse', clientX: 200, clientY: 300 });
  await pass(400);
  expect(isPeeking()).toBe(true);
  await point('pointermove', document.body, { pointerType: 'mouse', clientX: 700, clientY: 300 });
  await pass(200);
  await point('pointermove', document.body, { pointerType: 'mouse', clientX: 720, clientY: 300 });
  await pass(200);
  expect(isPeeking()).toBe(false);
});

test('Back puts only the list away, and the next Back is not taken', async () => {
  await restOnEdge('mouse');
  await act(async () => { expect(closeTopmostBackLayer()).toBe(true); });
  expect(isPeeking()).toBe(false);
  expect(isOpen).toBe(false);
  expect(closeTopmostBackLayer()).toBe(false);
});

test('the header button turns the peek into the open sidebar, and closing it hides the list again', async () => {
  await restOnEdge('mouse');
  expect(isPeeking()).toBe(true);
  await point('pointerdown', document.body, { pointerType: 'mouse' });
  await act(async () => toggle());
  expect(isOpen).toBe(true);
  expect(isPeeking()).toBe(false);
  expect(column().style.width).toBe('320px');
  expect(list().inert).toBe(false);
  await act(async () => toggle());
  await pass(400);
  expect(listIsActive).toBe(false);
  expect(column().style.width).toBe('0px');
});

test('nothing is revealed or paused outside the hybrid layout, and nothing is revealed with the setting off', async () => {
  await act(async () => useUIStore.setState({ sidebarEdgePeekEnabled: false }));
  await restOnEdge('mouse');
  expect(listIsActive).toBe(false);
  await act(async () => useUIStore.setState({ sidebarEdgePeekEnabled: true }));
  await render(false);
  await restOnEdge('mouse');
  expect(listIsActive).toBe(false);
  expect(list().inert).toBe(false);
  expect(list().style.contentVisibility).toBe('');
});

test('a page opened from the list puts the list away, and the edge stays quiet under the page', async () => {
  await restOnEdge('mouse');
  expect(isPeeking()).toBe(true);
  await render(true, true);
  expect(listIsActive).toBe(false);
  await restOnEdge('mouse');
  expect(listIsActive).toBe(false);
  expect(list().inert).toBe(true);
});
