/**
 * The hybrid tablet layout mounts the desktop's panes, which open an agent's
 * file or plan themselves. The phone's own handler has to stand aside there.
 */
import { afterAll, afterEach, beforeEach, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

class EventSourceStub {
  static last: EventSourceStub | null = null;
  readyState = 1;
  onmessage: ((event: { data: string }) => void) | null = null;
  constructor() { EventSourceStub.last = this; }
  close() { this.readyState = 2; }
}

const dom = new Window({ url: 'http://localhost/mobile.html' });
for (const [name, value] of Object.entries({
  window: dom, document: dom.document, navigator: dom.navigator, localStorage: dom.localStorage,
  Node: dom.Node, Element: dom.Element, HTMLElement: dom.HTMLElement, Event: dom.Event, CustomEvent: dom.CustomEvent,
  getComputedStyle: dom.getComputedStyle.bind(dom), EventSource: EventSourceStub,
  fetch: () => new Promise<Response>(() => undefined), IS_REACT_ACT_ENVIRONMENT: true,
})) Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });

const { resolveProjectContextId } = await import('@/lib/projectContextApi');
const { I18nProvider } = await import('@/lib/i18n');
const { useProjectsStore } = await import('@/stores/useProjectsStore');
const { useUIStore } = await import('@/stores/useUIStore');
const { useMobileOpenRequests } = await import('./useMobileOpenRequests');

const DIRECTORY = '/repo';
const ignore = () => {};
let opened: string[];
let root: Root;

const openFilesSurface = () => { opened.push('files'); };
const setOpenPlan = (plan: { id: string }) => { opened.push(`plan:${plan.id}`); };
const Phone: React.FC<{ isHybridTablet: boolean }> = ({ isHybridTablet }) => {
  useMobileOpenRequests({ isHybridTablet, openFilesSurface, closeSurface: ignore, setSessionsSheetOpen: ignore, setOpenPlan });
  return null;
};
const render = (isHybridTablet: boolean) => act(async () => root.render(<I18nProvider><Phone isHybridTablet={isHybridTablet} /></I18nProvider>));
const agentAsks = () => act(async () => {
  for (const event of [
    { type: 'openchamber:file-open-request', properties: { path: '/repo/a.ts', directory: DIRECTORY, sessionId: null } },
    { type: 'openchamber:plan-open-request', properties: { projectId: resolveProjectContextId({ id: 'project-a', path: DIRECTORY }), planId: 'p1', title: 'Plan', directory: DIRECTORY, sessionId: null } },
  ]) EventSourceStub.last?.onmessage?.({ data: JSON.stringify(event) });
});
const fileTabs = () => useUIStore.getState().contextPanelByDirectory[DIRECTORY]?.tabs.filter((tab) => tab.mode === 'file').length ?? 0;

beforeEach(() => {
  opened = [];
  useUIStore.setState({ contextPanelByDirectory: {} });
  useProjectsStore.setState({ projects: [{ id: 'project-a', path: DIRECTORY }], activeProjectId: 'project-a' });
  root = createRoot(document.body.appendChild(document.createElement('div')));
});
afterEach(async () => {
  await act(async () => root.unmount());
});
afterAll(async () => {
  await dom.happyDOM.close();
});

test('the phone opens an agent file in its files tab and an agent plan full screen', async () => {
  await render(false);
  await agentAsks();
  expect(opened).toEqual(['files', 'plan:p1']);
  expect(fileTabs()).toBe(1);
});

test('the hybrid tablet leaves both requests to the panes, and takes them back when the layout ends', async () => {
  await render(true);
  await agentAsks();
  expect(opened).toEqual([]);
  expect(fileTabs()).toBe(0);

  await render(false);
  await agentAsks();
  expect(opened).toEqual(['files', 'plan:p1']);
});
