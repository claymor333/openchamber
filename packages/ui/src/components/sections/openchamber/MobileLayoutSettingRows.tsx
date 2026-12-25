import React from 'react';

import { HybridTabletSettingRow } from './HybridTabletSettingRow';
import { MobileBottomNavigationSettingRow } from './MobileBottomNavigationSettingRow';

export const MobileLayoutSettingRows: React.FC = () => (
  <>
    <MobileBottomNavigationSettingRow />
    <HybridTabletSettingRow />
  </>
);
