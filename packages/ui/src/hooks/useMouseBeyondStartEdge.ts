import React from 'react';

export const useMouseBeyondStartEdge = ({ isActive, distance, isRightToLeft, onBeyond }: {
  isActive: boolean;
  distance: number;
  isRightToLeft: boolean;
  onBeyond: () => void;
}): void => {
  const onBeyondRef = React.useRef(onBeyond);
  onBeyondRef.current = onBeyond;

  React.useEffect(() => {
    if (!isActive) return undefined;
    const onPointerMove = (event: PointerEvent) => {
      const fromStart = isRightToLeft ? window.innerWidth - event.clientX : event.clientX;
      if (event.pointerType !== 'mouse' || fromStart <= distance) return;
      document.removeEventListener('pointermove', onPointerMove);
      onBeyondRef.current();
    };
    document.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => document.removeEventListener('pointermove', onPointerMove);
  }, [distance, isActive, isRightToLeft]);
};
