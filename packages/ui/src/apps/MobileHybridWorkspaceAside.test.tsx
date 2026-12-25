/**
 * The bottom panel reads the height it may use from its parent element.
 * happy-dom has no layout, so the chat column gets a height by hand; an element
 * placed between the two has none, as in a browser with `display: contents`.
 */
import { plugin } from 'bun';
import { afterAll, afterEach, beforeEach, expect, test } from 'bun:test';
import { OpenCode } from '@opencode/client';
import { Window } from 'happy-dom';
import React, { act } from 'react';
import type { Root } from 'react-dom/client';

plugin({ name: 'vite-worker-url', setup(build) {
  build.onLoad({ filter: /\?worker&url$/ }, () => ({ contents: 'export default "";', loader: 'js' }));
} });

const dom = new Window({ url: 'http://localhost/mobile.html', width: 1280, height: 800 });
Object.defineProperty(dom.document, 'compatMode', { value: 'CSS1Compat' });
const pending = () => new Promise<Response>(() => undefined);
Object.assign(dom, { __OPENCHAMBER_SURFACE__: 'mobile' });
for (const [name, value] of Object.entries({
  window: dom, document: dom.document, navigator: dom.navigator, localStorage: dom.localStorage,
  Node: dom.Node, Element: dom.Element, HTMLElement: dom.HTMLElement, customElements: dom.customElements,
  Event: dom.Event, CustomEvent: dom.CustomEvent, MutationObserver: dom.MutationObserver, ResizeObserver: dom.ResizeObserver,
  requestAnimationFrame: dom.requestAnimationFrame.bind(dom), cancelAnimationFrame: dom.cancelAnimationFrame.bind(dom),
  getComputedStyle: dom.getComputedStyle.bind(dom), fetch: pending, IS_REACT_ACT_ENVIRONMENT: true,
})) Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });

const { createRoot } = await import('react-dom/client');
const { createWebAPIs } = await import('../../../web/src/api');
const { TooltipProvider } = await import('@/components/ui/tooltip');
const { RuntimeAPIProvider } = await import('@/contexts/RuntimeAPIProvider');
const { ThemeSystemProvider } = await import('@/contexts/ThemeSystemContext');
const { I18nProvider } = await import('@/lib/i18n');
const { useDirectoryStore } = await import('@/stores/useDirectoryStore');
const { useUIStore } = await import('@/stores/useUIStore');
const { SyncProvider } = await import('@/sync/sync-context');
const { MobileHybridBottomPanel } = await import('./MobileHybridWorkspaceAside');

const DIRECTORY = '/repo';
const COLUMN_HEIGHT = 800;
const apis = createWebAPIs();
const sdk = OpenCode.make({ baseUrl: 'http://hybrid.test', fetch: pending });
const { layoutAnimations } = useUIStore.getState();
let column: HTMLElement;
let root: Root;

const panelHeight = () => Number(column.querySelector<HTMLElement>('[data-context-zone="bottom"]')?.dataset.zoneSize);

beforeEach(async () => {
  useUIStore.setState({ layoutAnimations: false, contextPanelByDirectory: {}, contextSurfaceZones: { terminal: 'bottom' }, contextZoneSizes: { bottom: 320 } });
  useDirectoryStore.setState({ currentDirectory: DIRECTORY });
  column = document.body.appendChild(document.createElement('div'));
  Object.defineProperty(column, 'clientHeight', { value: COLUMN_HEIGHT });
  root = createRoot(column);
  await act(async () => root.render(
    <SyncProvider sdk={sdk} directory={DIRECTORY}><RuntimeAPIProvider apis={apis}><ThemeSystemProvider><I18nProvider><TooltipProvider>
      <MobileHybridBottomPanel isHybridTablet />
    </TooltipProvider></I18nProvider></ThemeSystemProvider></RuntimeAPIProvider></SyncProvider>,
  ));
  await act(async () => useUIStore.getState().openContextSurface(DIRECTORY, 'terminal'));
});

afterEach(async () => {
  await act(async () => root.unmount());
  column.remove();
  useUIStore.setState({ layoutAnimations });
});

afterAll(async () => {
  await dom.happyDOM.close();
});

test('the bottom panel expands to the chat column it sits in and returns to its height', async () => {
  expect(panelHeight()).toBe(320);
  await act(async () => useUIStore.getState().toggleContextPanelExpanded(DIRECTORY, 'bottom'));
  expect(panelHeight()).toBeGreaterThan(320);
  expect(panelHeight()).toBeLessThan(COLUMN_HEIGHT);
  await act(async () => useUIStore.getState().toggleContextPanelExpanded(DIRECTORY, 'bottom'));
  expect(panelHeight()).toBe(320);
});
