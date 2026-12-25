import React from 'react';

import { toast } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { opencodeClient } from '@/lib/opencode/client';
import { subscribeOpenchamberEvents } from '@/lib/openchamberEvents';
import { useDirectoryStore } from '@/stores/useDirectoryStore';
import { useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
import { useUIStore } from '@/stores/useUIStore';
import { openSessionFromToast } from '@/sync/session-navigation';
import { useSessionUIStore } from '@/sync/session-ui-store';

import { fileNameOf, sessionLineage } from './mobileFileRequest';
import { subscribeMobilePlanRequests, type MobilePlan } from './mobilePlanRequests';

export const useMobileOpenRequests = ({ isHybridTablet, openFilesSurface, closeSurface, setSessionsSheetOpen, setOpenPlan }: {
  isHybridTablet: boolean;
  openFilesSurface: () => void;
  closeSurface: () => void;
  setSessionsSheetOpen: (open: boolean) => void;
  setOpenPlan: (plan: MobilePlan) => void;
}): void => {
  const { t } = useI18n();
  React.useEffect(() => (isHybridTablet ? undefined : subscribeOpenchamberEvents((event) => {
    if (event.type !== 'file-open-request') return;
    const directory = event.directory ?? useDirectoryStore.getState().currentDirectory;
    if (!directory) return;
    const showFile = () => {
      useUIStore.getState().openContextFile(directory, event.path);
      openFilesSurface();
    };
    const { sessionId } = event;
    if (!sessionId) {
      showFile();
      return;
    }
    const readSession = async (id: string) => useGlobalSessionsStore.getState().entityById.get(id)
      ?? await opencodeClient.getSession(id).catch(() => null);
    void sessionLineage(sessionId, readSession).then((lineage) => {
      const isViewed = () => {
        const { currentSessionId } = useSessionUIStore.getState();
        return currentSessionId === sessionId || lineage.some((session) => session.id === currentSessionId);
      };
      if (isViewed()) {
        showFile();
        return;
      }
      const title = lineage[0]?.title;
      toast.info(fileNameOf(event.path), {
        id: `file-open-${sessionId}:${event.path}`,
        description: title
          ? t('chat.fileOpenRequest.toast.description', { session: title })
          : t('chat.fileOpenRequest.toast.descriptionUntitled'),
        action: {
          label: t('chat.fileOpenRequest.toast.openSession'),
          onClick: () => {
            openSessionFromToast(sessionId, directory);
            closeSurface();
            setSessionsSheetOpen(false);
            if (isViewed()) showFile();
          },
        },
      });
    });
  })), [closeSurface, isHybridTablet, openFilesSurface, setSessionsSheetOpen, t]);
  React.useEffect(() => (isHybridTablet ? undefined : subscribeMobilePlanRequests(setOpenPlan)), [isHybridTablet, setOpenPlan]);
};
