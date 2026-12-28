import React from 'react';

import { useHybridTabletLayout } from '@/hooks/useHybridTabletLayout';
import { useUIStore } from '@/stores/useUIStore';
import { selectWorkflowsShown } from '@/lib/workflows/availability';
import { selectSessionTodosOn, useSessionTodosStore } from '@/stores/useSessionTodosStore';
import { useSessionUIStore } from '@/sync/session-ui-store';
import type { WorkStatusSectionId } from './sections';

export const useUnavailableWorkStatusSections = (): readonly WorkStatusSectionId[] => {
  const workflows = useUIStore(selectWorkflowsShown);
  const recap = useUIStore((state) => state.sessionRecapEnabled);
  const isMobile = useUIStore((state) => state.isMobile);
  const { isHybridTablet } = useHybridTabletLayout();
  const sessionId = useSessionUIStore((state) => state.currentSessionId);
  const tasks = useSessionTodosStore(selectSessionTodosOn(sessionId));
  return React.useMemo(() => [
    ...(isMobile && !isHybridTablet ? ['usage' as const] : []),
    ...(recap ? [] : ['recap' as const]),
    ...(workflows ? [] : ['workflows' as const]),
    ...(tasks ? [] : ['tasks' as const]),
  ], [isHybridTablet, isMobile, recap, tasks, workflows]);
};
