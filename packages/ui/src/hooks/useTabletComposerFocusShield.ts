import React from 'react';
import { afterDelay } from '@/lib/timing/afterDelay';
import type { ComposerEditorHandle } from '@/components/chat/composer/editor/ComposerEditor';

type ShieldEditorState = {
  composerRef: React.MutableRefObject<ComposerEditorHandle | null>;
  composerFocusShieldRef: React.MutableRefObject<boolean>;
  composerUserTapRef: React.MutableRefObject<boolean>;
  shieldTimerRef: React.MutableRefObject<(() => void) | null>;
};

export function useTabletComposerFocusShield({
  tabletSurface,
  currentSessionId,
  newSessionDraftOpen,
  editorState,
}: {
  tabletSurface: boolean;
  currentSessionId: string | null | undefined;
  newSessionDraftOpen: boolean;
  editorState: ShieldEditorState;
}): void {
  const {
    composerRef,
    composerFocusShieldRef,
    composerUserTapRef,
    shieldTimerRef,
  } = editorState;

  const endComposerFocusShield = React.useCallback(() => {
    composerFocusShieldRef.current = false;
    shieldTimerRef.current?.();
    shieldTimerRef.current = null;
    composerRef.current?.setFocusable(true);
  }, [composerFocusShieldRef, composerRef, shieldTimerRef]);

  const armComposerFocusShield = React.useCallback(() => {
    composerUserTapRef.current = false;
    composerFocusShieldRef.current = true;
    composerRef.current?.setFocusable(false);
    composerRef.current?.blur();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    shieldTimerRef.current?.();
    shieldTimerRef.current = afterDelay(900, endComposerFocusShield);
  }, [composerFocusShieldRef, composerRef, composerUserTapRef, endComposerFocusShield, shieldTimerRef]);

  const prevSessionForShieldRef = React.useRef(currentSessionId);
  const mountedForShieldRef = React.useRef(false);
  React.useEffect(() => {
    if (!tabletSurface) return;
    const justMounted = !mountedForShieldRef.current;
    mountedForShieldRef.current = true;
    const previous = prevSessionForShieldRef.current;
    prevSessionForShieldRef.current = currentSessionId;
    if (currentSessionId && !newSessionDraftOpen && (justMounted || currentSessionId !== previous)) {
      armComposerFocusShield();
    }
  }, [tabletSurface, currentSessionId, newSessionDraftOpen, armComposerFocusShield]);

  React.useEffect(() => {
    if (!tabletSurface) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      const composerHost = composerRef.current?.getScrollDOM()?.closest('[data-chat-input="true"]');
      if (!(target instanceof Node) || !composerHost?.contains(target)) return;
      composerUserTapRef.current = true;
      endComposerFocusShield();
    };
    const handleFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || !target.closest?.('.cm-editor')) return;
      const composerHost = composerRef.current?.getScrollDOM()?.closest('[data-chat-input="true"]');
      if (!composerHost?.contains(target)) return;
      if (composerUserTapRef.current) {
        composerUserTapRef.current = false;
        return;
      }
      if (!composerFocusShieldRef.current) return;
      target.blur();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('focusin', handleFocusIn, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('focusin', handleFocusIn, true);
      endComposerFocusShield();
    };
  }, [tabletSurface, composerFocusShieldRef, composerRef, composerUserTapRef, endComposerFocusShield]);
}
