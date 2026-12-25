import React from 'react';

import { HybridTabletSettingRow } from './HybridTabletSettingRow';
import { MobileBottomNavigationSettingRow } from './MobileBottomNavigationSettingRow';
import { MobileSessionSwipeLimitSettingRow } from './MobileSessionSwipeLimitSettingRow';

export const MobileLayoutSettingRows: React.FC = () => (
  <>
    <MobileBottomNavigationSettingRow />
    <MobileSessionSwipeLimitSettingRow />
    <HybridTabletSettingRow />
  </>
);
