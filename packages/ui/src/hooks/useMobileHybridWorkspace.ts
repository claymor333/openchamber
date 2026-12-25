import React from 'react';
import { WORK_STATUS_COLUMN_WIDTH } from '@/components/chat/work-status/useWorkStatusVisibility';
import { setChatCovered, useRightSlotStore } from '@/components/layout/rightSlot';
import type { MobileChangesInitialDiff } from '@/hooks/useMobileChangesNavigation';
import { useEffectiveDirectory } from '@/hooks/useEffectiveDirectory';
import { useGuestTabsInScope } from '@/hooks/useGuestSurfaces';
import { useHybridTabletLayout } from '@/hooks/useHybridTabletLayout';
import { useOpenUntilSettled } from '@/hooks/useOpenUntilSettled';
import { usePanelLimitBesideWorkStatus } from '@/hooks/usePanelLimitBesideWorkStatus';
import { isCommentLocationFor } from '@/lib/commentLocation';
import { holdTabletLayoutForFrames } from '@/lib/device';
import { runAfterGuestPageLeave } from '@/lib/guests/page-dirty';
import { useMobileChatInsets } from '@/lib/mobileChatInsets';
import { connectMobileWorkspaceOpener, type MobileWorkspaceRequest, type MobileWorkspaceTab } from '@/lib/mobileWorkspaceTabs';
import type { ContextPanelMode } from '@/lib/surfaces/modes';
import { canZoneExpand, isZoneShown, railDockOf, resolveZoneActiveTab, shownContextModes, type ContextZone } from '@/lib/workspace/zones';
import { normalizeContextPanelDirectoryKey, useUIStore } from '@/stores/useUIStore';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { RAIL_WIDTH_PX, resolveHybridWorkspaceGeometry } from '@/apps/hybridWorkspaceGeometry';
import type { MobileChangesCommitRequest } from '@/apps/mobileChangesCommitRequest';
import {
  contextModeForWorkspaceTab,
  normalizeWorkspaceDrawerOpen,
  resolveWorkspaceOpenIntent,
} from '@/apps/mobileWorkspaceNavigation';

const subscribeViewportWidth = (onStoreChange: () => void): (() => void) => {
  const browserWindow = globalThis.window;
  if (!browserWindow) return () => {};
  browserWindow.addEventListener('resize', onStoreChange);
  browserWindow.addEventListener('orientationchange', onStoreChange);
  return () => {
    browserWindow.removeEventListener('resize', onStoreChange);
    browserWindow.removeEventListener('orientationchange', onStoreChange);
  };
};

const readViewportWidth = (): number => globalThis.window?.innerWidth ?? 0;

const showContextSurface = (directoryKey: string, mode: ContextPanelMode): void => {
  const state = useUIStore.getState();
  if (shownContextModes(state.contextPanelByDirectory[directoryKey], state.contextSurfaceZones).has(mode)) return;
  state.openContextSurface(directoryKey, mode);
};

const showWorkspaceRequest = (directoryKey: string, request: MobileWorkspaceRequest): void => {
  const state = useUIStore.getState();
  if (request.tab === 'status') {
    state.setWorkStatusPanelEnabled(true);
  } else if (request.tab === 'changes') {
    if (request.commit) state.openContextPanelTab(directoryKey, { mode: 'diff', diffScope: 'commit' });
    else showContextSurface(directoryKey, 'git');
  } else {
    showContextSurface(directoryKey, contextModeForWorkspaceTab(request.tab));
  }
};

const showChanges = (directoryKey: string, diff: MobileChangesInitialDiff | null): void => {
  const state = useUIStore.getState();
  if (diff?.scope === 'turn') {
    state.setPendingTurnDiffFile({
      file: diff.path, sessionId: diff.sessionId ?? null, turnId: diff.turnId, panelSessionId: useSessionUIStore.getState().currentSessionId,
    });
    state.openContextDiff(diff.directory ?? directoryKey, diff.path, false, 'turn');
  } else if (diff?.path) {
    state.openContextDiff(directoryKey, diff.path, diff.staged);
  } else if (state.pendingCommentLocation && isCommentLocationFor(state.pendingCommentLocation, directoryKey)) {
    state.openCommentLocation(state.pendingCommentLocation);
  } else {
    state.openContextPanelTab(directoryKey, { mode: 'diff' });
  }
};

