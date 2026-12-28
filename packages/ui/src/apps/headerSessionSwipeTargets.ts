import { readSwitcherItems, RECENT_SWITCHER_OPTIONS, type SwitcherItem } from '@/components/session/sidebar/shell/useSwitcherItems';
import { useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { currentSwipeRootId, type SessionSwipeDirection } from './headerSessionSwipe';

export type SwipeTargets = Record<SessionSwipeDirection, SwitcherItem | null> & { listLoaded: boolean };

export const readSwipeTargets = (): SwipeTargets => {
  const { entityById, hasLoaded } = useGlobalSessionsStore.getState();
  const { currentSessionId } = useSessionUIStore.getState();
  const none: SwipeTargets = { next: null, previous: null, listLoaded: hasLoaded };
  if (!hasLoaded || !currentSessionId) return none;

  const items = readSwitcherItems({ ...RECENT_SWITCHER_OPTIONS, currentSessionId });
  const rootId = currentSwipeRootId(currentSessionId, entityById);
  const position = items.findIndex((item) => item.node.session.id === rootId);
  if (position < 0) return none;
  return { next: items[position + 1] ?? null, previous: items[position - 1] ?? null, listLoaded: true };
};
