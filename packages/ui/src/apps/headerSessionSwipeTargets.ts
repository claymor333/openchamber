import { filedSessionIds, goneFolderArchivedIds, goneFolderCandidates } from '@/components/session/sidebar/list/goneFolderArchive';
import { partitionSidebarSessions, projectSidebarActiveSessions, unknownSessionFolders, withGoneFolders, withoutHiddenMachines } from '@/components/session/sidebar/list/sessionCollection';
import { buildKnownSessionDirectories } from '@/components/session/sidebar/list/sessionListDirectories';
import { machineProjectLabelAt } from '@/components/session/sidebar/list/machineProjects';
import { readSidebarMachines } from '@/components/session/sidebar/list/useMachineProjects';
import { rankByLatestActivity, sortProjectsByOrder } from '@/components/session/sidebar/list/projectSort';
import { createSessionOwnershipIndex } from '@/components/session/sidebar/sessions/sessionOwnership';
import { getChatsRootFromDirectory } from '@/lib/chatDirectories';
import { useFolderPresenceStore } from '@/lib/locations/folderPresence';
import { useNodesStore } from '@/lib/locations/nodes-store';
import type { Session } from '@/lib/opencode/model';
import { normalizePath } from '@/lib/pathNormalization';
import { orderVisibleRootSessions } from '@/lib/sessionListOrder';
import { isReviewSession } from '@/lib/sessionReviewMetadata';
import { mergeSidebarSpaces, useSpacesStore } from '@/lib/spaces/spaces-store';
import { formatDirectoryName } from '@/lib/utils';
import { useGitStore } from '@/stores/useGitStore';
import { useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
import { useProjectsStore } from '@/stores/useProjectsStore';
import { useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import { useSessionFoldersStore } from '@/stores/useSessionFoldersStore';
import { useSessionPinnedStore } from '@/stores/useSessionPinnedStore';
import { useGlobalSessionStatusStore } from '@/sync/global-session-status';
import { useGlobalSyncStore } from '@/sync/global-sync-store';
import { usePendingSessionRemovalStore, withoutPendingRemovals } from '@/sync/session-optimistic-edits';
import { getSessionLifecycleOrderValue, useSessionOrderingStore } from '@/sync/session-ordering';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { buildSwipeScopes, currentSwipeRootId, resolveSwipeTarget, type SessionSwipeDirection, type SwipeTarget } from './headerSessionSwipe';

export type SwipeTargets = Record<SessionSwipeDirection, SwipeTarget | null> & { listLoaded: boolean };

export const readSwipeTargets = (limit: number): SwipeTargets => {
  const { activeSessions, archivedSessions, entityById, hasLoaded } = useGlobalSessionsStore.getState();
  const { currentSessionId, availableWorktreesByProject, nestedSessionOwners } = useSessionUIStore.getState();
  if (!hasLoaded || !currentSessionId) return { next: null, previous: null, listLoaded: hasLoaded };

  const { projects, manualProjectOrder } = useProjectsStore.getState();
  const { projectSortOrder, showChatsSection, showOtherMachines } = useSessionDisplayStore.getState();
  const { spaces, journey } = useSpacesStore.getState();
  const ranks = useSessionOrderingStore.getState().rankById;
  const sessions = withoutHiddenMachines(withoutPendingRemovals(activeSessions, usePendingSessionRemovalStore.getState().ids), showOtherMachines);
  const machines = readSidebarMachines(projects);
  const sortedProjects = [...sortProjectsByOrder(projects, projectSortOrder, manualProjectOrder), ...machines.projects].flatMap((project) => {
    const normalizedPath = normalizePath(project.path);
    return normalizedPath ? [{ id: project.id, normalizedPath }] : [];
  });
  const { reportedCheckouts } = useNodesStore.getState();
  const { missing } = useFolderPresenceStore.getState();
  const { foldersMap } = useSessionFoldersStore.getState();
  const pinnedIds = useSessionPinnedStore.getState().ids;
  const registered = buildKnownSessionDirectories(projects, availableWorktreesByProject);
  const projectSessions = projectSidebarActiveSessions({
    globalActiveSessions: sessions,
    liveSessions: [],
    knownDirectories: withGoneFolders(registered, unknownSessionFolders([...sessions, ...archivedSessions], registered, reportedCheckouts), missing),
    isVSCode: false,
    nestedSessionOwners,
  });
  const goneFolders = goneFolderCandidates(sessions, reportedCheckouts, projects, availableWorktreesByProject).filter((directory) => missing.has(directory));
  const shownAsArchived = goneFolderArchivedIds(sessions, new Set(goneFolders), {
    pinnedIds,
    filed: filedSessionIds(foldersMap),
    busyIds: useGlobalSessionStatusStore.getState().activeSessionIds,
  });
  const ownership = createSessionOwnershipIndex(
    projectSessions,
    sortedProjects,
    availableWorktreesByProject,
    false,
    archivedSessions,
    useGlobalSyncStore.getState().projects,
    mergeSidebarSpaces(spaces, journey),
    nestedSessionOwners,
    machines.works,
    [...sessions, ...archivedSessions],
    missing,
  );
  const listed = [...projectSessions, ...(showChatsSection ? partitionSidebarSessions(sessions, false).chatSessions : [])]
    .filter((session) => !shownAsArchived.has(session.id) && !isReviewSession(session));
  const roots = orderVisibleRootSessions(listed, pinnedIds, ranks);
  const scopes = buildSwipeScopes({
    roots,
    owners: ownership.bySessionId,
    projectIds: rankByLatestActivity(sortedProjects, projectSortOrder, (project) => project.id, ownership.sessionsByProject).map((project) => project.id),
    folders: foldersMap,
    chatsRootOf: (session) => getChatsRootFromDirectory(session.directory),
    activityOf: (session) => getSessionLifecycleOrderValue(session, ranks),
  });
  const positions = new Map(roots.map((session, index) => [session.id, index]));
  const orderOf = (session: Session) => positions.get(session.id) ?? roots.length;
  const rootId = currentSwipeRootId(currentSessionId, entityById);
  return {
    next: resolveSwipeTarget(scopes, rootId, 'next', limit, orderOf),
    previous: resolveSwipeTarget(scopes, rootId, 'previous', limit, orderOf),
    listLoaded: true,
  };
};

export const swipeTargetPlace = ({ scope }: SwipeTarget, chatsLabel: string): string[] => {
  const { owner, folderName } = scope;
  if (!owner) return [chatsLabel, folderName].filter((part) => part !== null);
  const project = useProjectsStore.getState().projects.find((entry) => entry.id === owner.projectId);
  const projectLabel = project?.label?.trim() || machineProjectLabelAt(useNodesStore.getState().nodes, owner.projectRoot) || formatDirectoryName(owner.projectRoot, null);
  const worktree = useSessionUIStore.getState().availableWorktreesByProject.get(owner.projectRoot)
    ?.find((entry) => normalizePath(entry.path) === owner.scopeDirectory);
  const space = owner.spaceId ? useSpacesStore.getState().spaces.get(owner.spaceId)?.name : null;
  const branch = useGitStore.getState().directories.get(owner.scopeDirectory)?.status?.current?.trim();
  const checkout = branch || space || worktree?.branch?.trim()
    || (owner.kind === 'project' ? null : formatDirectoryName(owner.scopeDirectory, null));
  return [...new Set([projectLabel, folderName, checkout].filter((part): part is string => Boolean(part)))];
};
