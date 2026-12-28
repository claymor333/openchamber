import React from 'react';

import { Icon } from '@/components/icon/Icon';
import { MoveSessionDialog } from '@/components/session/MoveSessionDialog';
import { SessionMenuItemHint } from '@/components/session/SessionMenuItemHint';
import { handleSessionRenameKeyDown } from '@/components/session/sessionRenameKeyboard';
import { archiveUndoToastOptions, collectSessionSubtreeIds, deleteSessionsAfterUndo } from '@/components/session/sidebar/sessions/sessionSubtreeActions';
import { useSessionMarkdownExport } from '@/components/session/sidebar/sessions/useSessionMarkdownExport';
import { toast } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useI18n } from '@/lib/i18n';
import { useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { HeaderSessionActionsMenuItems } from './HeaderSessionActionsMenuItems';
import type { SessionTabMenuArgs } from './SessionTabsStrip';

export function useHeaderSessionActions({ currentSessionId, sessionTitle, shownTitle }: {
  currentSessionId: string | null;
  sessionTitle: string | null;
  shownTitle: string;
}) {
  const { t } = useI18n();
  const updateSessionTitle = useSessionUIStore((state) => state.updateSessionTitle);
  const archiveSessions = useSessionUIStore((state) => state.archiveSessions);
  const deleteSessions = useSessionUIStore((state) => state.deleteSessions);
  const [isRenaming, setIsRenaming] = React.useState(false);
  const pendingRenameRef = React.useRef<string | null>(null);
  const [titleDraft, setTitleDraft] = React.useState('');
  const [moveSessionTarget, setMoveSessionTarget] = React.useState<{ sessionId: string; directory: string } | null>(null);
  const sessionExport = useSessionMarkdownExport();
  const [pendingDeleteSessionId, setPendingDeleteSessionId] = React.useState<string | null>(null);
  const pendingDeleteSessionTitle = useGlobalSessionsStore((state) => (pendingDeleteSessionId
    ? state.entityById.get(pendingDeleteSessionId)?.title?.trim() || null
    : null)) ?? t('sessions.sidebar.session.untitled');
  const renameFormRef = React.useRef<HTMLFormElement | null>(null);
  const renameOpenRef = React.useRef(false);
  renameOpenRef.current = isRenaming;

  const beginRename = React.useCallback(() => {
    if (!currentSessionId) return;
    renameOpenRef.current = true;
    setTitleDraft(sessionTitle?.trim() || shownTitle);
    setIsRenaming(true);
  }, [currentSessionId, sessionTitle, shownTitle]);

  const beginRenameRef = React.useRef(beginRename);
  beginRenameRef.current = beginRename;

  const focusRenameInput = React.useCallback((node: HTMLInputElement | null) => {
    if (!node) return;
    node.focus();
    node.select();
  }, []);

  React.useEffect(() => {
    setPendingDeleteSessionId(null);
    if (currentSessionId && pendingRenameRef.current === currentSessionId) {
      pendingRenameRef.current = null;
      beginRenameRef.current();
      return;
    }
    setIsRenaming(false);
    setTitleDraft('');
  }, [currentSessionId]);

  const saveRename = React.useCallback(async () => {
    if (!currentSessionId) return;
    const title = titleDraft.trim();
    if (title && title !== sessionTitle?.trim()) {
      await updateSessionTitle(currentSessionId, title);
    }
    setIsRenaming(false);
  }, [currentSessionId, sessionTitle, titleDraft, updateSessionTitle]);

  React.useEffect(() => {
    if (!isRenaming) return;
    const handleDocumentMouseDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target || !renameFormRef.current?.contains(target)) {
        void saveRename();
      }
    };
    document.addEventListener('mousedown', handleDocumentMouseDown);
    return () => document.removeEventListener('mousedown', handleDocumentMouseDown);
  }, [isRenaming, saveRename]);

  const runRetentionAction = React.useCallback(async (action: 'archive' | 'delete', sessionId: string) => {
    const ids = [sessionId, ...collectSessionSubtreeIds(sessionId, [], action === 'delete')];
    const reopenId = useSessionUIStore.getState().currentSessionId === sessionId ? sessionId : null;
    if (action === 'delete') {
      const result = await deleteSessionsAfterUndo({ ids, message: t('sessions.sidebar.session.delete.success'), remove: deleteSessions }, t);
      if (result && result.failedIds.length > 0) toast.error(t('sessions.sidebar.session.delete.error'));
      return;
    }
    const { archivedIds, failedIds } = await archiveSessions(ids);
    if (failedIds.length > 0) {
      toast.error(t('sessions.sidebar.session.archive.error'));
      return;
    }
    toast.success(t('sessions.sidebar.session.archive.success'), archiveUndoToastOptions(archivedIds, reopenId, t));
  }, [archiveSessions, deleteSessions, t]);

  const confirmDelete = async () => {
    if (!pendingDeleteSessionId) return;
    setPendingDeleteSessionId(null);
    await runRetentionAction('delete', pendingDeleteSessionId);
  };

  const requestRename = React.useCallback((sessionId: string) => { pendingRenameRef.current = sessionId; }, []);
  const handleMenuOpenChangeComplete = (open: boolean) => {
    if (!open && pendingRenameRef.current && pendingRenameRef.current === currentSessionId) {
      pendingRenameRef.current = null;
      beginRename();
    }
  };
  const menuReturnsFocus = React.useCallback(() => !renameOpenRef.current, []);

  const exportSession = sessionExport.requestExport;
  const menuActions = React.useCallback((sessionId: string) => ({
    sessionId,
    onExport: exportSession,
    onMoveSession: (id: string, directory: string) => setMoveSessionTarget({ sessionId: id, directory }),
    onArchive: () => void runRetentionAction('archive', sessionId),
    onDelete: () => setPendingDeleteSessionId(sessionId),
  }), [exportSession, runRetentionAction]);

  const renderTabMenu = React.useCallback(({ session, open, isActive, select, closeOtherTabs, touch, components }: SessionTabMenuArgs) => {
    const { Item, Separator } = components;
    return (
      <>
        <SessionMenuItemHint hint={t('sessions.sidebar.session.menuHint.closeOtherTabs')}>
          <Item onClick={closeOtherTabs} className="[&>svg]:me-1">
            <Icon name="close-circle" className="me-1 h-4 w-4" />{t('header.sessionTabs.closeOtherTabs')}
          </Item>
        </SessionMenuItemHint>
        <Separator />
        <HeaderSessionActionsMenuItems
          {...menuActions(session.id)}
          open={open}
          slots={components}
          touch={touch}
          onRename={() => { if (!isActive) select(); requestRename(session.id); }}
        />
      </>
    );
  }, [menuActions, requestRename, t]);

  const renderRenameForm = ({ inputClassName, buttonClassName = 'shrink-0 text-muted-foreground transition-colors hover:text-foreground' }: {
    inputClassName: string;
    buttonClassName?: string;
  }) => (
    <form
      ref={renameFormRef}
      data-session-rename-form="header"
      className="flex w-full min-w-0 items-center gap-2 leading-tight"
      onPointerDown={(event) => event.stopPropagation()}
      onSubmit={(event) => {
        event.preventDefault();
        void saveRename();
      }}
    >
      <input
        ref={focusRenameInput}
        value={titleDraft}
        onChange={(event) => setTitleDraft(event.target.value)}
        onKeyDown={(event) => handleSessionRenameKeyDown(event, () => setIsRenaming(false))}
        placeholder={t('sessions.sidebar.session.menu.rename')}
        className={inputClassName}
      />
      <button
        type="submit"
        aria-label={t('sessions.sidebar.session.rename.save')}
        title={t('sessions.sidebar.session.rename.save')}
        className={buttonClassName}
      >
        <Icon name="check" className="size-4" />
      </button>
      <button
        type="button"
        onClick={() => setIsRenaming(false)}
        aria-label={t('sessions.sidebar.session.rename.cancel')}
        title={t('sessions.sidebar.session.rename.cancel')}
        className={buttonClassName}
      >
        <Icon name="close" className="size-4" />
      </button>
    </form>
  );

  const dialogs = (
    <>
      {moveSessionTarget ? (
        <MoveSessionDialog
          open
          onOpenChange={(open) => { if (!open) setMoveSessionTarget(null); }}
          sessionId={moveSessionTarget.sessionId}
          sourceDirectory={moveSessionTarget.directory}
        />
      ) : null}
      {sessionExport.dialog}
      <Dialog open={pendingDeleteSessionId !== null} onOpenChange={(open) => { if (!open) setPendingDeleteSessionId(null); }}>
        <DialogContent showCloseButton={false} className="max-w-sm gap-5">
          <DialogHeader>
            <DialogTitle>{t('sessions.sidebar.dialogs.deleteSession.title')}</DialogTitle>
            <DialogDescription>{t('sessions.sidebar.dialogs.deleteSession.single', { sessionTitle: pendingDeleteSessionTitle })}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setPendingDeleteSessionId(null)}>
              {t('sessions.sidebar.dialogs.cancel')}
            </Button>
            <Button variant="destructive-confirm" size="sm" onClick={() => void confirmDelete()}>
              {t('sessions.sidebar.bulkActions.delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );

  return {
    isRenaming, beginRename, requestRename, runRetentionAction, menuActions,
    renderTabMenu, renderRenameForm, handleMenuOpenChangeComplete, menuReturnsFocus, dialogs,
  };
}
