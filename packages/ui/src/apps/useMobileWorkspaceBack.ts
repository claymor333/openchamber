import React from 'react';
import type { MobileWorkspaceTab } from '@/lib/mobileWorkspaceTabs';
import type { ContextZone } from '@/lib/workspace/zones';
import { useUIStore } from '@/stores/useUIStore';
import { resolveMobileWorkspaceBackIntent, resolveTopmostOpenContextZone } from './mobileWorkspaceNavigation';

export const useMobileWorkspaceBack = ({
  statusCardIsOpen, openZones: { right, left, bottom }, closeZone, workspaceOpen, workspaceTab, previewBackRef, closeWorkspace, sessionsSheetOpen, setSessionsSheetOpen,
}: {
  statusCardIsOpen: boolean;
  openZones: Record<ContextZone, boolean>;
  closeZone: (zone: ContextZone) => void;
  workspaceOpen: boolean;
  workspaceTab: MobileWorkspaceTab;
  previewBackRef: React.RefObject<(() => boolean) | null>;
  closeWorkspace: () => void;
  sessionsSheetOpen: boolean;
  setSessionsSheetOpen: (open: boolean) => void;
}) => {
  const topmostZone = resolveTopmostOpenContextZone({ right, left, bottom });
  const intent = resolveMobileWorkspaceBackIntent({ panelIsOpen: topmostZone !== null, workspaceOpen, sessionsSheetOpen });

  const closeWorkspaceLayer = React.useCallback(() => {
    if (statusCardIsOpen) {
      useUIStore.getState().setWorkStatusOverlayOpen(false);
      return true;
    }
    if (intent === 'none') return false;
    if (intent === 'context-panel') {
      if (topmostZone) closeZone(topmostZone);
    } else if (intent === 'workspace-drawer') {
      if (workspaceTab !== 'preview' || !previewBackRef.current?.()) closeWorkspace();
    } else {
      setSessionsSheetOpen(false);
    }
    return true;
  }, [closeWorkspace, closeZone, intent, previewBackRef, setSessionsSheetOpen, statusCardIsOpen, topmostZone, workspaceTab]);

  return { workspaceLayerOpen: statusCardIsOpen || intent !== 'none', closeWorkspaceLayer };
};
