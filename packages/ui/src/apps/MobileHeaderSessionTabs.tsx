import React from 'react';

import { SessionTabsStrip } from '@/components/layout/SessionTabsStrip';
import { useHeaderSessionActions } from '@/components/layout/useHeaderSessionActions';

export const MobileHeaderSessionTabs: React.FC<{
  sessionId: string | null;
  sessionTitle: string | null;
  shownTitle: string;
  switcherOpen: boolean;
  onToggleSwitcher: (activeTab: HTMLElement) => void;
}> = ({ sessionId, sessionTitle, shownTitle, switcherOpen, onToggleSwitcher }) => {
  const actions = useHeaderSessionActions({ currentSessionId: sessionId, sessionTitle, shownTitle });
  return (
    <>
      <SessionTabsStrip
        touch={{ onActiveTabPress: onToggleSwitcher, switcherOpen }}
        renderMenu={actions.renderTabMenu}
        suppressActiveTabControls={actions.isRenaming}
        menuReturnsFocus={actions.menuReturnsFocus}
        onMenuOpenChangeComplete={actions.handleMenuOpenChangeComplete}
      >
        {actions.isRenaming ? actions.renderRenameForm({
          inputClassName: 'min-w-0 flex-1 bg-transparent text-[16px] font-medium leading-5 outline-none placeholder:text-muted-foreground',
          buttonClassName: 'flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground touch-manipulation hover:text-foreground',
        }) : (
          <span dir="auto" className="block max-w-full oc-ui-start-align text-[0.8125rem] font-medium leading-4 text-foreground">{shownTitle}</span>
        )}
      </SessionTabsStrip>
      {actions.dialogs}
    </>
  );
};
