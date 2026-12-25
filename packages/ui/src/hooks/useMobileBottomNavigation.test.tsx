import { afterEach, beforeEach, expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { installDom, type TestDom } from '@/components/chat/engine/native/testing/dom';
import { __ocResetTabletLayout } from '@/lib/tabletLayoutStore';
import { useUIStore } from '@/stores/useUIStore';
import { useMobileBottomNavigation } from './useMobileBottomNavigation';

let dom: TestDom;
let root: Root;
let shown: boolean | null = null;
const Probe: React.FC = () => {
  shown = useMobileBottomNavigation();
  return null;
};
const render = async (surface: 'mobile' | 'desktop', viewport: { width: number; height: number }) => {
  Reflect.set(dom.window, '__OPENCHAMBER_SURFACE__', surface);
  dom.window.happyDOM.setViewport(viewport);
  __ocResetTabletLayout();
  await act(async () => root.render(<Probe />));
};

beforeEach(() => {
  dom = installDom();
  root = createRoot(document.body);
  shown = null;
});
afterEach(async () => {
  await act(async () => root.unmount());
  useUIStore.setState(useUIStore.getInitialState(), true);
  __ocResetTabletLayout();
  await dom.restore();
});

test('a phone uses it by default and follows the setting', async () => {
  await render('mobile', { width: 390, height: 844 });
  expect(shown).toBe(true);
  await act(async () => useUIStore.setState({ mobileUseBottomNavigation: false }));
  expect(shown).toBe(false);
});

test('the desktop surface never uses it', async () => {
  await render('desktop', { width: 390, height: 844 });
  expect(shown).toBe(false);
});

test('a tablet uses it only while the drawer layout is active', async () => {
  await render('mobile', { width: 1280, height: 800 });
  expect(shown).toBe(true);
  await act(async () => useUIStore.setState({ hybridTabletUIEnabled: true }));
  expect(shown).toBe(false);
});
