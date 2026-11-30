import React from 'react';
import { type ComposerEditorHandle } from '../../composer/editor/ComposerEditor';
import { createComposerEditorViewStore } from '../../composer/editor/viewStore';



export function useComposerEditorState() {
    const composerRef = React.useRef<ComposerEditorHandle | null>(null);
    const composerFocusShieldRef = React.useRef(false);
    const composerUserTapRef = React.useRef(false);
    const shieldTimerRef = React.useRef<(() => void) | null>(null);
    const setComposerRef = React.useCallback((instance: ComposerEditorHandle | null) => {
        composerRef.current = instance;
        if (instance && composerFocusShieldRef.current) {
            instance.setFocusable(false);
        }
    }, []);
    const composerViewStore = React.useRef(createComposerEditorViewStore()).current;

    React.useEffect(() => () => {
        composerViewStore.view?.destroy();
        composerViewStore.view = null;
    }, [composerViewStore]);

    const composerFormRef = React.useRef<HTMLFormElement | null>(null);
    const cursorPosRef = React.useRef(0);
    const shellTriggerNormalizationRef = React.useRef(false);

    return {
        composerRef,
        setComposerRef,
        composerFocusShieldRef,
        composerUserTapRef,
        shieldTimerRef,
        composerViewStore,
        composerFormRef,
        cursorPosRef,
        shellTriggerNormalizationRef,
    };
}
