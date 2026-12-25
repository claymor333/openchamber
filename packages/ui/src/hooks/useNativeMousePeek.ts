import React from 'react';

import { peekEdgeTop, PEEK_EDGE_PX, type SidebarPeek } from '@/components/layout/useSidebarPeek';
import { watchNativeMouse, type MouseRegion } from '@/lib/nativeMouseWatch';

const fromStartEdge = (depth: number, top: number, isRightToLeft: boolean): MouseRegion => (
  isRightToLeft ? { left: window.innerWidth - depth, top } : { right: depth, top }
);

const listRegion = (list: HTMLElement | null, listWidth: number, isRightToLeft: boolean): MouseRegion => {
  const column = list?.parentElement?.getBoundingClientRect();
  const inset = column ? (isRightToLeft ? window.innerWidth - column.right : column.left) : 0;
  return fromStartEdge(inset + listWidth, list?.getBoundingClientRect().top ?? peekEdgeTop(), isRightToLeft);
};

export const useNativeMousePeek = ({ isEnabled, peek, listWidth, isRightToLeft }: {
  isEnabled: boolean;
  peek: SidebarPeek;
  listWidth: number;
  isRightToLeft: boolean;
}): SidebarPeek => {
  const isShown = peek.state !== false;
  const isAwayRef = React.useRef(false);
  const peekRef = React.useRef(peek);
  peekRef.current = peek;

  React.useEffect(() => {
    isAwayRef.current = false;
    if (!isEnabled) return undefined;
    if (!isShown) {
      return watchNativeMouse(() => fromStartEdge(PEEK_EDGE_PX, peekEdgeTop(), isRightToLeft), (at) => {
        const { edgeHandlers } = peekRef.current;
        if (at === 'over') edgeHandlers.onPointerEnter();
        else edgeHandlers.onPointerLeave();
      });
    }
    return watchNativeMouse(() => listRegion(peekRef.current.overlayRef.current, listWidth, isRightToLeft), (at) => {
      const { overlayHandlers } = peekRef.current;
      isAwayRef.current = at === 'out';
      if (at === 'out') overlayHandlers.onPointerLeave();
      else overlayHandlers.onPointerEnter();
    });
  }, [isEnabled, isRightToLeft, isShown, listWidth]);

  const { overlayHandlers } = peek;
  const heldHandlers = React.useMemo<SidebarPeek['overlayHandlers']>(() => ({
    ...overlayHandlers,
    // external: https://source.chromium.org/chromium/chromium/src/+/main:content/public/android/java/src/org/chromium/content/browser/accessibility/WebContentsAccessibilityImpl.java A WebView without hover keeps the mouse at the last click, so a change in the list looks like the mouse coming back.
    onPointerEnter: () => { if (!isAwayRef.current) overlayHandlers.onPointerEnter(); },
  }), [overlayHandlers]);

  return { ...peek, overlayHandlers: heldHandlers };
};
