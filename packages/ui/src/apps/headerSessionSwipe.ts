import type { Session } from '@/lib/opencode/model';

export type SessionSwipeDirection = 'next' | 'previous';

export const swipeDirectionOf = (displacementX: number, rtl: boolean): SessionSwipeDirection => (
  (displacementX < 0) === rtl ? 'previous' : 'next'
);

export const currentSwipeRootId = (sessionId: string, byId: ReadonlyMap<string, Session>): string | null => {
  const visited = new Set<string>();
  let current = byId.get(sessionId);
  while (current && !visited.has(current.id)) {
    if (!current.parentID) return current.id;
    visited.add(current.id);
    current = byId.get(current.parentID);
  }
  return null;
};
