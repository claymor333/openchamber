import React from 'react';

import { Icon } from '@/components/icon/Icon';
import { useOpenInNewTab } from '@/components/session/useOpenInNewTab';
import { ContextMenuItem } from '@/components/ui/context-menu';
import { useI18n } from '@/lib/i18n';

export const MobileNewTabItem: React.FC<{
  sessionId: string;
  directory: string | null;
  archived: boolean;
  onOpened: () => void;
}> = ({ sessionId, directory, archived, onOpened }) => {
  const { t } = useI18n();
  const openInNewTab = useOpenInNewTab(sessionId, directory, archived);
  if (!openInNewTab) return null;
  return (
    <ContextMenuItem onClick={() => { openInNewTab(); onOpened(); }}>
      <Icon name="add" className="me-1 size-4" />
      {t('sessions.sidebar.session.menu.openInNewTabTarget')}
    </ContextMenuItem>
  );
};
