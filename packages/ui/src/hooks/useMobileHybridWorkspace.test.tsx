/**
 * In the hybrid tablet layout the workspace drawer is gone, so everything the
 * drawer was told about a jump has to reach the desktop panels instead.
 */
import { afterAll, afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { OpenCode } from '@opencode/client';
import { Window } from 'happy-dom';
import React, { act } from 'react';
import type { Root } from 'react-dom/client';

import type { MobileAppActions } from '@/apps/mobileAppContext';
import type { MobileChangesCommitRequest } from '@/apps/mobileChangesCommitRequest';
import type { CommentLocationRequest } from '@/lib/commentLocation';
import type { MobileWorkspaceTab } from '@/lib/mobileWorkspaceTabs';
import type { ContextZonePlacement } from '@/lib/workspace/zones';
import type { MobileChangesInitialDiff } from './useMobileChangesNavigation';

type ChangesRequest = { diff: MobileChangesInitialDiff } | { commit: MobileChangesCommitRequest } | null;

const dom = new Window({ url: 'http://localhost/mobile.html', width: 1280, height: 800 });
const pending = () => new Promise<Response>(() => undefined);
Object.assign(dom, { __OPENCHAMBER_SURFACE__: 'mobile' });
for (const [name, value] of Object.entries({
  window: dom, document: dom.document, navigator: dom.navigator, localStorage: dom.localStorage,
  Node: dom.Node, Element: dom.Element, HTMLElement: dom.HTMLElement, Event: dom.Event, CustomEvent: dom.CustomEvent, customElements: dom.customElements,
  MutationObserver: dom.MutationObserver, ResizeObserver: dom.ResizeObserver,
  requestAnimationFrame: dom.requestAnimationFrame.bind(dom), cancelAnimationFrame: dom.cancelAnimationFrame.bind(dom),
  getComputedStyle: dom.getComputedStyle.bind(dom), fetch: pending, IS_REACT_ACT_ENVIRONMENT: true,
})) Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });

const { createRoot } = await import('react-dom/client');
const { DedicatedMobileAppProvider } = await import('@/apps/mobileAppContext');
const { useOpenTurnDiff } = await import('@/components/chat/message/useOpenTurnDiff');
const { useOpenCommentSource } = await import('@/components/comments/useOpenCommentSource');
const { openMobileWorkspace } = await import('@/lib/mobileWorkspaceTabs');
const { useMobileChatInsets } = await import('@/lib/mobileChatInsets');
const { readTabletLayout } = await import('@/lib/device');
const { getRuntimeKey } = await import('@/lib/runtime-switch');
const { getZoneView, resolveZoneActiveTab, withRailDock } = await import('@/lib/workspace/zones');
const { useDirectoryStore } = await import('@/stores/useDirectoryStore');
const { useProjectsStore } = await import('@/stores/useProjectsStore');
const { useUIStore } = await import('@/stores/useUIStore');
const { useSessionUIStore } = await import('@/sync/session-ui-store');
const { SyncProvider } = await import('@/sync/sync-context');
const { I18nProvider } = await import('@/lib/i18n');
const { useGuestsStore } = await import('@/lib/guests/store');
const { useGuestScopeStore } = await import('@/lib/guests/folders');
const { pluginModeFromId } = await import('@/lib/surfaces/modes');
const { setWorkStatusColumn } = await import('@/components/layout/rightSlot');
const { useMobileHybridWorkspace } = await import('./useMobileHybridWorkspace');
const { useMobileWorkspaceBack } = await import('@/apps/useMobileWorkspaceBack');

const DIRECTORY = '/repo';
const sdk = OpenCode.make({ baseUrl: 'http://hybrid.test', fetch: pending });
const ignore = () => {};

let openTurnDiff: ReturnType<typeof useOpenTurnDiff>;
let openComment: ReturnType<typeof useOpenCommentSource>['open'];
type Drawer = { changes: ChangesRequest; tab: MobileWorkspaceTab; open: boolean };
let drawer: Drawer;
let panelWidth: number;
let workspaceIsOpen: boolean;
let openWorkspaceBySwipe: () => void;
let tapWorkspaceButton: () => void;
let pressBack: () => boolean;
let root: Root;

