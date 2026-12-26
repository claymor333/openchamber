import React from 'react';
import type { MobileWorkspaceTab } from '@/lib/mobileWorkspaceTabs';
import type { ContextZone } from '@/lib/workspace/zones';
import { useHybridTabletLayout } from '@/hooks/useHybridTabletLayout';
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

export const useMobileShellBack = ({ isExpandedHybridPanel, ...layers }: Parameters<typeof useMobileWorkspaceBack>[0] & { isExpandedHybridPanel: boolean }) => {
  const { isHybridTablet } = useHybridTabletLayout();
  const runOverviewIsOpen = useUIStore((state) => isHybridTablet && state.runOverviewKey !== null);
  const { workspaceLayerOpen, closeWorkspaceLayer } = useMobileWorkspaceBack(layers);
  const closeShellLayer = React.useCallback(() => {
    if (!runOverviewIsOpen || isExpandedHybridPanel) return closeWorkspaceLayer();
    useUIStore.getState().setRunOverviewKey(null);
    return true;
  }, [closeWorkspaceLayer, isExpandedHybridPanel, runOverviewIsOpen]);
  return { workspaceLayerOpen: runOverviewIsOpen || workspaceLayerOpen, closeWorkspaceLayer: closeShellLayer };
};
