import React from 'react';

import { ComposerPromptReadOnlyContext } from '@/lib/dictation/composerRecording';
import { MobileBottomBarHostContext } from '@/lib/mobileBottomBar';

export const MobileBottomBarHost = React.memo(() => {
  const attach = React.useContext(MobileBottomBarHostContext);
  const readOnly = React.useContext(ComposerPromptReadOnlyContext);
  if (!attach || readOnly) return null;
  return <div ref={attach} className="oc-mobile-bottom-bar relative z-30 shrink-0 bg-background" />;
});
MobileBottomBarHost.displayName = 'MobileBottomBarHost';