export function useMobileHybridWorkspace({
  direction,
  sidebarWidth,
  resize: { width: resizeWidth, limitRef: resizeLimitRef },
  legacyWorkspacePanelWidth,
  runOverviewOpen,
  openDrawer,
  closeGuestPage,
  closeSurface,
  setWorkspaceOpen,
  setWorkspaceTab,
  setChangesRequest,
}: {
  direction: 'ltr' | 'rtl';
  sidebarWidth: number;
  resize: { width: number; limitRef: React.RefObject<number> };
  legacyWorkspacePanelWidth: number;
  runOverviewOpen: boolean;
  openDrawer: () => void;
  closeGuestPage: () => void;
  closeSurface: () => void;
  setWorkspaceOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setWorkspaceTab: React.Dispatch<React.SetStateAction<MobileWorkspaceTab>>;
  setChangesRequest: React.Dispatch<React.SetStateAction<{ diff: MobileChangesInitialDiff } | { commit: MobileChangesCommitRequest } | null>>;
}) {
  const { isHybridTablet } = useHybridTabletLayout();
  React.useEffect(() => (isHybridTablet ? holdTabletLayoutForFrames() : undefined), [isHybridTablet]);
  React.useEffect(() => {
    setWorkspaceOpen((open) => normalizeWorkspaceDrawerOpen(open, isHybridTablet));
  }, [isHybridTablet, setWorkspaceOpen]);

  const effectiveDirectory = useEffectiveDirectory();
  const directoryKey = effectiveDirectory ? normalizeContextPanelDirectoryKey(effectiveDirectory) : '';
  const contextPanelState = useGuestTabsInScope(useUIStore((state) => (directoryKey ? state.contextPanelByDirectory[directoryKey] : undefined)));
  const contextSurfaceZones = useUIStore((state) => state.contextSurfaceZones);
  const rightZoneExpands = useUIStore((state) => state.expandedContextZone === 'right' && canZoneExpand(contextPanelState, state, 'right'));
  const workStatusReserved = useRightSlotStore((state) => state.workStatusReserved);
  const workStatusBesidePanel = useRightSlotStore((state) => state.workStatusBesidePanel);
  const railDock = railDockOf(contextSurfaceZones);
  const railWidth = railDock === 'bottom' ? 0 : RAIL_WIDTH_PX;

  const panelIsOpen = isHybridTablet && isZoneShown(contextPanelState, contextSurfaceZones, 'right');
  const leftPanelIsOpen = isHybridTablet && isZoneShown(contextPanelState, contextSurfaceZones, 'left');
  const bottomPanelIsOpen = isHybridTablet && isZoneShown(contextPanelState, contextSurfaceZones, 'bottom');
  const isExpandedHybridPanel = panelIsOpen && rightZoneExpands;
  const panelHeldOverChat = useOpenUntilSettled(isExpandedHybridPanel);
  const panelCoversChat = isHybridTablet && panelHeldOverChat;

  const chatCovered = isHybridTablet && runOverviewOpen;
  React.useLayoutEffect(() => {
    setChatCovered(chatCovered);
    return () => setChatCovered(false);
  }, [chatCovered]);

  const statusCardIsOpen = useUIStore((state) => (
    isHybridTablet && !chatCovered && !isExpandedHybridPanel
    && state.workStatusPanelEnabled && !state.workStatusPanelFits && state.workStatusOverlayOpen
  ));

  const viewportWidth = React.useSyncExternalStore(subscribeViewportWidth, readViewportWidth, () => 0);
  const workStatusShown = workStatusReserved && !chatCovered && (!panelIsOpen || workStatusBesidePanel);
  const { chatAreaRef, panelLimit } = usePanelLimitBesideWorkStatus(panelIsOpen && !isExpandedHybridPanel && workStatusShown);
  resizeLimitRef.current = panelLimit;
  const { workspacePanelWidth, chatInsetEnd } = resolveHybridWorkspaceGeometry({
    isHybridTablet,
    panelIsOpen,
    isExpanded: isExpandedHybridPanel,
    resizeWidth: Math.min(resizeWidth, panelLimit),
    legacyWorkspacePanelWidth,
    viewportWidth,
    sidebarWidth,
    railWidth,
    workStatusWidth: workStatusShown ? WORK_STATUS_COLUMN_WIDTH : 0,
  });

  React.useEffect(() => {
    const mirrored = isHybridTablet && direction === 'rtl';
    useMobileChatInsets.setState({
      left: mirrored ? chatInsetEnd : sidebarWidth,
      right: mirrored ? sidebarWidth : chatInsetEnd,
    });
    return () => useMobileChatInsets.setState({ left: 0, right: 0 });
  }, [chatInsetEnd, direction, isHybridTablet, sidebarWidth]);

  const expandedWidthBesideSidebar = React.useCallback((liveSidebarWidth: number): number | null => (
    isExpandedHybridPanel ? Math.max(0, readViewportWidth() - liveSidebarWidth - railWidth) : null
  ), [isExpandedHybridPanel, railWidth]);

  const openContextSurface = useUIStore((state) => state.openContextSurface);
  const closeContextZone = useUIStore((state) => state.closeContextZone);

  const dockIsCovered = railDock === 'bottom' && chatCovered;
  const dockedPanelIsOpen = railDock === 'bottom' ? bottomPanelIsOpen : panelIsOpen;
  const dockedTab = contextPanelState ? resolveZoneActiveTab(contextPanelState, contextSurfaceZones, railDock) : null;
  const dockedMode = dockedTab?.mode;
  const dockedTabId = dockedTab?.id;
  const openWorkspace = React.useCallback(() => {
    if (isHybridTablet && dockIsCovered) useUIStore.getState().setRunOverviewKey(null);
    const intent = resolveWorkspaceOpenIntent({
      isHybridTablet,
      panelIsOpen: dockedPanelIsOpen,
      directoryKey,
      activeContextMode: dockedMode,
    });
    if (intent.type === 'drawer') openDrawer();
    else if (intent.type === 'context-panel') openContextSurface(intent.directoryKey, intent.mode);
  }, [directoryKey, dockIsCovered, dockedMode, dockedPanelIsOpen, isHybridTablet, openContextSurface, openDrawer]);

  const toggleWorkspace = React.useCallback(() => {
    if (!isHybridTablet) {
      openDrawer();
      return;
    }
    if (!directoryKey) return;
    const state = useUIStore.getState();
    if (dockIsCovered) state.setRunOverviewKey(null);
    if (!dockedPanelIsOpen) {
      if (dockedTabId) state.setActiveContextPanelTab(directoryKey, dockedTabId);
      else state.openContextSurface(directoryKey, 'git');
    } else if (!dockIsCovered) state.closeContextZone(directoryKey, railDock);
  }, [directoryKey, dockIsCovered, dockedPanelIsOpen, dockedTabId, isHybridTablet, openDrawer, railDock]);

  const openFilesSurface = React.useCallback(() => {
    if (isHybridTablet) {
      if (directoryKey) showContextSurface(directoryKey, 'file');
      return;
    }
    setChangesRequest(null);
    setWorkspaceTab('files');
    setWorkspaceOpen(true);
  }, [directoryKey, isHybridTablet, setChangesRequest, setWorkspaceOpen, setWorkspaceTab]);

  const openChangesSurface = React.useCallback((diff: MobileChangesInitialDiff | null = null) => {
    if (isHybridTablet) {
      if (directoryKey) showChanges(directoryKey, diff);
      return;
    }
    setChangesRequest(diff ? { diff } : null);
    setWorkspaceTab('changes');
    setWorkspaceOpen(true);
  }, [directoryKey, isHybridTablet, setChangesRequest, setWorkspaceOpen, setWorkspaceTab]);

  const showWorkspaceTab = React.useCallback((tab: MobileWorkspaceTab) => {
    if (isHybridTablet) {
      if (directoryKey) showWorkspaceRequest(directoryKey, { tab });
      return;
    }
    setWorkspaceTab(tab);
    setWorkspaceOpen(true);
  }, [directoryKey, isHybridTablet, setWorkspaceOpen, setWorkspaceTab]);

  const closeHybridPanel = React.useCallback(() => {
    if (!directoryKey) return;
    if (panelIsOpen) closeContextZone(directoryKey, 'right');
    if (leftPanelIsOpen) closeContextZone(directoryKey, 'left');
    if (bottomPanelIsOpen) closeContextZone(directoryKey, 'bottom');
  }, [bottomPanelIsOpen, closeContextZone, directoryKey, leftPanelIsOpen, panelIsOpen]);

  const closeHybridZone = React.useCallback((zone: ContextZone) => {
    if (directoryKey) closeContextZone(directoryKey, zone);
  }, [closeContextZone, directoryKey]);

  const hybridOpenerRef = React.useRef({ isHybridTablet, directoryKey });
  hybridOpenerRef.current = { isHybridTablet, directoryKey };
  React.useEffect(() => {
    let mounted = true;
    const disconnect = connectMobileWorkspaceOpener((request, revalidate) => runAfterGuestPageLeave(() => {
      if (!mounted) return false;
      closeGuestPage();
      if (request.tab !== 'changes' && request.closeSurface) closeSurface();
      const { isHybridTablet: hybrid, directoryKey: hybridDirectoryKey } = hybridOpenerRef.current;
      if (hybrid) {
        if (!hybridDirectoryKey) return false;
        showWorkspaceRequest(hybridDirectoryKey, request);
        return true;
      }
      if (request.tab === 'changes' && request.commit) setChangesRequest({ commit: { scope: 'commit', directory: request.commit.directory } });
      setWorkspaceTab(request.tab);
      setWorkspaceOpen(true);
      return true;
    }, revalidate));
    return () => {
      mounted = false;
      disconnect();
    };
  }, [closeGuestPage, closeSurface, setChangesRequest, setWorkspaceOpen, setWorkspaceTab]);

  return {
    isHybridTablet,
    railDock,
    panelIsOpen,
    leftPanelIsOpen,
    bottomPanelIsOpen,
    isExpandedHybridPanel,
    statusCardIsOpen,
    panelCoversChat,
    chatCovered,
    workspacePanelWidth,
    chatAreaRef,
    expandedWidthBesideSidebar,
    dockedPanelIsOpen: dockedPanelIsOpen && !dockIsCovered,
    openWorkspace,
    toggleWorkspace,
    openFilesSurface,
    openChangesSurface,
    showWorkspaceTab,
    closeHybridPanel,
    closeHybridZone,
  };
}
