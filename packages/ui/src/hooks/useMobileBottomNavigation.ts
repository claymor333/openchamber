import { useHybridTabletLayout } from '@/hooks/useHybridTabletLayout';
import { isMobileSurfaceRuntime } from '@/lib/runtimeSurface';
import { useUIStore } from '@/stores/useUIStore';

export function useMobileBottomNavigation(): boolean {
  const { isHybridTablet } = useHybridTabletLayout();
  const enabled = useUIStore((state) => state.mobileUseBottomNavigation);
  return enabled && !isHybridTablet && isMobileSurfaceRuntime();
}
