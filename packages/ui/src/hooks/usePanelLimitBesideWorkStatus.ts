import React from 'react';
import { resolvePanelLimitBesideWorkStatus } from '@/apps/hybridWorkspaceGeometry';

export function usePanelLimitBesideWorkStatus(sharesRow: boolean) {
  const [chatArea, chatAreaRef] = React.useState<HTMLElement | null>(null);
  const [limit, setLimit] = React.useState(Number.POSITIVE_INFINITY);
  React.useLayoutEffect(() => {
    if (!sharesRow || !chatArea) return undefined;
    const measure = () => setLimit(resolvePanelLimitBesideWorkStatus(chatArea.clientWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(chatArea);
    return () => observer.disconnect();
  }, [chatArea, sharesRow]);
  return { chatAreaRef, panelLimit: sharesRow ? limit : Number.POSITIVE_INFINITY };
}
