import type React from 'react';

type EmbeddedContextPanelLayout = {
  panelStyle: React.CSSProperties;
  cardWidth: string;
  transitionDuration: string;
  suppressTransition: boolean;
};

export const resolveEmbeddedContextPanelLayout = ({
  embeddedWidth,
  embeddedResizing,
  isVertical,
  gutterSize,
  layoutAnimationMs,
  easing,
}: {
  embeddedWidth: number | undefined;
  embeddedResizing: boolean;
  isVertical: boolean;
  gutterSize: string;
  layoutAnimationMs: number;
  easing: string;
}): EmbeddedContextPanelLayout | null => {
  if (embeddedWidth === undefined || isVertical) {
    return null;
  }
  const hostWidth = 'min(var(--oc-ipad-sidebar-width), 100%)';
  const duration = embeddedResizing ? '0ms' : `${layoutAnimationMs}ms`;
  return {
    panelStyle: {
      width: hostWidth,
      maxWidth: '100%',
      overflowX: 'clip',
      transitionDuration: duration,
      transitionTimingFunction: easing,
    },
    cardWidth: `calc(${hostWidth} - ${gutterSize})`,
    transitionDuration: duration,
    suppressTransition: embeddedResizing,
  };
};

export const resolveContextPanelFrameStyles = ({
  embeddedWidth,
  embeddedResizing,
  isVertical,
  variant,
  zone,
  size,
  slotSize,
  gutterSize,
  panelOffset,
  leftZoneShown,
  rightSlotFilled,
  coverChanged,
  isResizing,
  layoutAnimationMs,
  easing,
}: {
  embeddedWidth: number | undefined;
  embeddedResizing: boolean;
  isVertical: boolean;
  variant?: 'center' | 'side';
  zone: string;
  size: number;
  slotSize: string;
  gutterSize: string;
  panelOffset: string;
  leftZoneShown: boolean;
  rightSlotFilled: boolean;
  coverChanged: boolean;
  isResizing: boolean;
  layoutAnimationMs: number;
  easing: string;
}) => {
  const embeddedLayout = resolveEmbeddedContextPanelLayout({
    embeddedWidth,
    embeddedResizing,
    isVertical,
    gutterSize,
    layoutAnimationMs,
    easing,
  });
  const panelStyle: React.CSSProperties = embeddedLayout
    ? embeddedLayout.panelStyle
    : {
        ...(variant === 'center' ? null : isVertical
          ? { height: slotSize, maxHeight: '100%' }
          : { width: slotSize, maxWidth: '100%' }),
        transitionDuration: coverChanged || isResizing ? '0ms' : `${layoutAnimationMs}ms`,
        transitionTimingFunction: easing,
      };
  const cardSize = embeddedLayout ? embeddedLayout.cardWidth : `calc(${size}px - ${gutterSize})`;
  const cardStyle: React.CSSProperties = {
    ...(isVertical
      ? {
          height: variant === 'center' ? 'calc(100% - 0.5rem)' : cardSize,
          width: `calc(100% - ${(leftZoneShown ? 0 : 0.5) + (rightSlotFilled ? 0 : 0.375)}rem)`,
        }
      : { width: cardSize }),
    ...(zone === 'right' ? { marginInlineStart: `calc(0.5rem + ${panelOffset})` } : null),
    transitionDuration: embeddedLayout ? embeddedLayout.transitionDuration : (isResizing ? '0ms' : `${layoutAnimationMs}ms`),
    transitionTimingFunction: easing,
  };
  return {
    panelStyle,
    cardSize,
    cardStyle,
    suppressTransition: embeddedLayout?.suppressTransition ?? false,
  };
};
