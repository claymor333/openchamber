import { afterAll, afterEach, beforeEach, expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Window } from 'happy-dom';

const browser = new Window({ url: 'http://localhost/' });
Object.assign(globalThis, {
  window: browser, document: browser.document, navigator: browser.navigator,
  Node: browser.Node, Element: browser.Element, HTMLElement: browser.HTMLElement,
  HTMLInputElement: browser.HTMLInputElement, HTMLButtonElement: browser.HTMLButtonElement,
  Event: browser.Event, MouseEvent: browser.MouseEvent, PointerEvent: browser.PointerEvent,
  KeyboardEvent: browser.KeyboardEvent, FocusEvent: browser.FocusEvent,
  getComputedStyle: browser.getComputedStyle.bind(browser),
  requestAnimationFrame: browser.requestAnimationFrame.bind(browser),
  cancelAnimationFrame: browser.cancelAnimationFrame.bind(browser),
  IS_REACT_ACT_ENVIRONMENT: true,
});

const { Checkbox } = await import('./checkbox');
const { Switch } = await import('./switch');

const dispatchEvent = browser.HTMLInputElement.prototype.dispatchEvent;
let root: Root;
let changes: string[];
let clicks: number;

const Harness: React.FC = () => {
  const [on, setOn] = React.useState(false);
  const [ticked, setTicked] = React.useState(false);
  return (
    <>
      <Switch checked={on} onClick={() => { clicks += 1; }} onCheckedChange={(next) => { changes.push(`switch:${next}`); setOn(next); }} />
      <Switch checked={false} disabled onCheckedChange={() => changes.push('disabled')} />
      <Checkbox checked={ticked} onChange={(next) => { changes.push(`checkbox:${next}`); setTicked(next); }} />
    </>
  );
};

const clickEverything = async () => {
  for (const control of document.querySelectorAll<HTMLElement>('[role="switch"], [role="checkbox"]')) {
    await act(async () => control.click());
  }
};

const mount = () => act(async () => root.render(<Harness />));

beforeEach(() => {
  changes = [];
  clicks = 0;
  root = createRoot(document.body.appendChild(document.createElement('div')));
});

afterEach(async () => {
  await act(async () => root.unmount());
  browser.HTMLInputElement.prototype.dispatchEvent = dispatchEvent;
  Reflect.deleteProperty(browser, 'Capacitor');
});

afterAll(() => {
  browser.close();
});

test('in a browser a click toggles once each way and still reaches the caller', async () => {
  await mount();
  await clickEverything();
  await clickEverything();
  expect(changes).toEqual(['switch:true', 'checkbox:true', 'switch:false', 'checkbox:false']);
  expect(clicks).toBe(2);
});

test('in the Android app they toggle although the WebView ignores a scripted click on the hidden input', async () => {
  Reflect.set(browser, 'Capacitor', { isNativePlatform: () => true, getPlatform: () => 'android' });
  browser.HTMLInputElement.prototype.dispatchEvent = () => true;
  await mount();
  await clickEverything();
  await clickEverything();
  expect(changes).toEqual(['switch:true', 'checkbox:true', 'switch:false', 'checkbox:false']);
  expect(clicks).toBe(2);
});
