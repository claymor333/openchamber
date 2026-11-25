import React, { act } from 'react';
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { createRoot, type Root } from 'react-dom/client';
import { Window } from 'happy-dom';
import type { MobileWorkspaceTab } from '@/lib/mobileWorkspaceTabs';
import type { MobileChangesCommitRequest } from '@/apps/mobileChangesCommitRequest';
import { CONTEXT_ZONES, isZoneShown } from '@/lib/workspace/zones';
import { getRuntimeKey } from '@/lib/runtime-switch';
import { opencodeClient } from '@/lib/opencode/client';
import { useUIStore } from '@/stores/useUIStore';
import { useDirectoryStore } from '@/stores/useDirectoryStore';
import { SyncRuntimeContext, type SyncRuntime } from '@/sync/sync-runtime-context';
import { ChildStoreManager } from '@/sync/child-store';
import { SessionMessageLoader } from '@/sync/session-message-loader';

const { openMobileWorkspace } = await import('@/lib/mobileWorkspaceTabs');
const { useMobileTabletWorkspace } = await import('./useMobileTabletWorkspace');

type WorkspaceState = {
  workspaceOpen: boolean;
  workspaceTab: MobileWorkspaceTab;
  pendingChangesCommit: MobileChangesCommitRequest | null;
  setWorkspaceTab: (tab: MobileWorkspaceTab) => void;
  handleMobileFileOpen: (path: string) => void;
};

const WorkspaceHarness: React.FC<{ onState: (state: WorkspaceState) => void }> = ({ onState }) => {
  const workspace = useMobileTabletWorkspace();
  onState(workspace);
  return null;
};

describe('useMobileTabletWorkspace viewport transitions', () => {
  let win: Window;
  let container: HTMLElement;
  let root: Root | null;
  let restoreGlobals: () => void;
  let workspace: WorkspaceState | null;
  let runtime: SyncRuntime;
  let pendingFrames: Map<number, FrameRequestCallback>;
  let nextFrameId: number;

  const render = async () => {
    await act(async () => root?.render(<SyncRuntimeContext.Provider value={runtime}>
      <WorkspaceHarness onState={(state) => { workspace = state; }} />
    </SyncRuntimeContext.Provider>));
  };

  const resizeTo = async (width: number, height: number) => {
    Object.defineProperty(win, 'innerWidth', { configurable: true, value: width });
    Object.defineProperty(win, 'innerHeight', { configurable: true, value: height });
    await act(async () => {
      win.dispatchEvent(new win.Event('resize'));
      const frames = [...pendingFrames.values()];
      pendingFrames.clear();
      for (const callback of frames) callback(0);
    });
  };

  beforeEach(() => {
    workspace = null;
    win = new Window({ url: 'http://localhost/?surface=mobile' });
    Object.defineProperty(win, 'innerWidth', { configurable: true, value: 1100 });
    Object.defineProperty(win, 'innerHeight', { configurable: true, value: 800 });
    pendingFrames = new Map();
    nextFrameId = 0;
    Object.defineProperty(win, 'requestAnimationFrame', {
      configurable: true,
      value: (callback: FrameRequestCallback) => {
        const id = ++nextFrameId;
        pendingFrames.set(id, callback);
        return id;
      },
    });
    Object.defineProperty(win, 'cancelAnimationFrame', {
      configurable: true,
      value: (id: number) => pendingFrames.delete(id),
    });
    const values = {
      window: win,
      document: win.document,
      navigator: win.navigator,
      location: win.location,
      Node: win.Node,
      Element: win.Element,
      HTMLElement: win.HTMLElement,
      Event: win.Event,
      MouseEvent: win.MouseEvent,
      requestAnimationFrame: win.requestAnimationFrame.bind(win),
      cancelAnimationFrame: win.cancelAnimationFrame.bind(win),
      getComputedStyle: win.getComputedStyle.bind(win),
      IS_REACT_ACT_ENVIRONMENT: true,
    };
    const previous = Object.keys(values).map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
    for (const [name, value] of Object.entries(values)) {
      Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    }
    restoreGlobals = () => {
      for (const [name, descriptor] of previous) {
        if (descriptor) Object.defineProperty(globalThis, name, descriptor);
        else Reflect.deleteProperty(globalThis, name);
      }
    };
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    useUIStore.setState({ contextPanelByDirectory: {}, contextSurfaceZones: {} });
    useDirectoryStore.setState({ currentDirectory: '/repo' });
    const childStores = new ChildStoreManager();
    const sdk = opencodeClient.getSdkClient();
    const runtimeKey = getRuntimeKey();
    runtime = {
      childStores,
      messageLoader: new SessionMessageLoader(childStores, { sdk: opencodeClient, runtimeKey }),
      runtimeKey,
      sdk,
      currentDirectory: { get: () => '/repo', subscribe: () => () => undefined },
    };
  });

  afterEach(async () => {
    if (root) await act(async () => root?.unmount());
    root = null;
    await win.happyDOM.close();
    restoreGlobals();
  });

  test('keeps a Changes commit request in the drawer when the viewport becomes roomy', async () => {
    await resizeTo(850, 800);
    await render();
    await act(async () => {
      openMobileWorkspace({ tab: 'changes', commit: { directory: '/repo' } });
    });

    await resizeTo(1100, 800);

    expect(workspace?.workspaceOpen).toBe(true);
    expect(workspace?.workspaceTab).toBe('changes');
    expect(workspace?.pendingChangesCommit).toEqual({ scope: 'commit', directory: '/repo' });
    expect(useUIStore.getState().contextPanelByDirectory['/repo']).toBeUndefined();
  });

  test('keeps an open drawer tab and request when narrowing closes shared context zones', async () => {
    await render();
    await act(async () => {
      openMobileWorkspace({ tab: 'changes', commit: { directory: '/repo' } });
      useUIStore.getState().openContextSurface('/repo', 'git');
      useUIStore.getState().openContextSurface('/repo', 'terminal');
    });

    await resizeTo(850, 800);

    const store = useUIStore.getState();
    const panel = store.contextPanelByDirectory['/repo'];
    expect(workspace?.workspaceOpen).toBe(true);
    expect(workspace?.workspaceTab).toBe('changes');
    expect(workspace?.pendingChangesCommit).toEqual({ scope: 'commit', directory: '/repo' });
    expect(panel.tabs.map((tab) => tab.mode)).toEqual(['git', 'terminal']);
    expect(CONTEXT_ZONES.some((zone) => isZoneShown(panel, store.contextSurfaceZones, zone))).toBe(false);
  });

  test('hands Files to the context panel when a pending Changes request is on another tab', async () => {
    await resizeTo(850, 800);
    await render();
    await act(async () => {
      openMobileWorkspace({ tab: 'changes', commit: { directory: '/repo' } });
    });
    await act(async () => {
      workspace?.setWorkspaceTab('files');
      workspace?.handleMobileFileOpen('/repo/src/app.ts');
    });

    await resizeTo(1100, 800);

    const store = useUIStore.getState();
    const panel = store.contextPanelByDirectory['/repo'];
    const fileTab = panel?.tabs.find((tab) => tab.mode === 'file');
    expect(workspace?.workspaceOpen).toBe(false);
    expect(workspace?.workspaceTab).toBe('files');
    expect(workspace?.pendingChangesCommit).toEqual({ scope: 'commit', directory: '/repo' });
    expect(fileTab?.targetPath).toBe('/repo/src/app.ts');
    expect(CONTEXT_ZONES.some((zone) => isZoneShown(panel, store.contextSurfaceZones, zone))).toBe(true);
  });
});
