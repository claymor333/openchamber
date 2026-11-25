import React from 'react';
import { readTabletLayout, useTabletLayout } from '@/lib/device';
import { getRuntimeKey } from '@/lib/runtime-switch';
import { connectMobileWorkspaceOpener, shownMobileWorkspaceTabs, type MobileWorkspaceTab } from '@/lib/mobileWorkspaceTabs';
import { phoneGuestPanelModes } from '@/lib/guests/phone';
import { useGuestsStore } from '@/lib/guests/store';
import { useUIStore } from '@/stores/useUIStore';
import { normalizeContextPanelDirectoryKey } from '@/stores/useUIStore';
import { CONTEXT_ZONES, isZoneShown } from '@/lib/workspace/zones';
import { hasReceivedPages, useReceivedPagesStore } from '@/components/chat/sharePages/received/receivedPagesStore';
import { closeAllContextZones, mobileWorkspaceForOpenContext, openMobileWorkspaceInContext } from '@/apps/mobileTabletContext';
import type { MobileChangesCommitRequest } from '@/apps/mobileChangesCommitRequest';
import { useEffectiveDirectory } from './useEffectiveDirectory';
import type { MobileChangesInitialDiff, MobileChangesNavigation } from './useMobileChangesNavigation';

export function useMobileTabletWorkspace() {
  const effectiveDirectory = useEffectiveDirectory();
  const { enabled: isTabletLayout, roomyForPanels, roomyForOnePanel } = useTabletLayout();
  const hybridContextEnabled = roomyForPanels;
  const hybridState = React.useRef({ enabled: false, directory: '' });
  hybridState.current = { enabled: hybridContextEnabled, directory: effectiveDirectory ?? '' };
  const openHybridTab = React.useCallback((tab: MobileWorkspaceTab, diff?: MobileChangesInitialDiff | null) => {
    const { enabled, directory } = hybridState.current;
    if (!enabled || !directory || (tab === 'changes' && diff?.scope === 'turn')) return false;
    return openMobileWorkspaceInContext(directory, tab, tab === 'changes' ? diff ?? null : null, phoneGuestPanelModes(useGuestsStore.getState().guests));
  }, []);
  const [workspaceOpen, setWorkspaceOpen] = React.useState(false);
  const [workspaceTab, setWorkspaceTab] = React.useState<MobileWorkspaceTab>(() => {
    const { mobileWorkspaceTabOrder, mobileWorkspaceHiddenTabs } = useUIStore.getState();
    return shownMobileWorkspaceTabs(mobileWorkspaceTabOrder, mobileWorkspaceHiddenTabs)[0];
  });
  const openWorkspace = React.useCallback(() => {
    const { mobileWorkspaceTabOrder, mobileWorkspaceHiddenTabs } = useUIStore.getState();
    const shown = shownMobileWorkspaceTabs(mobileWorkspaceTabOrder, mobileWorkspaceHiddenTabs, phoneGuestPanelModes(useGuestsStore.getState().guests));
    const pagesShown = hasReceivedPages(useReceivedPagesStore.getState());
    const selected = shown.some((id) => id === workspaceTab) || (workspaceTab === 'pages' && pagesShown) ? workspaceTab : shown[0];
    setWorkspaceTab(selected);
    if (!openHybridTab(selected)) setWorkspaceOpen(true);
  }, [openHybridTab, workspaceTab]);
  const hybridZoneOpen = useUIStore((state) => {
    if (!hybridContextEnabled || !effectiveDirectory) return false;
    const panel = state.contextPanelByDirectory[normalizeContextPanelDirectoryKey(effectiveDirectory)];
    return CONTEXT_ZONES.some((zone) => isZoneShown(panel, state.contextSurfaceZones, zone));
  });
  const [changesRequest, setChangesRequest] = React.useState<{ diff: MobileChangesInitialDiff } | { commit: MobileChangesCommitRequest } | null>(null);
  const pendingChangesDiff = changesRequest && 'diff' in changesRequest ? changesRequest.diff : null;
  const pendingChangesCommit = changesRequest && 'commit' in changesRequest ? changesRequest.commit : null;
  React.useEffect(() => connectMobileWorkspaceOpener((request) => {
    useUIStore.getState().setOpenGuestPage(null);
    const commitRequest = request.tab === 'changes' ? request.commit : undefined;
    if (commitRequest) setChangesRequest({ commit: { scope: 'commit', directory: commitRequest.directory } });
    setWorkspaceTab(request.tab);
    if (!commitRequest && openHybridTab(request.tab)) return;
    setWorkspaceOpen(true);
  }), [openHybridTab]);
  const [retainTabletContext, setRetainTabletContext] = React.useState(() => readTabletLayout().enabled);
  React.useEffect(() => {
    if (isTabletLayout) setRetainTabletContext(true);
  }, [isTabletLayout]);
  const [mobileFileEditorHost, setMobileFileEditorHost] = React.useState<HTMLDivElement | null>(null);
  const [mobileFileTarget, setMobileFileTarget] = React.useState<{ path: string; directory: string; runtimeKey: string } | null>(null);
  const handleMobileFileChange = React.useCallback((path: string | null) => {
    setMobileFileTarget(path && effectiveDirectory ? { path, directory: effectiveDirectory, runtimeKey: getRuntimeKey() } : null);
  }, [effectiveDirectory]);
  const handleMobileFileOpen = React.useCallback((path: string) => {
    if (effectiveDirectory) setMobileFileTarget({ path, directory: effectiveDirectory, runtimeKey: getRuntimeKey() });
  }, [effectiveDirectory]);
  const [mobileChangesNavigation, setMobileChangesNavigation] = React.useState<MobileChangesNavigation | null>(null);
  const previousHybrid = React.useRef(hybridContextEnabled);
  React.useEffect(() => {
    const wasHybrid = previousHybrid.current;
    previousHybrid.current = hybridContextEnabled;
    if (wasHybrid === hybridContextEnabled || !effectiveDirectory) return;
    const store = useUIStore.getState();
    if (hybridContextEnabled) {
      if (!workspaceOpen || (workspaceTab === 'changes' && pendingChangesCommit)) return;
      if (workspaceTab === 'files' && mobileFileTarget?.directory === effectiveDirectory && mobileFileTarget.runtimeKey === getRuntimeKey()) {
        store.openContextFile(effectiveDirectory, mobileFileTarget.path);
      }
      const drawerDiff = mobileChangesNavigation?.runtimeKey === getRuntimeKey() && mobileChangesNavigation.directory === effectiveDirectory
        ? mobileChangesNavigation.diff : pendingChangesDiff;
      if (openHybridTab(workspaceTab, drawerDiff)) setWorkspaceOpen(false);
      return;
    }
    const fallback = mobileWorkspaceForOpenContext(effectiveDirectory, phoneGuestPanelModes(useGuestsStore.getState().guests));
    closeAllContextZones(effectiveDirectory);
    if (workspaceOpen || !fallback) return;
    setWorkspaceTab(fallback.tab);
    if (fallback.filePath) store.setPendingFileFocusPath(fallback.filePath);
    if (fallback.tab === 'changes') setChangesRequest(fallback.diff ? { diff: fallback.diff } : null);
    setWorkspaceOpen(true);
  }, [effectiveDirectory, hybridContextEnabled, mobileChangesNavigation, mobileFileTarget, openHybridTab, pendingChangesCommit, pendingChangesDiff, workspaceOpen, workspaceTab]);
  return {
    effectiveDirectory, isTabletLayout, roomyForPanels, roomyForOnePanel, hybridContextEnabled,
    openHybridTab, openWorkspace, hybridZoneOpen, workspaceOpen, setWorkspaceOpen, workspaceTab, setWorkspaceTab,
    setChangesRequest, pendingChangesDiff, pendingChangesCommit, retainTabletContext,
    mobileFileEditorHost, setMobileFileEditorHost, mobileFileTarget, handleMobileFileChange,
    handleMobileFileOpen, handleMobileChangesNavigation: setMobileChangesNavigation,
  };
}
