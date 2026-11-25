import React from 'react';
import type { ZoneFitSidebar } from '@/components/layout/zoneFitWatch';

export function useTabletZoneSidebar(open: boolean, width: number, setOpen: (open: boolean) => void) {
  const state = React.useRef({ open, width });
  state.current = { open, width };
  const listeners = React.useRef(new Set<() => void>());
  const notifyUserChange = React.useCallback(() => listeners.current.forEach((listener) => listener()), []);
  const sidebar = React.useMemo<ZoneFitSidebar>(() => ({
    isOpen: () => state.current.open,
    width: () => state.current.width,
    setOpen,
    subscribeToUserChanges: (listener) => {
      listeners.current.add(listener);
      return () => { listeners.current.delete(listener); };
    },
  }), [setOpen]);
  return { sidebar, notifyUserChange };
}