const Callers: React.FC = () => {
  openTurnDiff = useOpenTurnDiff();
  openComment = useOpenCommentSource(DIRECTORY).open;
  return null;
};

const Shell: React.FC<{ direction: 'ltr' | 'rtl' }> = ({ direction }) => {
  const runOverviewOpen = useUIStore((state) => state.runOverviewKey !== null);
  const limitRef = React.useRef(Number.POSITIVE_INFINITY);
  const [open, setOpen] = React.useState(false);
  const [tab, setTab] = React.useState<MobileWorkspaceTab>('status');
  const [changes, setChanges] = React.useState<ChangesRequest>(null);
  drawer = { changes, tab, open };
  const {
    openChangesSurface, workspacePanelWidth, chatAreaRef, dockedPanelIsOpen, openWorkspace, toggleWorkspace,
    panelIsOpen, leftPanelIsOpen, bottomPanelIsOpen, statusCardIsOpen, closeHybridZone,
  } = useMobileHybridWorkspace({
    direction, sidebarWidth: 300, resize: { width: 400, limitRef }, legacyWorkspacePanelWidth: 380, runOverviewOpen,
    openDrawer: () => setOpen(true), closeGuestPage: ignore, closeSurface: ignore,
    setWorkspaceOpen: setOpen, setWorkspaceTab: setTab, setChangesRequest: setChanges,
  });
  panelWidth = workspacePanelWidth;
  workspaceIsOpen = dockedPanelIsOpen;
  openWorkspaceBySwipe = openWorkspace;
  tapWorkspaceButton = toggleWorkspace;
  pressBack = useMobileWorkspaceBack({
    statusCardIsOpen, openZones: { right: panelIsOpen, left: leftPanelIsOpen, bottom: bottomPanelIsOpen }, closeZone: closeHybridZone,
    workspaceOpen: open, workspaceTab: tab, previewBackRef: React.useRef(null), closeWorkspace: () => setOpen(false),
    sessionsSheetOpen: false, setSessionsSheetOpen: ignore,
  }).closeWorkspaceLayer;
  const actions = React.useMemo<MobileAppActions>(() => ({
    openChanges: ({ diffPath, staged, scope, turnId, sessionId, directory } = {}) => {
      openChangesSurface(diffPath ? { path: diffPath, staged: staged === true, scope, turnId, sessionId, directory } : null);
    },
    openFiles: ignore, openSourceBoard: ignore, openPlan: ignore, openSharedPage: ignore,
  }), [openChangesSurface]);
  return <DedicatedMobileAppProvider actions={actions}><div ref={chatAreaRef} data-chat-area="" /><Callers /></DedicatedMobileAppProvider>;
};

const mount = async (hybrid: boolean, direction: 'ltr' | 'rtl' = 'ltr') => {
  useUIStore.setState({ hybridTabletUIEnabled: hybrid });
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root.render(
    <SyncProvider sdk={sdk} directory={DIRECTORY}><I18nProvider><Shell direction={direction} /></I18nProvider></SyncProvider>,
  ));
  await act(async () => useSessionUIStore.setState({ currentSessionId: 'ses_1', currentSessionDirectory: DIRECTORY }));
};

const shownTab = () => {
  const panel = useUIStore.getState().contextPanelByDirectory[DIRECTORY];
  if (!panel || !getZoneView(panel, 'right').isOpen) return null;
  const tab = resolveZoneActiveTab(panel, useUIStore.getState().contextSurfaceZones, 'right');
  return tab && { mode: tab.mode, targetPath: tab.targetPath ?? null, diffScope: tab.diffScope ?? null };
};

beforeEach(() => {
  useUIStore.setState({
    isMobile: true, contextPanelByDirectory: {}, contextSurfaceZones: {}, pendingTurnDiffFile: null, pendingCommentLocation: null,
  });
  useDirectoryStore.setState({ currentDirectory: DIRECTORY });
  useProjectsStore.setState({ projects: [{ id: 'project-a', path: DIRECTORY }], activeProjectId: 'project-a' });
});

afterEach(async () => {
  await act(async () => root.unmount());
});

