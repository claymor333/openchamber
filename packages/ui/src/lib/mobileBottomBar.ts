import React from 'react';

export const MobileBottomBarHostContext = React.createContext<((node: HTMLElement | null) => void) | null>(null);
