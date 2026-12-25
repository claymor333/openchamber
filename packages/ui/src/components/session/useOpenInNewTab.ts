import { useSessionTabsShown } from '@/hooks/useSessionTabsShown';
import { guardGuestPageLeave } from '@/lib/guests/page-dirty';
import { useSessionTabsStore } from '@/stores/useSessionTabsStore';
import { useUIStore } from '@/stores/useUIStore';
import { useSessionUIStore } from '@/sync/session-ui-store';

export function useOpenInNewTab(sessionId: string, directory: string | null, archived: boolean): (() => void) | null {
  const tabsShown = useSessionTabsShown();
  const hasKeptTab = useSessionTabsStore((state) => state.tabIds.includes(sessionId) && state.previewTabId !== sessionId);
  if (!tabsShown || archived || hasKeptTab) return null;
  return () => {
    guardGuestPageLeave(() => {
      useUIStore.getState().closeMainSurfaces();
      useSessionTabsStore.getState().pinTab(sessionId);
      const { currentSessionId, setCurrentSession } = useSessionUIStore.getState();
      if (currentSessionId !== sessionId) void setCurrentSession(sessionId, directory);
    });
  };
}
