import React from 'react';
import { ContextPanel } from '@/components/layout/ContextPanel';
import { ContextPanelRail } from '@/components/layout/ContextPanelRail';
import { ContextSurfacePanes } from '@/components/layout/ContextSurfacePanes';
import { ProjectActionsProvider } from '@/components/layout/ProjectActionsProvider';
import { ZoneDropOverlay } from '@/components/layout/ZoneDropOverlay';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import type { MobileChangesInitialDiff } from '@/hooks/useMobileChangesNavigation';
import type { ProjectRef } from '@/lib/projectContextApi';
import type { MobileWorkspaceTab } from '@/lib/mobileWorkspaceTabs';
import { cn } from '@/lib/utils';
import { IpadSidebarResizeHandle } from './IpadSidebarResizeHandle';
import { MobileWorkspaceDrawer } from './MobileWorkspaceDrawer';
import type { MobileChangesCommitRequest } from './mobileChangesCommitRequest';

type SidebarStyle = React.CSSProperties & { '--oc-ipad-sidebar-width': string };

type ResizeControl = {
  asideRef: React.RefObject<HTMLElement | null>;
  isResizing: boolean;
  handleProps: {
    onPointerDown: (event: React.PointerEvent) => void;
    onPointerMove: (event: React.PointerEvent) => void;
    onPointerUp: (event: React.PointerEvent) => void;
    onPointerCancel: (event: React.PointerEvent) => void;
  };
};

