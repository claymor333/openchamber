import React from 'react';

import type { MobileChangesInitialDiff } from '@/hooks/useMobileChangesNavigation';
import { closeAllBackLayers } from '@/lib/mobileBackLayers';
import type { MobileWorkspaceTab } from '@/lib/mobileWorkspaceTabs';
import { resolveSettingsSlug } from '@/lib/settings/metadata';
import { useUIStore } from '@/stores/useUIStore';

import { clearSidebarFocus, focusSidebarSection } from '@/components/session/sidebar/sections/sectionActions';

import { useDeepLinkHandlers } from './deepLinkNavigation';
import type { SessionsFilter } from './deepLinks';
import { resolveMobileOpenViewIntent, type MobileOpenViewTarget } from './mobileWorkspaceNavigation';

type MobileShell = {
  isTabletLayout: boolean;
  workspaceAsPanel: boolean;
  isHybridTablet: boolean;
  setSidebarOpen: (open: boolean) => void;
  setSessionsSheetOpen: (open: boolean) => void;
  showWorkspaceTab: (tab: MobileWorkspaceTab) => void;
  setOpenReceivedPage: (page: null) => void;
  openSurface: (surface: 'instances' | 'update') => void;
  openFilesSurface: () => void;
  openChangesSurface: (diff: MobileChangesInitialDiff | null) => void;
  openSettingsSurface: (stage: 'nav' | 'page-content') => void;
  closeSurface: () => void;
  closeGuestPage: () => void;
  closeWorkspace: () => void;
  closeHybridPanel: () => void;
};

export function useMobileDeepLinkHandlers({
  isTabletLayout, workspaceAsPanel, isHybridTablet, setSidebarOpen, setSessionsSheetOpen, showWorkspaceTab, setOpenReceivedPage,
  openSurface, openFilesSurface, openChangesSurface, openSettingsSurface, closeSurface, closeGuestPage, closeWorkspace, closeHybridPanel,
}: MobileShell): () => void {
  const uncover = React.useCallback((target: 'page' | 'workspace') => {
    closeAllBackLayers();
    setOpenReceivedPage(null);
    closeSurface();
    if (target === 'page') closeWorkspace();
    setSessionsSheetOpen(false);
    useUIStore.getState().setRunOverviewKey(null);
  }, [closeSurface, closeWorkspace, setOpenReceivedPage, setSessionsSheetOpen]);
  const handlers = React.useMemo(
    () => ({
      uncover,
      showChat: () => {
        uncover('page');
        closeGuestPage();
        closeHybridPanel();
      },
      openSessions: (filter?: SessionsFilter) => {
        if (filter === 'attention') {
          if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
          focusSidebarSection(filter);
          closeAllBackLayers();
          setOpenReceivedPage(null);
          closeSurface();
          closeGuestPage();
          if (!workspaceAsPanel) closeWorkspace();
        } else clearSidebarFocus();
        if (isTabletLayout) setSidebarOpen(true);
        else setSessionsSheetOpen(true);
      },
      openView: (target: MobileOpenViewTarget) => {
        closeAllBackLayers();
        const intent = resolveMobileOpenViewIntent(target, isHybridTablet);
        if (intent.type === 'files') {
          openFilesSurface();
        } else if (intent.type === 'workspace-mcp') {
          showWorkspaceTab('status');
        } else if (intent.type === 'settings-mcp') {
          useUIStore.getState().setSettingsPage('mcp');
          openSettingsSurface('page-content');
        } else {
          openSurface(intent.surface);
        }
      },
      openChanges: ({ path, staged }: { path?: string; staged?: boolean } = {}) => {
        closeAllBackLayers();
        openChangesSurface(path ? { path, staged: staged === true } : null);
      },
      openSettings: (section?: string) => {
        closeAllBackLayers();
        if (section) useUIStore.getState().setSettingsPage(resolveSettingsSlug(section));
        openSettingsSurface(section ? 'page-content' : 'nav');
      },
      openPages: () => {
        closeAllBackLayers();
        setOpenReceivedPage(null);
        closeSurface();
        closeGuestPage();
        showWorkspaceTab('pages');
      },
    }),
    [
      closeGuestPage, closeHybridPanel, closeSurface, closeWorkspace, isHybridTablet, isTabletLayout, openChangesSurface, openFilesSurface, openSettingsSurface,
      openSurface, setOpenReceivedPage, setSessionsSheetOpen, setSidebarOpen, showWorkspaceTab, uncover, workspaceAsPanel,
    ],
  );
  useDeepLinkHandlers(handlers);
  return handlers.showChat;
}
