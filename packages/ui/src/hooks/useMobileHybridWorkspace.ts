import React from 'react';
import { WORK_STATUS_COLUMN_WIDTH } from '@/components/chat/work-status/useWorkStatusVisibility';
import { hasReceivedPages, useReceivedPagesStore } from '@/components/chat/sharePages/received/receivedPagesStore';
import { useRightSlotStore } from '@/components/layout/rightSlot';
import type { MobileChangesInitialDiff } from '@/hooks/useMobileChangesNavigation';
import { useEffectiveDirectory } from '@/hooks/useEffectiveDirectory';
import { useHybridTabletLayout } from '@/hooks/useHybridTabletLayout';
import { phoneGuestPanelModes } from '@/lib/guests/phone';
import { useGuestsStore } from '@/lib/guests/store';
import { useMobileChatInsets } from '@/lib/mobileChatInsets';
import { connectMobileWorkspaceOpener, shownMobileWorkspaceTabs, type MobileWorkspaceTab } from '@/lib/mobileWorkspaceTabs';
import { isPluginContextPanelMode } from '@/lib/surfaces/modes';
import { afterDelay } from '@/lib/timing/afterDelay';
import { getZoneView, isZoneShown, resolveZoneActiveTab } from '@/lib/workspace/zones';
import { normalizeContextPanelDirectoryKey, useUIStore } from '@/stores/useUIStore';
import { RAIL_WIDTH_PX, resolveHybridWorkspaceGeometry } from '@/apps/hybridWorkspaceGeometry';
import type { MobileChangesCommitRequest } from '@/apps/mobileChangesCommitRequest';
import {
  normalizeWorkspaceDrawerOpen,
  resolveTopmostOpenContextZone,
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

export function useMobileHybridWorkspace({
  direction,
  sidebarWidth,
  liveRightResizeWidth,
  legacyWorkspacePanelWidth,
  setWorkspaceOpen,
  setWorkspaceTab,
  setChangesRequest,
}: {
  direction: 'ltr' | 'rtl';
  sidebarWidth: number;
  liveRightResizeWidth: number;
  legacyWorkspacePanelWidth: number;
  setWorkspaceOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setWorkspaceTab: React.Dispatch<React.SetStateAction<MobileWorkspaceTab>>;
  setChangesRequest: React.Dispatch<React.SetStateAction<{ diff: MobileChangesInitialDiff } | { commit: MobileChangesCommitRequest } | null>>;
}) {
  const { isHybridTablet } = useHybridTabletLayout();
  React.useEffect(() => {
    setWorkspaceOpen((open) => normalizeWorkspaceDrawerOpen(open, isHybridTablet));
  }, [isHybridTablet, setWorkspaceOpen]);

  const effectiveDirectory = useEffectiveDirectory();
  const directoryKey = effectiveDirectory ? normalizeContextPanelDirectoryKey(effectiveDirectory) : '';
  const contextPanelState = useUIStore((state) => (directoryKey ? state.contextPanelByDirectory[directoryKey] : undefined));
  const contextSurfaceZones = useUIStore((state) => state.contextSurfaceZones);
  const workStatusReserved = useRightSlotStore((state) => state.workStatusReserved);
  const chatCovered = useRightSlotStore((state) => state.chatCovered);
  const contextEditorVisible = useUIStore((state) => state.contextEditorVisible);
  const contextEditorTreeVisible = useUIStore((state) => state.contextEditorTreeVisible);

  const rightZoneView = contextPanelState ? getZoneView(contextPanelState, 'right') : null;
  const activeContextTab = contextPanelState
    ? resolveZoneActiveTab(contextPanelState, contextSurfaceZones, 'right')
    : null;
  const panelIsOpen = isHybridTablet && Boolean(rightZoneView?.isOpen && activeContextTab);
  const leftPanelIsOpen = isHybridTablet && isZoneShown(contextPanelState, contextSurfaceZones, 'left');
  const bottomPanelIsOpen = isHybridTablet && isZoneShown(contextPanelState, contextSurfaceZones, 'bottom');
  const anyContextPanelIsOpen = panelIsOpen || leftPanelIsOpen || bottomPanelIsOpen;
  const hasOpenEditorFile = Boolean(contextPanelState?.tabs.some((tab) => tab.mode === 'file' && tab.targetPath));
  const showsContextEditor = hasOpenEditorFile && (contextEditorVisible || !contextEditorTreeVisible);
  const contextFileTreeOnly = activeContextTab?.mode === 'file' && !showsContextEditor;
  const isExpandedHybridPanel = panelIsOpen && Boolean(rightZoneView?.expanded && !contextFileTreeOnly);

  const [hybridPanelUnexpanding, setHybridPanelUnexpanding] = React.useState(false);
  const wasExpandedHybridPanelRef = React.useRef(isExpandedHybridPanel);
  React.useEffect(() => {
    if (!isHybridTablet || isExpandedHybridPanel) {
      setHybridPanelUnexpanding(false);
    } else if (wasExpandedHybridPanelRef.current) {
      setHybridPanelUnexpanding(true);
    }
    wasExpandedHybridPanelRef.current = isExpandedHybridPanel;
  }, [isExpandedHybridPanel, isHybridTablet]);
  React.useEffect(() => {
    if (!hybridPanelUnexpanding) return undefined;
    return afterDelay(350, () => setHybridPanelUnexpanding(false));
  }, [hybridPanelUnexpanding]);

  const viewportWidth = React.useSyncExternalStore(subscribeViewportWidth, readViewportWidth, () => 0);

  const hybridGeometry = resolveHybridWorkspaceGeometry({
    isHybridTablet,
    panelIsOpen,
    isExpanded: isExpandedHybridPanel,
    resizeWidth: liveRightResizeWidth,
    legacyWorkspacePanelWidth,
    viewportWidth,
    sidebarWidth,
    workStatusReserved,
    chatCovered,
    workStatusColumnWidth: WORK_STATUS_COLUMN_WIDTH,
  });

  const contextPanelEmbeddedWidth = isHybridTablet && (panelIsOpen || (workStatusReserved && !chatCovered))
    ? hybridGeometry.workspacePanelWidth
    : liveRightResizeWidth;

  React.useEffect(() => {
    const insetAtLogicalEnd = hybridGeometry.chatInsetEnd;
    useMobileChatInsets.setState({
      left: direction === 'rtl' ? insetAtLogicalEnd : sidebarWidth,
      right: direction === 'rtl' ? sidebarWidth : insetAtLogicalEnd,
    });
    return () => useMobileChatInsets.setState({ left: 0, right: 0 });
  }, [direction, hybridGeometry.chatInsetEnd, sidebarWidth]);

  const pinExpandedPanelToLeftResize = React.useCallback((aside: HTMLElement | null, liveWidth: number) => {
    if (!aside || !isExpandedHybridPanel) return;
    const nextWidth = Math.max(0, (globalThis.window?.innerWidth ?? 0) - liveWidth - RAIL_WIDTH_PX);
    aside.style.width = `${nextWidth}px`;
    aside.style.minWidth = `${nextWidth}px`;
    aside.style.maxWidth = `${nextWidth}px`;
    aside.style.setProperty('--oc-ipad-sidebar-width', `${nextWidth}px`);
  }, [isExpandedHybridPanel]);

  const openContextSurface = useUIStore((state) => state.openContextSurface);
  const openContextPanelTab = useUIStore((state) => state.openContextPanelTab);
  const openContextDiff = useUIStore((state) => state.openContextDiff);
  const closeContextZone = useUIStore((state) => state.closeContextZone);

  const openWorkspace = React.useCallback(() => {
    const intent = resolveWorkspaceOpenIntent({
      isHybridTablet,
      panelIsOpen,
      directoryKey,
      activeContextMode: activeContextTab?.mode,
    });
    if (intent.type === 'none') return;
    if (intent.type === 'context-panel') {
      openContextSurface(intent.directoryKey, intent.mode);
      return;
    }

    const { mobileWorkspaceTabOrder, mobileWorkspaceHiddenTabs } = useUIStore.getState();
    const extensions = phoneGuestPanelModes(useGuestsStore.getState().guests);
    const shown = shownMobileWorkspaceTabs(mobileWorkspaceTabOrder, mobileWorkspaceHiddenTabs, extensions);
    const pagesShown = hasReceivedPages(useReceivedPagesStore.getState());
    setWorkspaceTab((current) => (shown.some((id) => id === current) || (current === 'pages' && pagesShown) ? current : shown[0]));
    setWorkspaceOpen(true);
  }, [activeContextTab?.mode, directoryKey, isHybridTablet, openContextSurface, panelIsOpen, setWorkspaceOpen, setWorkspaceTab]);

  const openFilesSurface = React.useCallback(() => {
    if (isHybridTablet) {
      if (directoryKey) openContextPanelTab(directoryKey, { mode: 'file' });
      return;
    }
    setChangesRequest(null);
    setWorkspaceTab('files');
    setWorkspaceOpen(true);
  }, [directoryKey, isHybridTablet, openContextPanelTab, setChangesRequest, setWorkspaceOpen, setWorkspaceTab]);

  const openChangesSurface = React.useCallback((diff: MobileChangesInitialDiff | null = null) => {
    if (isHybridTablet) {
      if (directoryKey) {
        if (diff?.path) {
          openContextDiff(directoryKey, diff.path, diff.staged);
        } else {
          openContextPanelTab(directoryKey, { mode: 'diff' });
        }
      }
      return;
    }
    setChangesRequest(diff ? { diff } : null);
    setWorkspaceTab('changes');
    setWorkspaceOpen(true);
  }, [directoryKey, isHybridTablet, openContextDiff, openContextPanelTab, setChangesRequest, setWorkspaceOpen, setWorkspaceTab]);

  const closeHybridPanel = React.useCallback(() => {
    if (!directoryKey) return;
    if (panelIsOpen) closeContextZone(directoryKey, 'right');
    if (leftPanelIsOpen) closeContextZone(directoryKey, 'left');
    if (bottomPanelIsOpen) closeContextZone(directoryKey, 'bottom');
  }, [bottomPanelIsOpen, closeContextZone, directoryKey, leftPanelIsOpen, panelIsOpen]);

  const closeTopmostHybridPanel = React.useCallback(() => {
    if (!directoryKey) return;
    const zone = resolveTopmostOpenContextZone({
      right: panelIsOpen,
      left: leftPanelIsOpen,
      bottom: bottomPanelIsOpen,
    });
    if (zone) closeContextZone(directoryKey, zone);
  }, [bottomPanelIsOpen, closeContextZone, directoryKey, leftPanelIsOpen, panelIsOpen]);

  const hybridOpenerRef = React.useRef({ isHybridTablet, directoryKey });
  hybridOpenerRef.current = { isHybridTablet, directoryKey };
  React.useEffect(() => connectMobileWorkspaceOpener((request) => {
    useUIStore.getState().setOpenGuestPage(null);
    const { isHybridTablet: hybrid, directoryKey: dirKey } = hybridOpenerRef.current;
    if (hybrid) {
      if (!dirKey) return;
      if (request.tab === 'files') {
        openContextPanelTab(dirKey, { mode: 'file' });
      } else if (request.tab === 'changes') {
        if (request.commit) openContextSurface(dirKey, 'git');
        else openContextPanelTab(dirKey, { mode: 'diff' });
      } else if (request.tab === 'status') {
        openContextSurface(dirKey, 'git');
      } else if (
        request.tab === 'terminal'
        || request.tab === 'notes'
        || request.tab === 'pages'
        || isPluginContextPanelMode(request.tab)
      ) {
        openContextPanelTab(dirKey, { mode: request.tab });
      }
      return;
    }
    if (request.tab === 'changes' && request.commit) {
      setChangesRequest({ commit: { scope: 'commit', directory: request.commit.directory } });
    }
    setWorkspaceTab(request.tab);
    setWorkspaceOpen(true);
  }), [openContextPanelTab, openContextSurface, setChangesRequest, setWorkspaceOpen, setWorkspaceTab]);

  return {
    isHybridTablet,
    panelIsOpen,
    anyContextPanelIsOpen,
    isExpandedHybridPanel,
    hybridPanelUnexpanding,
    setHybridPanelUnexpanding,
    hybridGeometry,
    contextPanelEmbeddedWidth,
    pinExpandedPanelToLeftResize,
    openWorkspace,
    openFilesSurface,
    openChangesSurface,
    closeHybridPanel,
    closeTopmostHybridPanel,
  };
}
