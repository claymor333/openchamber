import type { SettingsSearchItem } from './search';

export const MOBILE_LAYOUT_SEARCH_ITEMS: readonly SettingsSearchItem[] = [
  {
    id: 'appearance.hybrid-tablet-ui',
    page: 'appearance',
    titleKey: 'settings.openchamber.visual.field.hybridTabletUI',
    descriptionKey: 'settings.openchamber.visual.field.hybridTabletUITooltip',
    keywords: ['hybrid', 'tablet', 'layout', 'workspace', 'panel', 'rail'],
    isAvailable: (ctx) => ctx.isMobile && !ctx.isVSCode,
  },
  {
    id: 'appearance.mobile-bottom-navigation',
    page: 'appearance',
    titleKey: 'settings.openchamber.visual.field.mobileBottomNavigation',
    descriptionKey: 'settings.openchamber.visual.field.mobileBottomNavigationHint',
    keywords: ['mobile', 'session', 'bottom navigation', 'header', 'navigation'],
    isAvailable: (ctx) => ctx.isMobile && !ctx.isVSCode,
  },
  {
    id: 'appearance.mobile-session-swipe-limit',
    page: 'appearance',
    titleKey: 'settings.openchamber.visual.field.mobileSessionSwipeLimit',
    descriptionKey: 'settings.openchamber.visual.field.mobileSessionSwipeLimitHint',
    keywords: ['mobile', 'session', 'swipe', 'nearby', 'limit', 'header', 'navigation'],
    isAvailable: (ctx) => ctx.isMobile && !ctx.isVSCode,
  },
  {
    id: 'layout.mobile-workspace-tabs',
    page: 'general',
    titleKey: 'settings.layout.general.mobileTabs.title',
    descriptionKey: 'settings.layout.general.mobileTabs.info',
    keywords: ['tabs', 'workspace', 'panel', 'order', 'hide', 'status', 'git', 'files', 'terminal', 'mobile'],
    isAvailable: (ctx) => ctx.isMobile,
  },
];
