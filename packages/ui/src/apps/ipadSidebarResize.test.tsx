import { afterAll, afterEach, beforeEach, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import React, { act } from 'react';
import type { Root } from 'react-dom/client';

import { useIpadSidebarResize } from './ipadSidebarResize';

const dom = new Window({ url: 'http://localhost/mobile.html' });
for (const [name, value] of Object.entries({
  window: dom, document: dom.document, HTMLElement: dom.HTMLElement, Element: dom.Element, Event: dom.Event,
  getComputedStyle: dom.getComputedStyle.bind(dom), IS_REACT_ACT_ENVIRONMENT: true,
})) Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
const { createRoot } = await import('react-dom/client');

const KEY = 'test.panelWidth';
const saved = () => Number(dom.localStorage.getItem(KEY));
let root: Root;
let live: number[];

const Handle: React.FC<{ limit: number }> = ({ limit }) => {
  const { handleProps, limitRef } = useIpadSidebarResize('right', KEY, 380, 900, (width) => { live.push(width); return true; });
  limitRef.current = limit;
  return <div data-handle="" {...handleProps} />;
};

const drag = (from: number, to: number) => act(async () => {
  const handle = dom.document.querySelector('[data-handle]');
  const send = (type: string, clientX: number) => handle?.dispatchEvent(new dom.PointerEvent(type, { pointerId: 1, clientX, bubbles: true }));
  send('pointerdown', from);
  if (to !== from) send('pointermove', to);
  send('pointerup', to);
});

beforeEach(async () => {
  live = [];
  dom.localStorage.setItem(KEY, '500');
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root.render(<Handle limit={394} />));
});
afterEach(async () => {
  await act(async () => root.unmount());
});
afterAll(() => dom.happyDOM.close());

test('a tap on the handle of a panel held narrow keeps the saved width', async () => {
  await drag(100, 100);
  expect(saved()).toBe(500);
  await drag(100, 40);
  expect(live).toEqual([]);
  expect(saved()).toBe(500);
});

test('a drag starts at the width on screen and saves what it ends at', async () => {
  await drag(100, 130);
  expect(live).toEqual([364]);
  expect(saved()).toBe(364);
});