afterAll(async () => {
  await dom.happyDOM.close();
});

test('a file of an earlier turn opens that turn, not the working tree', async () => {
  await mount(true);
  await act(async () => openTurnDiff({ directory: DIRECTORY, file: 'src/a.ts', sessionId: 'ses_1', turnId: 'msg_early' }));
  expect(shownTab()).toEqual({ mode: 'git', targetPath: 'src/a.ts', diffScope: 'turn' });
  expect(useUIStore.getState().pendingTurnDiffFile)
    .toEqual({ file: 'src/a.ts', sessionId: 'ses_1', turnId: 'msg_early', panelSessionId: 'ses_1' });
  expect(drawer.open).toBe(false);
});

test('the workspace button closes the docked sidebar and brings back the same tab, expanded or not', async () => {
  const docks: [ContextZonePlacement, 'right' | 'bottom'][] = [[{}, 'right'], [withRailDock({}, 'bottom'), 'bottom']];
  await mount(true);
  for (const [contextSurfaceZones, zone] of docks) {
    for (const expandedContextZone of [null, zone]) {
      useUIStore.setState({ contextPanelByDirectory: {}, contextSurfaceZones, expandedContextZone });
      await act(async () => useUIStore.getState().openContextSurface(DIRECTORY, 'git'));
      await act(async () => useUIStore.getState().openContextSurface(DIRECTORY, 'notes'));
      expect(workspaceIsOpen).toBe(true);
      await act(async () => tapWorkspaceButton());
      expect(workspaceIsOpen).toBe(false);
      await act(async () => tapWorkspaceButton());
      expect(workspaceIsOpen).toBe(true);
      const panel = useUIStore.getState().contextPanelByDirectory[DIRECTORY];
      expect(panel && resolveZoneActiveTab(panel, contextSurfaceZones, zone)?.mode).toBe('notes');
    }
  }
  useUIStore.setState({ expandedContextZone: null });
});

test('with a run overview over the chat the workspace button returns to the chat to show a bottom panel', async () => {
  await mount(true);
  useUIStore.setState({ contextSurfaceZones: withRailDock({}, 'bottom') });
  const covered = () => useUIStore.getState().runOverviewKey !== null;
  await act(async () => useUIStore.setState({ runOverviewKey: 'run' }));
  await act(async () => tapWorkspaceButton());
  expect([covered(), workspaceIsOpen]).toEqual([false, true]);
  await act(async () => useUIStore.setState({ runOverviewKey: 'run' }));
  expect(workspaceIsOpen).toBe(false);
  await act(async () => tapWorkspaceButton());
  expect([covered(), workspaceIsOpen]).toEqual([false, true]);

  useUIStore.setState({ contextSurfaceZones: {}, contextPanelByDirectory: {} });
  await act(async () => useUIStore.setState({ runOverviewKey: 'run' }));
  await act(async () => tapWorkspaceButton());
  expect([covered(), workspaceIsOpen]).toEqual([true, true]);
  await act(async () => useUIStore.setState({ runOverviewKey: null }));
});

test('with a run overview over the chat a swipe also returns to the chat to show a bottom panel', async () => {
  await mount(true);
  useUIStore.setState({ contextSurfaceZones: withRailDock({}, 'bottom') });
  for (const openedBefore of [false, true]) {
    await act(async () => useUIStore.setState({ runOverviewKey: 'run' }));
    expect([openedBefore, workspaceIsOpen]).toEqual([openedBefore, false]);
    await act(async () => openWorkspaceBySwipe());
    expect([useUIStore.getState().runOverviewKey, workspaceIsOpen]).toEqual([null, true]);
  }
  useUIStore.setState({ contextSurfaceZones: {}, contextPanelByDirectory: {} });
  await act(async () => useUIStore.setState({ runOverviewKey: 'run' }));
  await act(async () => openWorkspaceBySwipe());
  expect([useUIStore.getState().runOverviewKey, workspaceIsOpen]).toEqual(['run', true]);
  await act(async () => useUIStore.setState({ runOverviewKey: null }));
});

