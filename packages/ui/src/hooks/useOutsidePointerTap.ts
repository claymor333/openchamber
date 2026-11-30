import React from 'react';

const TAP_MAX_DISTANCE_PX = 6;

export function useOutsidePointerTap(
  active: boolean,
  containerRef: React.RefObject<HTMLElement | null>,
  onOutsideTap: () => void,
): void {
  const tapStartRef = React.useRef<{ x: number; y: number } | null>(null);

  React.useEffect(() => {
    if (!active) {
      tapStartRef.current = null;
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && containerRef.current?.contains(target)) return;
      tapStartRef.current = { x: event.clientX, y: event.clientY };
    };

    const handlePointerUp = (event: PointerEvent) => {
      const start = tapStartRef.current;
      tapStartRef.current = null;
      if (!start) return;
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < TAP_MAX_DISTANCE_PX) {
        onOutsideTap();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('pointerup', handlePointerUp);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('pointerup', handlePointerUp);
    };
  }, [active, containerRef, onOutsideTap]);
}
