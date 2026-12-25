import React from 'react';

import { useI18n } from '@/lib/i18n';

export const MobileSessionsActionBar: React.FC<{ isDrawer: boolean; children: React.ReactNode }> = ({ isDrawer, children }) => {
  const { t } = useI18n();
  return (
    <nav
      data-mobile-bottom-nav=""
      data-keyboard-rider={isDrawer ? '' : undefined}
      className="@container/sessions-header flex shrink-0 items-center justify-end gap-2 border-t border-edge bg-background px-3 py-1.5"
      aria-label={t('mobile.sessions.sheet.title')}
    >
      {children}
    </nav>
  );
};