test('a swipe that opens the workspace never closes it, and phones keep the drawer', async () => {
  await mount(true);
  await act(async () => openWorkspaceBySwipe());
  await act(async () => openWorkspaceBySwipe());
  expect(workspaceIsOpen).toBe(true);
  await act(async () => useUIStore.setState({ hybridTabletUIEnabled: false }));
  await act(async () => tapWorkspaceButton());
  expect(drawer.open).toBe(true);
});

test('turning the hybrid layout on closes the drawer that was open', async () => {
  await mount(false);
  await act(async () => tapWorkspaceButton());
  expect(drawer.open).toBe(true);
  await act(async () => useUIStore.setState({ hybridTabletUIEnabled: true }));
  expect(drawer.open).toBe(false);
});

test('Back closes the Work Status card over the chat before the panel under it', async () => {
  const back = () => act(async () => { pressBack(); });
  const layers = () => [useUIStore.getState().workStatusOverlayOpen, workspaceIsOpen];
  await mount(true);
  await act(async () => useUIStore.getState().openContextSurface(DIRECTORY, 'git'));
  await act(async () => useUIStore.setState({ workStatusPanelEnabled: true, workStatusPanelFits: false, workStatusOverlayOpen: true }));
  await back();
  expect(layers()).toEqual([false, true]);
  await back();
  expect(layers()).toEqual([false, false]);
  expect(pressBack()).toBe(false);

  await act(async () => useUIStore.getState().openContextSurface(DIRECTORY, 'git'));
  await act(async () => useUIStore.setState({ workStatusOverlayOpen: true, runOverviewKey: 'run' }));
  await back();
  expect(workspaceIsOpen).toBe(false);
  await act(async () => useUIStore.setState({ runOverviewKey: null, workStatusOverlayOpen: false }));
});

test('an extension tab this project does not show leaves no empty column, and the workspace button skips it', async () => {
  const guests = useGuestsStore.getState();
  const inFolder = (folder: string) => ({
    id: 'tracker', name: 'Tracker', icon: 'apps' as const, capabilities: { requested: [], granted: [] }, folders: [folder],
  });
  const mode = pluginModeFromId('tracker');
  try {
    useGuestScopeStore.setState({ paths: [DIRECTORY] });
    useGuestsStore.setState({ status: 'ready', guests: [inFolder(DIRECTORY)] });
    await mount(true);
    await act(async () => useUIStore.getState().openContextSurface(DIRECTORY, mode));
    expect([workspaceIsOpen, panelWidth]).toEqual([true, 400]);
    await act(async () => useGuestsStore.setState({ guests: [inFolder('/elsewhere')] }));
    expect([workspaceIsOpen, panelWidth]).toEqual([false, 0]);
    await act(async () => tapWorkspaceButton());
    expect(workspaceIsOpen).toBe(true);
    expect(shownTab()?.mode).toBe('git');
    await act(async () => tapWorkspaceButton());
    expect(workspaceIsOpen).toBe(false);
  } finally {
    useGuestsStore.setState(guests, true);
    useGuestScopeStore.setState({ paths: [] });
  }
});

test('Work Status beside the open panel narrows the panel for as long as it shows', async () => {
  const width = Object.getOwnPropertyDescriptor(dom.HTMLElement.prototype, 'clientWidth');
  Object.defineProperty(dom.HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 1050 });
  try {
    await mount(true);
    await act(async () => useUIStore.getState().openContextSurface(DIRECTORY, 'git'));
    expect(panelWidth).toBe(400);
    await act(async () => setWorkStatusColumn(true, true));
    expect(panelWidth).toBe(340);
    await act(async () => setWorkStatusColumn(false, false));
    expect(panelWidth).toBe(400);
  } finally {
    setWorkStatusColumn(false, false);
    if (width) Object.defineProperty(dom.HTMLElement.prototype, 'clientWidth', width);
    else Reflect.deleteProperty(dom.HTMLElement.prototype, 'clientWidth');
  }
});