export const MobileHybridWorkspaceAside: React.FC<{
  isHybridTablet: boolean;
  panelIsOpen: boolean;
  isExpandedHybridPanel: boolean;
  hybridPanelUnexpanding: boolean;
  setHybridPanelUnexpanding: (value: boolean) => void;
  workspacePanelWidth: number;
  contextPanelEmbeddedWidth: number;
  legacyWorkspacePanelWidth: number;
  liveRightResizeWidth: number;
  leftResize: ResizeControl;
  rightResize: ResizeControl;
  workspaceAsPanel: boolean;
  workspaceOpen: boolean;
  workspaceSlide: { placed: boolean; inPlace: boolean };
  offEnd: string;
  closeWorkspace: () => void;
  workspaceTab: MobileWorkspaceTab;
  setWorkspaceTab: (tab: MobileWorkspaceTab) => void;
  registerPreviewBackHandler: (handler: (() => boolean) | null) => void;
  pendingChangesDiff: MobileChangesInitialDiff | null;
  pendingChangesCommit: MobileChangesCommitRequest | null;
  setOpenPlan: (plan: { id: string; title: string; projectRef: ProjectRef } | null) => void;
  setOpenReceivedPage: (page: { receivedId: string; title: string } | null) => void;
  leftPanelAriaLabel: string;
  rightPanelAriaLabel: string;
}> = ({
  isHybridTablet,
  panelIsOpen,
  isExpandedHybridPanel,
  hybridPanelUnexpanding,
  setHybridPanelUnexpanding,
  workspacePanelWidth,
  contextPanelEmbeddedWidth,
  legacyWorkspacePanelWidth,
  liveRightResizeWidth,
  leftResize,
  rightResize,
  workspaceAsPanel,
  workspaceOpen,
  workspaceSlide,
  offEnd,
  closeWorkspace,
  workspaceTab,
  setWorkspaceTab,
  registerPreviewBackHandler,
  pendingChangesDiff,
  pendingChangesCommit,
  setOpenPlan,
  setOpenReceivedPage,
  leftPanelAriaLabel,
  rightPanelAriaLabel,
}) => {
  const contextPanelStyle: SidebarStyle = {
    width: workspacePanelWidth,
    minWidth: workspacePanelWidth,
    maxWidth: workspacePanelWidth,
    '--oc-ipad-sidebar-width': `${contextPanelEmbeddedWidth}px`,
    overflowX: 'clip',
    paddingTop: 'var(--oc-safe-area-top, 0px)',
    transitionProperty: (rightResize.isResizing || leftResize.isResizing) ? 'none' : 'width, min-width, max-width',
    transitionDuration: '200ms',
    transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
  };

  const showResizeHandle = isHybridTablet
    ? (Boolean(workspacePanelWidth) && panelIsOpen)
    : (workspaceAsPanel && workspaceOpen);

  return (
    <aside
      ref={rightResize.asideRef}
      className={cn(
        'flex h-full shrink-0 flex-col overflow-hidden',
        isHybridTablet
          ? cn(
              'bg-background will-change-[width] motion-reduce:transition-none',
              (isExpandedHybridPanel || hybridPanelUnexpanding) ? 'absolute inset-y-0 inset-e-11 z-20' : 'relative',
              hybridPanelUnexpanding && 'pointer-events-none',
            )
          : 'relative',
      )}
      style={isHybridTablet
        ? contextPanelStyle
        : {
            width: legacyWorkspacePanelWidth,
            minWidth: legacyWorkspacePanelWidth,
            maxWidth: legacyWorkspacePanelWidth,
            '--oc-ipad-sidebar-width': `${liveRightResizeWidth}px`,
            overflowX: 'clip',
          } as SidebarStyle}
      aria-hidden={isHybridTablet ? !workspacePanelWidth : !legacyWorkspacePanelWidth}
      data-page-scroll-lock="true"
      onTransitionEnd={(event) => {
        if (event.target === event.currentTarget && event.propertyName === 'width' && hybridPanelUnexpanding) {
          setHybridPanelUnexpanding(false);
        }
      }}
    >
      <div
        className={cn(
          'flex h-full min-h-0 shrink-0 flex-col motion-reduce:transition-none',
          isHybridTablet
            ? cn(
                'transition-opacity duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
                rightResize.isResizing && 'pointer-events-none',
                !workspacePanelWidth && 'pointer-events-none select-none opacity-0',
              )
            : cn(
                'transition-[translate] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
                workspaceAsPanel && 'border-s border-edge bg-background',
                rightResize.isResizing && 'pointer-events-none',
                !workspaceSlide.inPlace && 'pointer-events-none select-none',
              ),
        )}
        style={isHybridTablet
          ? { width: '100%', overflowX: 'hidden' }
          : { width: 'var(--oc-ipad-sidebar-width)', overflowX: 'hidden', paddingTop: 'var(--oc-safe-area-top, 0px)', translate: workspaceSlide.inPlace ? undefined : offEnd }}
      >
        <ErrorBoundary>
          {isHybridTablet ? (
            <ContextPanel
              embeddedWidth={contextPanelEmbeddedWidth}
              embeddedResizing={rightResize.isResizing || leftResize.isResizing}
            />
          ) : (
            <MobileWorkspaceDrawer
              open={workspaceAsPanel ? workspaceSlide.placed : workspaceOpen}
              closing={!workspaceOpen}
              onClose={closeWorkspace}
              tab={workspaceTab}
              onTabChange={setWorkspaceTab}
              registerPreviewBackHandler={registerPreviewBackHandler}
              pendingChangesDiff={pendingChangesDiff}
              pendingChangesCommit={pendingChangesCommit}
              onOpenPlan={setOpenPlan}
              onOpenReceivedPage={setOpenReceivedPage}
              variant={workspaceAsPanel ? 'panel' : 'drawer'}
            />
          )}
        </ErrorBoundary>
      </div>
      {showResizeHandle ? (
        isHybridTablet && isExpandedHybridPanel ? (
          <IpadSidebarResizeHandle
            side="right"
            isResizing={leftResize.isResizing}
            ariaLabel={leftPanelAriaLabel}
            handleProps={leftResize.handleProps}
          />
        ) : (
          <IpadSidebarResizeHandle
            side="right"
            isResizing={rightResize.isResizing}
            ariaLabel={rightPanelAriaLabel}
            handleProps={rightResize.handleProps}
          />
        )
      ) : null}
    </aside>
  );
};

export const MobileHybridWorkspaceShell: React.FC<{
  isHybridTablet: boolean;
  children: React.ReactNode;
}> = ({ isHybridTablet, children }) => (
  isHybridTablet ? (
    <ProjectActionsProvider>
      <div className="flex h-full min-w-0 flex-1 overflow-hidden" data-page-scroll-lock="true" data-workspace-row="true">
        <div className="flex h-full shrink-0" style={{ paddingTop: 'var(--oc-safe-area-top, 0px)' }}>
          <ErrorBoundary><ContextPanel zone="left" /></ErrorBoundary>
        </div>
        {children}
      </div>
      <ContextSurfacePanes />
      <ZoneDropOverlay />
    </ProjectActionsProvider>
  ) : (
    <>{children}</>
  )
);

export const MobileHybridBottomPanel: React.FC<{ isHybridTablet: boolean }> = ({ isHybridTablet }) => (
  isHybridTablet ? <ErrorBoundary><ContextPanel zone="bottom" /></ErrorBoundary> : null
);

export const MobileHybridWorkspaceRail: React.FC = () => (
  <div
    className="flex h-full w-11 shrink-0 flex-col border-s border-edge bg-background"
    style={{ paddingTop: 'var(--oc-safe-area-top, 0px)' }}
    data-page-scroll-lock="true"
  >
    <ErrorBoundary><ContextPanelRail /></ErrorBoundary>
  </div>
);
