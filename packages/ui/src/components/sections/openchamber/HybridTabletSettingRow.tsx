import React from 'react';
import { SettingsCheckboxRow } from '@/components/sections/shared/SettingsSection';
import { useI18n } from '@/lib/i18n';
import { getTabletLayoutSnapshot, subscribeTabletLayout } from '@/lib/tabletLayoutStore';
import { useUIStore } from '@/stores/useUIStore';

export const HybridTabletSettingRow: React.FC = () => {
  const { t } = useI18n();
  const hybridTabletUIEnabled = useUIStore((state) => state.hybridTabletUIEnabled);
  const setHybridTabletUIEnabled = useUIStore((state) => state.setHybridTabletUIEnabled);
  const tabletLayoutEnabled = React.useSyncExternalStore(
    subscribeTabletLayout,
    getTabletLayoutSnapshot,
    getTabletLayoutSnapshot,
  ).enabled;

  return (
    <SettingsCheckboxRow
      checked={hybridTabletUIEnabled}
      onChange={setHybridTabletUIEnabled}
      label={t('settings.openchamber.visual.field.hybridTabletUI')}
      ariaLabel={t('settings.openchamber.visual.field.hybridTabletUIAria')}
      info={t('settings.openchamber.visual.field.hybridTabletUITooltip')}
      settingsItem="appearance.hybrid-tablet-ui"
      disabled={!tabletLayoutEnabled}
    />
  );
};