test('a comment on a commit, a branch or a pull request opens the comparison it was written on', async () => {
  const origins: [CommentLocationRequest['origin'], string][] = [
    [{ kind: 'commit', hash: 'a'.repeat(40) }, 'commit'],
    [{ kind: 'branch', baseRef: 'main', headRef: 'feature' }, 'branch'],
    [{ kind: 'change-request', number: 12 }, 'pr'],
  ];
  await mount(true);
  for (const [origin, diffScope] of origins) {
    await act(async () => openComment({ fileLabel: 'src/a.ts', startLine: 4, side: 'modified', origin }));
    expect(shownTab()).toEqual({ mode: 'git', targetPath: 'src/a.ts', diffScope });
    expect(useUIStore.getState().pendingCommentLocation).toMatchObject({ origin, line: 4, runtimeKey: getRuntimeKey() });
  }
});

test('an extension asking for a commit opens the commit comparison', async () => {
  await mount(true);
  await act(async () => { openMobileWorkspace({ tab: 'changes', commit: { directory: DIRECTORY } }); });
  expect(shownTab()).toEqual({ mode: 'git', targetPath: null, diffScope: 'commit' });
});

test('with the setting off the same requests go to the drawer and leave the panels alone', async () => {
  await mount(false);
  await act(async () => openTurnDiff({ directory: DIRECTORY, file: 'src/a.ts', sessionId: 'ses_1', turnId: 'msg_early' }));
  expect(drawer).toEqual({
    open: true, tab: 'changes',
    changes: { diff: { path: 'src/a.ts', staged: false, scope: 'turn', turnId: 'msg_early', sessionId: 'ses_1', directory: DIRECTORY } },
  });
  await act(async () => { openMobileWorkspace({ tab: 'changes', commit: { directory: DIRECTORY } }); });
  expect(drawer.changes).toEqual({ commit: { scope: 'commit', directory: DIRECTORY } });
  expect(shownTab()).toBeNull();
  expect(useUIStore.getState().pendingTurnDiffFile).toBeNull();
});

for (const { direction, insets, sidebarSide } of [
  { direction: 'ltr', insets: { left: 300, right: 380 }, sidebarSide: 'left' },
  { direction: 'rtl', insets: { left: 380, right: 300 }, sidebarSide: 'right' },
] as const) {
  test(`the chat insets follow the ${direction} layout with the setting off and in the hybrid`, async () => {
    await mount(false, direction);
    expect(useMobileChatInsets.getState()).toEqual(insets);
    await act(async () => useUIStore.setState({ hybridTabletUIEnabled: true }));
    expect(useMobileChatInsets.getState()[sidebarSide]).toBe(300);
  });
}

describe('the soft keyboard over a field inside a frame', () => {
  const roomy = () => readTabletLayout().roomyForPanels;
  const resizeWindow = (width: number, height: number) => act(async () => {
    dom.happyDOM.setViewport({ width, height });
    await new Promise((done) => dom.requestAnimationFrame(done));
  });
  const keyboard = (open: boolean) => document.documentElement.classList.toggle('oc-keyboard-open', open);
  let frame: HTMLIFrameElement;

  beforeEach(() => {
    frame = document.body.appendChild(document.createElement('iframe'));
  });
  afterEach(() => {
    frame.remove();
    keyboard(false);
    dom.happyDOM.setViewport({ width: 1280, height: 800 });
  });

  test('keeps the hybrid layout until the keyboard closes', async () => {
    await mount(true);
    frame.focus();
    expect(document.activeElement).toBe(frame);
    keyboard(true);
    await resizeWindow(1280, 350);
    expect(roomy()).toBe(true);
    keyboard(false);
    await resizeWindow(1280, 800);
    expect(roomy()).toBe(true);
    await resizeWindow(1280, 350);
    expect(roomy()).toBe(false);
  });

  test('follows a rotation although the frame keeps the focus', async () => {
    await mount(true);
    frame.focus();
    keyboard(true);
    await resizeWindow(1280, 350);
    await resizeWindow(800, 780);
    expect(roomy()).toBe(false);
    keyboard(false);
    await resizeWindow(800, 1280);
    expect(roomy()).toBe(false);
    await resizeWindow(1280, 800);
    expect(roomy()).toBe(true);
  });

  test('holds nothing with the setting off', async () => {
    await mount(false);
    frame.focus();
    keyboard(true);
    await resizeWindow(1280, 350);
    expect(roomy()).toBe(false);
  });
});
