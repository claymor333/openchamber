import React from 'react';
import { useChatColumnActions } from '@/components/chat/chatColumnSession';
import { RuntimeAPIContext } from '@/contexts/runtimeAPIContext';
import { useEffectiveDirectory } from '@/hooks/useEffectiveDirectory';
import { useHybridTabletLayout } from '@/hooks/useHybridTabletLayout';
import { useUIStore } from '@/stores/useUIStore';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { shouldNavigateSubtaskInPlace } from '../../subtaskNavigation';
import { agentLabelById, type Translate } from '@/lib/agentLabel';
import type { Agent } from '@/lib/opencode/model';

export function subtaskAgentLabel(
    agents: readonly Pick<Agent, 'name' | 'displayName' | 'native'>[],
    agent: string | undefined,
    t: Translate,
): string {
    return !agent || agent === 'subagent' ? 'Subagent' : agentLabelById(agents, agent, t);
}

export function useOpenSubtask() {
    const directory = useEffectiveDirectory();
    const { isHybridTablet } = useHybridTabletLayout();
    const column = useChatColumnActions();
    const isVSCode = React.useContext(RuntimeAPIContext)?.runtime.isVSCode;
    return React.useCallback((sessionId: string, label: string, isMobile: boolean) => {
        if (!directory) return;
        if (column.pinned) {
            column.openSession(sessionId, directory);
        } else if (shouldNavigateSubtaskInPlace(true, isMobile, isHybridTablet, Boolean(isVSCode))) {
            useSessionUIStore.getState().setCurrentSession(sessionId, directory);
        } else {
            useUIStore.getState().openContextPanelTab(directory, {
                mode: 'chat', dedupeKey: `session:${sessionId}`, label, sessionTitleFallback: label, readOnly: true,
            });
        }
    }, [column, directory, isHybridTablet, isVSCode]);
}
