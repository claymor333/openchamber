import React from 'react';
import { SettingsCheckboxRow } from '@/components/sections/shared/SettingsSection';
import { useI18n } from '@/lib/i18n';
import { useUIStore } from '@/stores/useUIStore';

export const MobileBottomNavigationSettingRow: React.FC = () => {
  const { t } = useI18n();
  const checked = useUIStore((state) => state.mobileUseBottomNavigation);
  const setChecked = useUIStore((state) => state.setMobileUseBottomNavigation);

  return (
    <SettingsCheckboxRow
      checked={checked}
      onChange={setChecked}
      label={t('settings.openchamber.visual.field.mobileBottomNavigation')}
      info={t('settings.openchamber.visual.field.mobileBottomNavigationHint')}
      settingsItem="appearance.mobile-bottom-navigation"
    />
  );
};
