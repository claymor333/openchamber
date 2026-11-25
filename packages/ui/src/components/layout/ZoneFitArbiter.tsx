import React from 'react';
import { useZoneFitArbiter } from '@/hooks/useZoneFitArbiter';
import type { ZoneFitSidebar } from './zoneFitWatch';

export const ZoneFitArbiter: React.FC<{ sidebar?: ZoneFitSidebar; enabled?: boolean }> = ({ sidebar, enabled = true }) => {
  useZoneFitArbiter(sidebar, enabled);
  return null;
};
