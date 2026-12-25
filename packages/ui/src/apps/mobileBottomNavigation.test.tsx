import React, { act } from 'react';
import { afterEach, beforeEach, expect, test } from 'bun:test';
import { createRoot, type Root } from 'react-dom/client';

import { installDom, type TestDom } from '@/components/chat/engine/native/testing/dom';

const directory = '/mobile-bottom-navigation';
const project = { id: 'mobile-bottom-navigation', path: directory };

let dom: TestDom;
let root: Root;
let reset: () => void;

const settle = async () => {
  for (let round = 0; round < 20; round += 1) await act(async () => { await Promise.resolve(); });
};
const render = async (node: React.ReactNode) => {
  const { ParityProviders } = await import('@/components/chat/engine/native/testing/ParityProviders');
  const { RuntimeAPIProvider } = await import('@/contexts/RuntimeAPIProvider');
  const { createWebAPIs } = await import('../../../web/src/api');
  const apis = createWebAPIs();
  await act(async () => root.render(
    <ParityProviders sessionId="ses_nav" directory={directory}><RuntimeAPIProvider apis={apis}>{node}</RuntimeAPIProvider></ParityProviders>,
  ));
  await settle();
};
const setBottom = async (on: boolean) => {
  const { useUIStore } = await import('@/stores/useUIStore');
  await act(async () => useUIStore.setState({ mobileUseBottomNavigation: on }));
};
const follows = (later: Element | null | undefined, earlier: Element | null | undefined) => (
  Boolean(later && earlier && earlier.compareDocumentPosition(later) & 4)
);

beforeEach(async () => {
  dom = installDom(async (input) => {
    const { pathname } = new URL(input instanceof Request ? input.url : String(input), 'http://localhost');
    if (pathname.startsWith('/api/project-context/')) return Response.json({ notes: [], todos: [], plans: [] });
    if (pathname.endsWith('/home')) return Response.json({ home: '/home/test' });
    if (pathname.endsWith('/location')) return Response.json({ directory, project: { directory } });
    if (pathname.includes('event')) return new Response(new ReadableStream({}), { headers: { 'Content-Type': 'text/event-stream' } });
    return Response.json([]);
  });
  Reflect.set(dom.window, '__OPENCHAMBER_SURFACE__', 'mobile');
  dom.window.happyDOM.setViewport({ width: 390, height: 844 });
  const { __ocResetTabletLayout } = await import('@/lib/tabletLayoutStore');
  const { useUIStore } = await import('@/stores/useUIStore');
  const { useProjectsStore } = await import('@/stores/useProjectsStore');
  __ocResetTabletLayout();
  useUIStore.setState({ isMobile: true });
  useProjectsStore.setState({ projects: [project] });
  reset = () => {
    useUIStore.setState(useUIStore.getInitialState(), true);
    useProjectsStore.setState(useProjectsStore.getInitialState(), true);
    __ocResetTabletLayout();
  };
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  reset();
  await dom.restore();
});

test('the session list keeps its actions in a bar above the footer, and beside the close button when the setting is off', async () => {
  const { MobileSessionsSheet } = await import('./MobileSessionsSheet');
  await render(<MobileSessionsSheet open onOpenChange={() => {}} footer={{
    instanceLabel: null, onOpenSettings: () => {}, onOpenUsage: () => {}, onOpenScheduled: () => {}, onOpenArchive: () => {}, onOpenSourceBoard: () => {},
  }} />);
  const add = () => document.querySelector('[role="dialog"] button[aria-label="Add project"]');
  const bar = () => document.querySelector('[role="dialog"] nav[data-mobile-bottom-nav]');
  const close = document.querySelector('[role="dialog"] button[aria-label="Close"]');
  expect(bar()?.contains(add())).toBe(true);
  expect(follows(document.querySelector('.oc-sessions-footer'), bar())).toBe(true);

  await setBottom(false);
  expect(bar()).toBeNull();
  expect(close?.parentElement?.contains(add())).toBe(true);
});

test('the workspace drawer moves its tabs below the surface and keeps close at the top', async () => {
  const { MobileWorkspaceDrawer } = await import('./MobileWorkspaceDrawer');
  await render(<MobileWorkspaceDrawer open tab="notes" onTabChange={() => {}} onClose={() => {}} registerPreviewBackHandler={() => {}}
    pendingChangesDiff={null} pendingChangesCommit={null} onOpenPlan={() => {}} onOpenReceivedPage={() => {}} />);
  const active = () => document.querySelector('[role="tab"][aria-selected="true"]');
  const bar = () => document.querySelector('nav[data-mobile-bottom-nav]');
  const close = document.querySelector('[role="dialog"] button[aria-label="Close"]');
  expect(active()?.textContent).toContain('Project knowledge');
  expect(bar()?.contains(active())).toBe(true);
  expect(bar()?.contains(close)).toBe(false);
  expect(follows(bar(), close)).toBe(true);

  await setBottom(false);
  expect(bar()).toBeNull();
  expect(follows(close, active())).toBe(true);
});

test('the drawer surface leaves the bottom safe area to the tabs below it', async () => {
  const { MobileWorkspaceDrawer } = await import('./MobileWorkspaceDrawer');
  await render(<MobileWorkspaceDrawer open tab="notes" onTabChange={() => {}} onClose={() => {}} registerPreviewBackHandler={() => {}}
    pendingChangesDiff={null} pendingChangesCommit={null} onOpenPlan={() => {}} onOpenReceivedPage={() => {}} />);
  const surface = () => document.querySelector<HTMLElement>('[role="dialog"] .oc-below-window-top.flex-1');
  expect(surface()?.classList.contains('[--oc-app-bottom-safe:0px]')).toBe(true);

  await setBottom(false);
  expect(surface()?.classList.contains('[--oc-app-bottom-safe:0px]')).toBe(false);
});

test('project knowledge puts its sections below the list', async () => {
  const { ProjectNotesTodoPanel } = await import('@/components/session/project-context/ProjectNotesTodoPanel');
  await render(<ProjectNotesTodoPanel projectRef={project} />);
  const sections = () => document.querySelector('nav[aria-label="Project context sections"]');
  const search = () => document.querySelector('button[aria-label^="Search"]');
  expect(sections()).not.toBeNull();
  expect(follows(sections(), search())).toBe(true);

  await setBottom(false);
  expect(follows(search(), sections())).toBe(true);
});
