import { useHybridTabletLayout } from '@/hooks/useHybridTabletLayout';
import React from 'react';

import { Icon } from '@/components/icon/Icon';
import { useWorkStatusToggle } from '@/components/layout/useWorkStatusToggle';
import { useI18n } from '@/lib/i18n';
import type { Session } from '@/lib/opencode/model';
import { cn } from '@/lib/utils';
import { useMultiRunTitle } from '@/lib/multirun/useMultiRuns';
import { useDirectoryStore } from '@/stores/useDirectoryStore';
import { useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
import { useUIStore } from '@/stores/useUIStore';
import { useGitBranchLabel, useGitStore, useIsGitRepo } from '@/stores/useGitStore';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { useSessionSelector } from '@/sync/sync-context';


import { releaseTextFocus } from '@/hooks/keyboard-shortcut-dom';
import { MobileSessionMetadataButton } from './MobileSessionMetadata';
import { MobileHeaderSessionTabs } from './MobileHeaderSessionTabs';
import { MobileSessionSwitcher } from './MobileSessionSwitcher';
import { SessionSwipePreviewLabel } from './SessionSwipePreviewLabel';
import { useSessionTabsShown } from '@/hooks/useSessionTabsShown';
import { useWidthAtLeast } from '@/hooks/useWidthAtLeast';
import { useHeaderSessionSwipe } from '@/hooks/useHeaderSessionSwipe';
import { MOBILE_HEADER_BUTTON_CLASS } from '@/components/ui/mobileHeader';

const selectSessionTitle = (session: Session | undefined) => session?.title?.trim() || null;
const selectLiveSessionTitle = (session: Session | undefined) => (session ? session.title?.trim() ?? '' : null);

const keepTextFocus = (event: React.MouseEvent) => event.preventDefault();

const TABS_MIN_WIDTH = 216;

export const MobileHeader: React.FC<{
  onOpenSessions: () => void;
  onOpenWorkspace: () => void;
  workspaceIsOpen?: boolean;
  compactTitle?: boolean;
  placement?: 'top' | 'bottom';
  isCovered?: boolean;
}> = ({ onOpenSessions, onOpenWorkspace, workspaceIsOpen = false, compactTitle = false, placement = 'top', isCovered = false }) => {
  const { t } = useI18n();
  const isBottom = placement === 'bottom';
  const [metadataOpen, setMetadataOpen] = React.useState(false);
  const [switcherOpen, setSwitcherOpen] = React.useState(false);
  const titleRef = React.useRef<HTMLElement>(null);
  const currentDirectory = useDirectoryStore((state) => state.currentDirectory);
  const currentSessionId = useSessionUIStore((state) => state.currentSessionId);
  const currentSessionDirectory = useSessionUIStore(
    React.useCallback((state) => (currentSessionId ? state.getDirectoryForSession(currentSessionId) : null), [currentSessionId]),
  );
  const effectiveDirectory = currentSessionDirectory || currentDirectory;
  const liveSessionTitle = useSessionSelector(currentSessionId, effectiveDirectory || undefined, selectLiveSessionTitle);
  const isNewSessionDraftOpen = useSessionUIStore((state) => Boolean(state.newSessionDraft?.open));
  const { isHybridTablet } = useHybridTabletLayout();
  const workStatus = useWorkStatusToggle(false);
  const isGitRepo = useIsGitRepo(effectiveDirectory || null);
  const hasUncommittedChanges = useGitStore((state) => {
    if (!effectiveDirectory || isGitRepo !== true) return false;
    const status = state.directories.get(effectiveDirectory)?.status;
    return Boolean(status && !status.isClean);
  });

  const runOverviewKey = useUIStore((state) => state.runOverviewKey);
  const runTitle = useMultiRunTitle(runOverviewKey);
  const globalSessionTitle = useGlobalSessionsStore((state) => (
    currentSessionId && liveSessionTitle === null && !runOverviewKey
      ? selectSessionTitle(state.entityById.get(currentSessionId))
      : null
  ));
  const primaryLabel = (runOverviewKey ? runTitle : null)
    || liveSessionTitle
    || globalSessionTitle
    || (currentSessionId ? t('mobile.sessions.untitled') : t('sessions.switcher.draftTitle'));
  const gitBranchForDirectory = useGitBranchLabel(effectiveDirectory || null);
  const sessionWorktreeBranch = useSessionUIStore((state) => {
    if (!currentSessionId) return null;
    return state.worktreeMetadata.get(currentSessionId)?.branch?.trim() ?? null;
  });
  const currentBranchLabel = gitBranchForDirectory || sessionWorktreeBranch;
  const showBranchLine = Boolean((isHybridTablet || isBottom) && currentBranchLabel && currentSessionId && !runOverviewKey);

  React.useEffect(() => {
    setMetadataOpen(false);
    setSwitcherOpen(false);
  }, [currentSessionId, effectiveDirectory]);

  if (switcherOpen && isCovered && isHybridTablet) setSwitcherOpen(false);

  const handleOpenSessions = React.useCallback(() => {
    setMetadataOpen(false);
    setSwitcherOpen(false);
    if (isBottom) releaseTextFocus();
    onOpenSessions();
  }, [isBottom, onOpenSessions]);

  const handleMetadataOpenChange = React.useCallback((value: boolean | ((open: boolean) => boolean)) => {
    if (isBottom) releaseTextFocus();
    setMetadataOpen((current) => {
      const next = typeof value === 'function' ? value(current) : value;
      if (next) setSwitcherOpen(false);
      return next;
    });
  }, [isBottom]);

  const tabsWanted = useSessionTabsShown() && !isBottom && !runOverviewKey;
  const [measureTabs, tabsFit] = useWidthAtLeast<HTMLDivElement>(TABS_MIN_WIDTH, TABS_MIN_WIDTH - 12);
  const bindTitle = React.useCallback((element: HTMLButtonElement | null) => { titleRef.current = element; }, []);

  const swipeEnabled = !isHybridTablet && !runOverviewKey && Boolean(currentSessionId);
  const swipe = useHeaderSessionSwipe({
    enabled: swipeEnabled,
    onSwipeStart: () => {
      setMetadataOpen(false);
      setSwitcherOpen(false);
    },
  });

  const toggleSwitcher = React.useCallback(() => {
    if (isBottom) releaseTextFocus();
    setSwitcherOpen((current) => {
      const next = !current;
      if (next) setMetadataOpen(false);
      return next;
    });
  }, [isBottom]);

  const toggleSwitcherAtTab = React.useCallback((activeTab: HTMLElement) => {
    titleRef.current = activeTab;
    toggleSwitcher();
  }, [toggleSwitcher]);

  const title = (
    <button
      ref={bindTitle}
      type="button"
      className={cn(
        'group/title flex min-w-0 items-center rounded-md px-2 text-start',
        showBranchLine ? 'max-h-none! self-stretch' : 'py-1.5',
        compactTitle ? 'shrink' : 'flex-1',
      )}
      aria-label={t('sessions.switcher.openAria')}
      aria-haspopup="dialog"
      aria-expanded={switcherOpen}
      onClick={toggleSwitcher}
      style={{ touchAction: 'manipulation' }}
    >
      <span className={cn('-mx-2 flex min-w-0 px-2', swipeEnabled && 'overflow-clip')}>
        <span ref={swipe.surfaceRef} className="oc-session-swipe-title flex min-w-0 flex-col items-stretch">
          <span className="flex min-w-0 items-center gap-1">
            <span dir="auto" className={cn('block min-w-0 truncate oc-ui-start-align typography-ui-label font-medium text-foreground', showBranchLine && 'leading-tight!')}>{primaryLabel}</span>
            <Icon
              name="arrow-down-s"
              className={cn(
                'size-4 shrink-0 text-muted-foreground transition-[rotate,color] duration-150 group-hover/title:text-foreground group-active/title:text-foreground motion-reduce:transition-none',
                switcherOpen && 'rotate-180 text-foreground',
              )}
            />
          </span>
          {showBranchLine ? (
            <span className="flex min-w-0 items-center gap-1 truncate typography-micro text-[10.5px] font-normal leading-tight text-muted-foreground">
              <Icon name="git-branch" className="h-3 w-3 flex-shrink-0 text-muted-foreground" />
              <span dir="auto" className="truncate">{currentBranchLabel}</span>
            </span>
          ) : null}
        </span>
      </span>
    </button>
  );

  return (
    <>
      <header
        data-theme-part="header"
        data-placement={placement}
        className={cn(
          'oc-mobile-header relative z-30 flex shrink-0 items-center gap-1',
          isBottom ? 'bg-background' : 'bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80',
          swipeEnabled && 'touch-pan-y **:touch-pan-y!',
        )}
        style={isBottom ? undefined : { paddingTop: 'var(--oc-mobile-header-top, 0px)' }}
        {...(swipeEnabled ? swipe.handlers : undefined)}
      >
        <div onMouseDown={isBottom ? keepTextFocus : undefined} className="oc-header-row flex min-h-[var(--oc-mobile-header-height)] w-full items-center gap-1">
          <button
            type="button"
            className={MOBILE_HEADER_BUTTON_CLASS}
            aria-label={t('mobile.sessions.openSheetAria')}
            onClick={handleOpenSessions}
            style={{ touchAction: 'manipulation' }}
          >
            <Icon name="list-unordered" className="size-5" />
          </button>

          {tabsWanted ? (
            <div ref={measureTabs} className="flex self-stretch min-w-0 flex-1 items-center" data-header-session-tabs="true">
              {tabsFit ? (
                <MobileHeaderSessionTabs
                  sessionId={currentSessionId}
                  sessionTitle={liveSessionTitle || globalSessionTitle}
                  shownTitle={primaryLabel}
                  switcherOpen={switcherOpen}
                  onToggleSwitcher={toggleSwitcherAtTab}
                />
              ) : title}
            </div>
          ) : title}

          {compactTitle && !tabsWanted ? <div className="min-w-0 flex-1" /> : null}

          {runOverviewKey ? null : (
            <MobileSessionMetadataButton
              open={metadataOpen}
              onOpenChange={handleMetadataOpenChange}
              currentSessionId={currentSessionId}
              effectiveDirectory={effectiveDirectory}
              isNewSessionDraftOpen={isNewSessionDraftOpen}
              placement={placement}
            />
          )}

          {isHybridTablet && !runOverviewKey ? (
            <button
              type="button"
              data-work-status-toggle="true"
              className={cn(
                MOBILE_HEADER_BUTTON_CLASS,
                workStatus.active ? 'text-foreground' : 'text-muted-foreground',
              )}
              aria-pressed={workStatus.active}
              aria-label={t('header.workStatusPanel.toggleAria')}
              title={workStatus.label}
              onClick={() => {
                setMetadataOpen(false);
                setSwitcherOpen(false);
                workStatus.toggle();
              }}
              style={{ touchAction: 'manipulation' }}
            >
              <Icon name="list-indefinite" className="size-5" />
            </button>
          ) : null}

          <button
            type="button"
            className={MOBILE_HEADER_BUTTON_CLASS}
            aria-label={workspaceIsOpen
              ? t('contextPanel.actions.closePanel')
              : t(hasUncommittedChanges ? 'mobile.header.openWorkspaceWithChangesAria' : 'mobile.header.openWorkspaceAria')}
            onClick={() => {
              setMetadataOpen(false);
              setSwitcherOpen(false);
              if (isBottom) releaseTextFocus();
              onOpenWorkspace();
            }}
            style={{ touchAction: 'manipulation' }}
          >
            <Icon name="pencil-ruler-2" className="size-5" />
            {hasUncommittedChanges ? (
              <span
                className="absolute inset-e-1 top-1 size-2.5 rounded-full border-2 border-[var(--background)] bg-[var(--status-warning)]"
                aria-hidden
              />
            ) : null}
          </button>
        </div>
        {swipeEnabled ? <SessionSwipePreviewLabel preview={swipe.preview} placement={placement} /> : null}
      </header>
      <MobileSessionSwitcher
        open={switcherOpen}
        onClose={() => setSwitcherOpen(false)}
        anchorRef={titleRef}
        placement={placement}
      />
    </>
  );
};
