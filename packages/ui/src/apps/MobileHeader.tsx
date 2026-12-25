import { useHybridTabletLayout } from '@/hooks/useHybridTabletLayout';
import React from 'react';

import { Icon } from '@/components/icon/Icon';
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


import { MobileSessionMetadataButton } from './MobileSessionMetadata';
import { MobileSessionSwitcher } from './MobileSessionSwitcher';
import { SessionSwipePreviewLabel } from './SessionSwipePreviewLabel';
import { useHeaderSessionSwipe } from '@/hooks/useHeaderSessionSwipe';
import { MOBILE_HEADER_BUTTON_CLASS } from '@/components/ui/mobileHeader';

const selectSessionTitle = (session: Session | undefined) => session?.title?.trim() || null;
const selectLiveSessionTitle = (session: Session | undefined) => (session ? session.title?.trim() ?? '' : null);

const keepTextFocus = (event: React.MouseEvent) => event.preventDefault();
const releaseTextFocus = () => {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
};

export const MobileHeader: React.FC<{
  onOpenSessions: () => void;
  onOpenWorkspace: () => void;
  compactTitle?: boolean;
  placement?: 'top' | 'bottom';
}> = ({ onOpenSessions, onOpenWorkspace, compactTitle = false, placement = 'top' }) => {
  const { t } = useI18n();
  const isBottom = placement === 'bottom';
  const [metadataOpen, setMetadataOpen] = React.useState(false);
  const [switcherOpen, setSwitcherOpen] = React.useState(false);
  const titleRef = React.useRef<HTMLButtonElement>(null);
  const currentDirectory = useDirectoryStore((state) => state.currentDirectory);
  const currentSessionId = useSessionUIStore((state) => state.currentSessionId);
  const currentSessionDirectory = useSessionUIStore(
    React.useCallback((state) => (currentSessionId ? state.getDirectoryForSession(currentSessionId) : null), [currentSessionId]),
  );
  const effectiveDirectory = currentSessionDirectory || currentDirectory;
  const liveSessionTitle = useSessionSelector(currentSessionId, effectiveDirectory || undefined, selectLiveSessionTitle);
  const isNewSessionDraftOpen = useSessionUIStore((state) => Boolean(state.newSessionDraft?.open));
  const { isHybridTablet } = useHybridTabletLayout();
  const workStatusPanelEnabled = useUIStore((state) => state.workStatusPanelEnabled);
  const setWorkStatusPanelEnabled = useUIStore((state) => state.setWorkStatusPanelEnabled);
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
        style={isBottom ? undefined : { paddingTop: 'var(--oc-safe-area-top, 0px)' }}
        {...(swipeEnabled ? swipe.handlers : undefined)}
      >
        <div onMouseDown={isBottom ? keepTextFocus : undefined} className="oc-header-row flex h-[var(--oc-header-height,56px)] w-full items-center gap-1">
          <button
            type="button"
            className={MOBILE_HEADER_BUTTON_CLASS}
            aria-label={t('mobile.sessions.openSheetAria')}
            onClick={handleOpenSessions}
            style={{ touchAction: 'manipulation' }}
          >
            <Icon name="list-unordered" className="size-5" />
          </button>

          <button
            ref={titleRef}
            type="button"
            className={cn(
              'flex min-w-0 items-center rounded-lg px-2 py-1.5 text-start transition-colors active:bg-interactive-active focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              compactTitle ? 'shrink' : 'flex-1',
              swipeEnabled && 'overflow-clip',
            )}
            aria-label={t('sessions.switcher.openAria')}
            aria-haspopup="dialog"
            aria-expanded={switcherOpen}
            onClick={toggleSwitcher}
            style={{ touchAction: 'manipulation' }}
          >
            <span ref={swipe.surfaceRef} className="oc-session-swipe-title flex min-w-0 flex-col items-stretch gap-0.5">
              <span className="flex min-w-0 items-center gap-1">
                <span dir="auto" className="block min-w-0 truncate oc-ui-start-align typography-ui-label font-medium text-foreground">{primaryLabel}</span>
                <Icon
                  name="arrow-down-s"
                  className={cn(
                    'size-4 shrink-0 text-muted-foreground transition-transform duration-150',
                    switcherOpen && 'rotate-180',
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
          </button>

          {compactTitle ? <div className="min-w-0 flex-1" /> : null}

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

          {isHybridTablet ? (
            <button
              type="button"
              data-work-status-toggle="true"
              className={cn(
                MOBILE_HEADER_BUTTON_CLASS,
                workStatusPanelEnabled ? 'text-foreground' : 'text-muted-foreground',
              )}
              aria-pressed={workStatusPanelEnabled}
              aria-label={t('header.workStatusPanel.toggleAria')}
              title={workStatusPanelEnabled ? t('header.workStatusPanel.hide') : t('header.workStatusPanel.show')}
              onClick={() => {
                setMetadataOpen(false);
                setSwitcherOpen(false);
                setWorkStatusPanelEnabled(!workStatusPanelEnabled);
              }}
              style={{ touchAction: 'manipulation' }}
            >
              <Icon name="list-indefinite" className="size-5" />
            </button>
          ) : null}

          <button
            type="button"
            className={MOBILE_HEADER_BUTTON_CLASS}
            aria-label={hasUncommittedChanges
              ? t('mobile.header.openWorkspaceWithChangesAria')
              : t('mobile.header.openWorkspaceAria')}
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
                className="absolute inset-e-1.5 top-1.5 size-2.5 rounded-full border-2 border-[var(--background)] bg-[var(--status-warning)]"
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
