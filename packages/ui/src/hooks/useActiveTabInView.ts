import React from 'react';

export const useActiveTabInView = ({ scrollerRef, reveal, activeId, followWidth, isEditing }: {
  scrollerRef: React.RefObject<HTMLElement | null>;
  reveal: () => void;
  activeId: string | null;
  followWidth: boolean;
  isEditing: boolean;
}): void => {
  React.useEffect(reveal, [activeId, reveal]);

  const revealsEditor = followWidth && isEditing;
  React.useEffect(() => {
    if (revealsEditor) reveal();
  }, [revealsEditor, reveal]);

  React.useEffect(() => {
    const scroller = scrollerRef.current;
    if (!followWidth || !scroller || !globalThis.ResizeObserver) return;
    let width = scroller.clientWidth;
    const observer = new ResizeObserver(() => {
      if (scroller.clientWidth === width) return;
      width = scroller.clientWidth;
      reveal();
    });
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [followWidth, reveal, scrollerRef]);
};
