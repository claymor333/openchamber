import React from 'react';
import { normalizeContextPanelDirectoryKey } from '@/stores/useUIStore';
import { watchZoneFit, type SidebarFoldReason, type ZoneFitSidebar } from '@/components/layout/zoneFitWatch';
import { useEffectiveDirectory } from './useEffectiveDirectory';

export function useZoneFitArbiter(sidebar: ZoneFitSidebar | undefined, enabled: boolean) {
  const effectiveDirectory = useEffectiveDirectory();
  const directoryKey = effectiveDirectory ? normalizeContextPanelDirectoryKey(effectiveDirectory) : '';
  const folded = React.useRef<SidebarFoldReason | null>(null);
  React.useEffect(() => {
    if (!enabled || !directoryKey) return undefined;
    return watchZoneFit({ directoryKey, folded, readRowWidth: () => document.querySelector<HTMLElement>('[data-workspace-row]')?.clientWidth, sidebar });
  }, [directoryKey, enabled, sidebar]);
  React.useEffect(() => {
    if (enabled || !sidebar) return undefined;
    return sidebar.subscribeToUserChanges(() => { folded.current = null; });
  }, [enabled, sidebar]);
}
