import React from 'react';
import { ContextPanel } from '@/components/layout/ContextPanel';
import { ContextPanelRail } from '@/components/layout/ContextPanelRail';
import { ContextSurfacePanes } from '@/components/layout/ContextSurfacePanes';
import { ProjectActionsProvider } from '@/components/layout/ProjectActionsProvider';
import { ZoneDropOverlay } from '@/components/layout/ZoneDropOverlay';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { RailDock } from '@/lib/workspace/zones';
import { IpadSidebarResizeHandle } from './IpadSidebarResizeHandle';
import type { useIpadSidebarResize } from './ipadSidebarResize';

type ResizeControl = ReturnType<typeof useIpadSidebarResize>;

const TOUCH_RESIZE = '[&_[data-context-zone]>[role=separator]]:touch-none [&_[data-context-zone]>[role=separator]]:active:bg-[var(--interactive-border)]';
const SAFE_TOP: React.CSSProperties = { paddingTop: 'var(--oc-safe-area-top, 0px)' };

export const MobileHybridWorkspaceAside: React.FC<{
  panelIsOpen: boolean;
  expanded: boolean;
  covering: boolean;
  width: number;
  writeWidthRef: React.RefObject<((width: number) => void) | null>;
  leftResize: ResizeControl;
  rightResize: ResizeControl;
}> = ({ panelIsOpen, expanded, covering, width, writeWidthRef, leftResize, rightResize }) => {
  const { t } = useI18n();
  const resizing = rightResize.isResizing || leftResize.isResizing;
  const handle = expanded ? leftResize : rightResize;

  return (
    <aside
      ref={rightResize.asideRef}
      className={cn(
        'flex h-full shrink-0 flex-col overflow-hidden bg-background',
        covering ? 'absolute inset-y-0 inset-e-0 z-20' : 'relative',
      )}
      style={SAFE_TOP}
      aria-hidden={!panelIsOpen}
      data-page-scroll-lock="true"
    >
      <div className={cn('flex min-h-0 flex-1 flex-col', resizing && 'pointer-events-none')}>
        <ErrorBoundary>
          <ContextPanel embedded={{ hostRef: rightResize.asideRef, width, resizing, writeWidthRef }} />
        </ErrorBoundary>
      </div>
      {panelIsOpen ? (
        <IpadSidebarResizeHandle
          side="right"
          isResizing={handle.isResizing}
          ariaLabel={t(expanded ? 'sidebar.resize.leftPanelAria' : 'sidebar.resize.rightPanelAria')}
          handleProps={handle.handleProps}
        />
      ) : null}
    </aside>
  );
};

const MobileHybridWorkspaceRail: React.FC<{ dock: RailDock }> = ({ dock }) => (
  <div
    className={cn('flex shrink-0 bg-background border-edge', dock === 'bottom' ? 'w-full border-t' : 'h-full w-11 flex-col border-s')}
    style={dock === 'bottom' ? undefined : SAFE_TOP}
    data-page-scroll-lock="true"
  >
    <ErrorBoundary><ContextPanelRail /></ErrorBoundary>
  </div>
);

export const MobileHybridWorkspaceShell: React.FC<{
  isHybridTablet: boolean;
  railDock: RailDock;
  children: React.ReactNode;
}> = ({ isHybridTablet, railDock, children }) => (
  isHybridTablet ? (
    <ProjectActionsProvider>
      <div className={cn('flex h-full min-w-0 flex-1', railDock === 'bottom' && 'flex-col')} data-page-scroll-lock="true">
        <div className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden" data-page-scroll-lock="true" data-workspace-row="true">
          <div className={cn('flex h-full shrink-0', TOUCH_RESIZE)} style={SAFE_TOP}>
            <ErrorBoundary><ContextPanel zone="left" /></ErrorBoundary>
          </div>
          {children}
        </div>
        <MobileHybridWorkspaceRail dock={railDock} />
      </div>
      <ContextSurfacePanes />
      <ZoneDropOverlay />
    </ProjectActionsProvider>
  ) : (
    <>{children}</>
  )
);

export const MobileHybridBottomPanel: React.FC<{ isHybridTablet: boolean }> = ({ isHybridTablet }) => (
  isHybridTablet ? <div className={cn('contents', TOUCH_RESIZE)}><ErrorBoundary><ContextPanel zone="bottom" /></ErrorBoundary></div> : null
);
