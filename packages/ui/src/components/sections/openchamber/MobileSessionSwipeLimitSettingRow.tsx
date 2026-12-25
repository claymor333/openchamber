import React from 'react';
import { Icon } from '@/components/icon/Icon';
import {
  SETTINGS_ICON_BUTTON_CLASS,
  SETTINGS_NUMBER_INPUT_CLASS,
  SETTINGS_NUMBER_STEPPER_ROW_CLASS,
  SettingsFieldRow,
} from '@/components/sections/shared/SettingsSection';
import { Button } from '@/components/ui/button';
import { NumberInput } from '@/components/ui/number-input';
import { useI18n } from '@/lib/i18n';
import {
  DEFAULT_MOBILE_SESSION_SWIPE_LIMIT,
  MAX_MOBILE_SESSION_SWIPE_LIMIT,
  MIN_MOBILE_SESSION_SWIPE_LIMIT,
} from '@/stores/ui/preferences';
import { useUIStore } from '@/stores/useUIStore';

export const MobileSessionSwipeLimitSettingRow: React.FC = () => {
  const { t } = useI18n();
  const limit = useUIStore((state) => state.mobileSessionSwipeLimit);
  const setLimit = useUIStore((state) => state.setMobileSessionSwipeLimit);

  return (
    <SettingsFieldRow
      label={t('settings.openchamber.visual.field.mobileSessionSwipeLimit')}
      info={t('settings.openchamber.visual.field.mobileSessionSwipeLimitHint')}
      settingsItem="appearance.mobile-session-swipe-limit"
    >
      <div className={SETTINGS_NUMBER_STEPPER_ROW_CLASS}>
        <NumberInput
          value={limit}
          onValueChange={setLimit}
          deferExternalValueWhileFocused
          min={MIN_MOBILE_SESSION_SWIPE_LIMIT}
          max={MAX_MOBILE_SESSION_SWIPE_LIMIT}
          step={1}
          className={SETTINGS_NUMBER_INPUT_CLASS}
          aria-label={t('settings.openchamber.visual.field.mobileSessionSwipeLimit')}
        />
        <Button
          size="sm"
          type="button"
          variant="ghost"
          onClick={() => setLimit(DEFAULT_MOBILE_SESSION_SWIPE_LIMIT)}
          disabled={limit === DEFAULT_MOBILE_SESSION_SWIPE_LIMIT}
          className={SETTINGS_ICON_BUTTON_CLASS}
          aria-label={t('settings.openchamber.visual.actions.resetMobileSessionSwipeLimitAria')}
          title={t('settings.common.actions.reset')}
        >
          <Icon name="restart" className="h-3.5 w-3.5" />
        </Button>
      </div>
    </SettingsFieldRow>
  );
};
