import React from 'react';

import { Icon } from '@/components/icon/Icon';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useI18n } from '@/lib/i18n';
import { updateDesktopSettings } from '@/lib/persistence';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/stores/useUIStore';

import { plainEnterSubmits } from '../keyboardPolicy';

type EnterKeyToggleProps = {
    footerIconButtonClass: string;
    iconSizeClass: string;
    isMobile: boolean;
};

export const EnterKeyToggle = React.memo(function EnterKeyToggle(props: EnterKeyToggleProps) {
    const { footerIconButtonClass, iconSizeClass, isMobile } = props;
    const { t } = useI18n();
    const enterSends = useUIStore((state) => plainEnterSubmits({
        isMobile,
        isDesktopExpanded: false,
        enterToSend: state.enterToSend,
        enterToSendConfigured: state.enterToSendConfigured,
        returnKeySends: state.mobileReturnKeySends,
    }));
    const name = t('chat.chatInput.actions.enterToSend');
    const hint = enterSends ? name : t('chat.chatInput.actions.modifierEnterToSend');

    const toggle = () => {
        const next = !enterSends;
        const store = useUIStore.getState();
        if (isMobile) {
            store.setMobileReturnKeySends(next);
            void updateDesktopSettings({ mobileReturnKeySends: next });
            return;
        }
        store.setEnterToSend(next);
        store.setEnterToSendConfigured(true);
        void updateDesktopSettings({ enterToSend: next, enterToSendConfigured: true });
    };

    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <button
                    type="button"
                    className={cn(
                        footerIconButtonClass,
                        'rounded-md hover:bg-transparent',
                        enterSends && 'text-primary',
                    )}
                    onMouseDown={(event) => event.preventDefault()}
                    onPointerDownCapture={(event) => {
                        if (event.pointerType === 'touch') {
                            event.preventDefault();
                            event.stopPropagation();
                        }
                    }}
                    onClick={toggle}
                    aria-label={name}
                    aria-pressed={enterSends}
                >
                    <Icon name="corner-down-left" className={iconSizeClass} />
                </button>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={8}>
                {hint}
            </TooltipContent>
        </Tooltip>
    );
});
