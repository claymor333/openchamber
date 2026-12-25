import { computeIsHybridTablet, useHybridTabletLayout } from '@/hooks/useHybridTabletLayout';
import { isVSCodeRuntime } from '@/lib/desktop';
import { isMobileSurfaceRuntime } from '@/lib/runtimeSurface';
import { getTabletLayoutSnapshot } from '@/lib/tabletLayoutStore';
import { useUIStore } from '@/stores/useUIStore';

const canShowSessionTabs = (sessionTabsEnabled: boolean, isHybridTablet: boolean): boolean =>
  sessionTabsEnabled && !isVSCodeRuntime() && (isHybridTablet || !isMobileSurfaceRuntime());

export function useSessionTabsShown(): boolean {
  const { isHybridTablet } = useHybridTabletLayout();
  const sessionTabsEnabled = useUIStore((state) => state.sessionTabsEnabled);
  return canShowSessionTabs(sessionTabsEnabled, isHybridTablet);
}

export const areSessionTabsShown = (): boolean => {
  const { enabled, roomyForPanels } = getTabletLayoutSnapshot();
  const { sessionTabsEnabled, hybridTabletUIEnabled } = useUIStore.getState();
  return canShowSessionTabs(sessionTabsEnabled, computeIsHybridTablet(isMobileSurfaceRuntime(), hybridTabletUIEnabled, enabled, roomyForPanels));
};
