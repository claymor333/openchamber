import React from 'react';

import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { useI18n } from '@/lib/i18n';
import { LAYOUT_ANIMATION_EASING } from '@/lib/layoutAnimation';
import { cn } from '@/lib/utils';
import { IpadSidebarResizeHandle } from './IpadSidebarResizeHandle';
import type { useIpadPanelSlide, useIpadSidebarResize } from './ipadSidebarResize';
import { useTabletSidebarPeek } from './useTabletSidebarPeek';

const PEEK_CLASS = 'absolute inset-s-0 bottom-0 z-[25] flex flex-col border-e border-t border-edge bg-background shadow-xl';
const BELOW_HEADER = 'calc(var(--oc-mobile-header-top, 0px) + var(--oc-mobile-header-height))';

export const TabletSessionsColumn: React.FC<{
  resize: ReturnType<typeof useIpadSidebarResize>;
  slide: ReturnType<typeof useIpadPanelSlide>;
  width: number;
  isOpen: boolean;
  className: string;
  isHybridTablet: boolean;
  isCovered: boolean;
  children: (isShown: boolean) => React.ReactNode;
}> = ({ resize, slide, width, isOpen, className, isHybridTablet, isCovered, children }) => {
  const { t, direction } = useI18n();
  const offStart = direction === 'rtl' ? '100%' : '-100%';
  const peek = useTabletSidebarPeek({
    isAvailable: isHybridTablet && !slide.placed && !isCovered,
    listWidth: resize.width,
    isRightToLeft: direction === 'rtl',
  });
  const isPeeking = peek.state !== false;
  const isPaused = isHybridTablet && !slide.placed && !isPeeking;

  return (
    <aside
      ref={resize.asideRef}
      className={cn('oc-ipad-sidebar relative flex h-full shrink-0 flex-col', !isPeeking && 'overflow-hidden')}
      style={{
        width,
        minWidth: width,
        maxWidth: width,
        ['--oc-ipad-sidebar-width' as string]: `${resize.width}px`,
        overflowX: isPeeking ? undefined : 'clip',
      }}
      aria-hidden={!isOpen && !isPeeking}
      data-page-scroll-lock={isPeeking ? undefined : 'true'}
    >
      <div
        ref={(element) => { peek.overlayRef.current = element; }}
        data-sidebar-peek={peek.state || undefined}
        className={isPeeking ? PEEK_CLASS : className}
        style={isPeeking ? {
          width: 'var(--oc-ipad-sidebar-width)',
          top: BELOW_HEADER,
          overflowX: 'hidden',
          animation: peek.animationMs > 0
            ? `oc-sidebar-peek-${peek.state} ${peek.animationMs}ms ${LAYOUT_ANIMATION_EASING} forwards`
            : undefined,
          // SAFETY: a CSS custom property, which `CSSProperties` has no key for.
          ['--oc-peek-offset' as string]: offStart,
        } : {
          width: 'var(--oc-ipad-sidebar-width)',
          overflowX: 'hidden',
          paddingTop: 'var(--oc-mobile-header-top, 0px)',
          translate: slide.inPlace ? undefined : offStart,
          contentVisibility: isPaused ? 'hidden' : undefined,
        }}
        inert={isPaused || undefined}
        onPointerEnter={isPeeking ? peek.overlayHandlers.onPointerEnter : undefined}
        onPointerLeave={isPeeking ? peek.overlayHandlers.onPointerLeave : undefined}
        onAnimationEnd={isPeeking ? peek.overlayHandlers.onAnimationEnd : undefined}
      >
        <ErrorBoundary>
          {children(slide.placed || isPeeking)}
        </ErrorBoundary>
      </div>
      {isOpen ? (
        <IpadSidebarResizeHandle
          side="left"
          isResizing={resize.isResizing}
          ariaLabel={t('sidebar.resize.leftPanelAria')}
          handleProps={resize.handleProps}
        />
      ) : null}
    </aside>
  );
};
