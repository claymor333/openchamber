import { useSidebarPeek, type SidebarPeek } from '@/components/layout/useSidebarPeek';
import { useBackLayerDismiss } from '@/hooks/useBackLayerDismiss';
import { useLayoutAnimationMs } from '@/hooks/useLayoutAnimationMs';
import { useMouseBeyondStartEdge } from '@/hooks/useMouseBeyondStartEdge';
import { useNativeMousePeek } from '@/hooks/useNativeMousePeek';
import { useUIStore } from '@/stores/useUIStore';

export const useTabletSidebarPeek = ({ isAvailable, listWidth, isRightToLeft }: {
  isAvailable: boolean;
  listWidth: number;
  isRightToLeft: boolean;
}): SidebarPeek => {
  const edgePeekEnabled = useUIStore((state) => state.sidebarEdgePeekEnabled);
  const isEnabled = isAvailable && edgePeekEnabled;
  const sidebarPeek = useSidebarPeek({ enabled: isEnabled, layoutAnimationMs: useLayoutAnimationMs() });
  const peek = useNativeMousePeek({ isEnabled, peek: sidebarPeek, listWidth, isRightToLeft });
  useBackLayerDismiss(peek.state === 'in', peek.hide);
  // external: https://www.w3.org/TR/pointerevents3/#coalesced-events A busy page gets one move for a whole flick, so the mouse can pass the list without ever entering it, and no leave event follows.
  useMouseBeyondStartEdge({
    isActive: peek.state === 'in',
    distance: listWidth,
    isRightToLeft,
    onBeyond: peek.overlayHandlers.onPointerLeave,
  });
  return peek;
};
