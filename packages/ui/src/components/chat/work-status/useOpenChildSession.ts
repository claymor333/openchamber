import React from 'react';

import { isVSCodeRuntime } from '@/lib/desktop';
import { useHybridTabletLayout } from '@/hooks/useHybridTabletLayout';
import { shouldNavigateSubtaskInPlace } from '@/components/chat/message/subtaskNavigation';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { useUIStore } from '@/stores/useUIStore';
import { useLeaveWorkStatus } from './leaveWorkStatus';

export const useOpenChildSession = (directory: string | null): ((childId: string, label: string, childDirectory?: string) => void) => {
  const isMobile = useUIStore((state) => state.isMobile);
  const { isHybridTablet } = useHybridTabletLayout();
  const openContextPanelTab = useUIStore((state) => state.openContextPanelTab);
  const setCurrentSession = useSessionUIStore((state) => state.setCurrentSession);
  const leaveWorkStatus = useLeaveWorkStatus();

  return React.useCallback((childId: string, label: string, childDirectory?: string) => {
    if (!directory) return;
    if (shouldNavigateSubtaskInPlace(true, isMobile, isHybridTablet, isVSCodeRuntime())) {
      setCurrentSession(childId, childDirectory || directory);
      leaveWorkStatus?.();
      return;
    }
    openContextPanelTab(directory, {
      mode: 'chat',
      dedupeKey: `session:${childId}`,
      label,
      sessionTitleFallback: label,
      readOnly: true,
      targetDirectory: childDirectory && childDirectory !== directory ? childDirectory : null,
    });
  }, [directory, isHybridTablet, isMobile, leaveWorkStatus, openContextPanelTab, setCurrentSession]);
};
