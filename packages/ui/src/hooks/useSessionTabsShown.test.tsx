import { afterEach, beforeEach, expect, test } from 'bun:test';
import React, { act } from 'react';
import type { Root } from 'react-dom/client';

import { installDom, type TestDom } from '@/components/chat/engine/native/testing/dom';
import { __ocResetTabletLayout } from '@/lib/tabletLayoutStore';
import { useUIStore } from '@/stores/useUIStore';
import { areSessionTabsShown, useSessionTabsShown } from './useSessionTabsShown';

let dom: TestDom;
let root: Root;
let shown: boolean;

const Probe: React.FC = () => {
  shown = useSessionTabsShown();
  return null;
};

beforeEach(async () => {
  dom = installDom();
  const { createRoot } = await import('react-dom/client');
  root = createRoot(document.body.appendChild(document.createElement('div')));
  useUIStore.setState({ sessionTabsEnabled: true });
});
afterEach(async () => {
  await act(async () => root.unmount());
  useUIStore.setState(useUIStore.getInitialState(), true);
  __ocResetTabletLayout();
  await dom.restore();
});

for (const [where, surface, width, height, hybrid, expected] of [
  ['the main window', 'desktop', 1468, 917, false, true],
  ['a phone', 'mobile', 390, 844, true, false],
  ['a tablet in the drawer layout', 'mobile', 1468, 917, false, false],
  ['a portrait tablet', 'mobile', 917, 1468, true, false],
  ['the hybrid tablet layout', 'mobile', 1468, 917, true, true],
] as const) {
  test(`a profile with session tabs on ${expected ? 'shows' : 'does not show'} them in ${where}`, async () => {
    Reflect.set(dom.window, '__OPENCHAMBER_SURFACE__', surface);
    dom.window.happyDOM.setViewport({ width, height });
    __ocResetTabletLayout();
    useUIStore.setState({ hybridTabletUIEnabled: hybrid });
    await act(async () => root.render(<Probe />));
    expect(shown).toBe(expected);
    expect(areSessionTabsShown()).toBe(expected);
    await act(async () => useUIStore.setState({ sessionTabsEnabled: false }));
    expect(shown).toBe(false);
    expect(areSessionTabsShown()).toBe(false);
  });
}
