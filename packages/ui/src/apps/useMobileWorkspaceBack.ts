import React from 'react';
import type { MobileWorkspaceTab } from '@/lib/mobileWorkspaceTabs';
import type { ContextZone } from '@/lib/workspace/zones';
import { resolveMobileWorkspaceBackIntent, resolveTopmostOpenContextZone } from './mobileWorkspaceNavigation';

export const useMobileWorkspaceBack = ({
  openZones: { right, left, bottom }, closeZone, workspaceOpen, workspaceTab, previewBackRef, closeWorkspace, sessionsSheetOpen, setSessionsSheetOpen,
}: {
  openZones: Record<ContextZone, boolean>;
  closeZone: (zone: ContextZone) => void;
  workspaceOpen: boolean;
  workspaceTab: MobileWorkspaceTab;
  previewBackRef: React.RefObject<(() => boolean) | null>;
  closeWorkspace: () => void;
  sessionsSheetOpen: boolean;
  setSessionsSheetOpen: (open: boolean) => void;
}): { workspaceLayerOpen: boolean; closeWorkspaceLayer: () => boolean } => {
  const topmostZone = resolveTopmostOpenContextZone({ right, left, bottom });
  const intent = resolveMobileWorkspaceBackIntent({ panelIsOpen: topmostZone !== null, workspaceOpen, sessionsSheetOpen });

  const closeWorkspaceLayer = React.useCallback(() => {
    if (intent === 'none') return false;
    if (intent === 'context-panel') {
      if (topmostZone) closeZone(topmostZone);
    } else if (intent === 'workspace-drawer') {
      if (workspaceTab !== 'preview' || !previewBackRef.current?.()) closeWorkspace();
    } else {
      setSessionsSheetOpen(false);
    }
    return true;
  }, [closeWorkspace, closeZone, intent, previewBackRef, setSessionsSheetOpen, topmostZone, workspaceTab]);

  return { workspaceLayerOpen: intent !== 'none', closeWorkspaceLayer };
};
