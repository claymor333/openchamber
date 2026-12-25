import type { Active } from '@dnd-kit/core';

import { swallowGestureClick } from '@/lib/swallowGestureClick';

export type SessionTabsTouch = {
  onActiveTabPress: (activeTab: HTMLElement) => void;
  switcherOpen: boolean;
};

export const TOUCH_TAB_HOLD = { delay: 300, tolerance: 8 };

const HOLD_SLOP_PX = 8;

export const isTouchDrag = (activatorEvent: Event): boolean => activatorEvent.type.startsWith('touch');

export const leftTheHold = (delta: { x: number; y: number }): boolean =>
  Math.hypot(delta.x, delta.y) > HOLD_SLOP_PX;

export const isFingerMenuEvent = (event: Event): boolean =>
  'pointerType' in event && event.pointerType === 'touch';

export const openTabMenuAfterHold = (active: Active): void => {
  const tab = document.querySelector<HTMLElement>(`[data-session-tab="${CSS.escape(String(active.id))}"] [role="tab"]`);
  if (!tab) return;
  const { left, width, bottom } = tab.getBoundingClientRect();
  swallowGestureClick({ mousePress: true });
  tab.dispatchEvent(new MouseEvent('contextmenu', {
    bubbles: true, cancelable: true, button: 2, clientX: left + width / 2, clientY: bottom,
  }));
};
