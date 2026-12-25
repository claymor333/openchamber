import React from 'react';
import { useContextPanelSpring } from '@/hooks/useContextPanelSpring';

export type EmbeddedContextPanelHost = {
  hostRef: React.RefObject<HTMLElement | null>;
  width: number;
  resizing: boolean;
  writeWidthRef: React.RefObject<((width: number) => void) | null>;
};

type SpringParams = Parameters<typeof useContextPanelSpring>[0];

export const useHostedContextPanelSpring = (
  host: EmbeddedContextPanelHost | undefined,
  params: SpringParams,
): ReturnType<typeof useContextPanelSpring> => {
  const { sizeFromDragRef } = params;
  const hostResizing = host?.resizing === true;
  const wasHostResizingRef = React.useRef(hostResizing);
  React.useLayoutEffect(() => {
    if (wasHostResizingRef.current && !hostResizing) sizeFromDragRef.current = true;
    wasHostResizingRef.current = hostResizing;
  }, [hostResizing, sizeFromDragRef]);

  // The shell's ref attaches after this child's first layout effects, so the spring starts one pass later.
  const [hostAttached, setHostAttached] = React.useState(false);
  React.useLayoutEffect(() => setHostAttached(true), []);

  const spring = useContextPanelSpring({
    ...params,
    panelRef: host?.hostRef ?? params.panelRef,
    isResizing: params.isResizing || hostResizing,
    disabled: params.disabled || (host !== undefined && !hostAttached),
  });

  const { writeDragSize } = spring;
  const writeWidthRef = host?.writeWidthRef;
  React.useLayoutEffect(() => {
    if (!writeWidthRef) return undefined;
    writeWidthRef.current = writeDragSize;
    return () => {
      writeWidthRef.current = null;
    };
  }, [writeDragSize, writeWidthRef]);

  return spring;
};
