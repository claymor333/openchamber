import React from 'react';

export function useSharedFileEditorCloseHandler(
  active: boolean,
  close: (path: string) => void,
  register?: (handler: ((path: string) => void) | null) => void,
) {
  React.useEffect(() => {
    register?.(active ? close : null);
    return () => register?.(null);
  }, [active, close, register]);
}

export function useSharedFileEditorVisibility(
  visible: boolean,
  interactive: boolean,
  onVisibleChange?: (visible: boolean) => void,
  onInteractiveChange?: (interactive: boolean) => void,
) {
  React.useEffect(() => { onVisibleChange?.(visible); }, [visible, onVisibleChange]);
  React.useEffect(() => { onInteractiveChange?.(interactive); }, [interactive, onInteractiveChange]);
}
