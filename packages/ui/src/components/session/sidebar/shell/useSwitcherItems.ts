import React from 'react';
import type { Session } from '@/lib/opencode/model';

import { useGlobalSessionsStore, resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';
import { isBtwSession } from '@/lib/sessionBtwMetadata';
import { useProjectsStore } from '@/stores/useProjectsStore';
import { useSessionPinnedStore } from '@/stores/useSessionPinnedStore';
import { useGitAllBranches, useGitStore } from '@/stores/useGitStore';
import type { SessionNode } from '../types';
import { listedChildren } from '../listedChildren';
import { isPathWithinProject, normalizePath } from '../utils';
import { buildWorktreeByPathIndex, findPrefixWorktreeEntry } from '../worktreeIndex';
import { compareSessionsByLifecycleOrder, useSessionOrderingStore } from '@/sync/session-ordering';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { usePendingSessionRemovalStore, useWithoutPendingRemovals, withoutPendingRemovals } from '@/sync/session-optimistic-edits';
import { isVSCodeRuntime } from '@/lib/desktop';
import { isVSCodeWithoutWorkspace } from '@/lib/vscodeBootstrap';
import { getChatsRoot, isChatDirectoryPath } from '@/lib/chatDirectories';
import { useChatsRoot } from '@/hooks/useChatsRoot';
import { spaceProjectDirectoryIn, useSpacesStore } from '@/lib/spaces/spaces-store';
import { isSessionDirectoryAdmitted } from '@/sync/session-admission-rule';

export type SwitcherItem = {
  node: SessionNode;
  projectId: string | null;
  secondaryMeta: {
    projectLabel?: string | null;
    branchLabel?: string | null;
  } | null;
};

const MAX_PARENT_SESSIONS = 7;

type SwitcherItemsOptions = {
  scopeProjectId?: string | null;
  currentSessionId?: string | null;
  maxParents?: number;
  ignorePins?: boolean;
};

const NO_PINS = new Set<string>();

const formatProjectLabel = (project: { label?: string | null; path: string } | null): string | null => {
  if (!project) return null;
  const trimmed = project.label?.trim();
  if (trimmed) return trimmed;
  const segments = project.path.split(/[\\/]/).filter(Boolean);
  return segments[segments.length - 1] ?? null;
};

export const findSwitcherItemAncestorIds = (items: SwitcherItem[], sessionId: string): string[] | null => {
  const visit = (node: SessionNode, ancestors: string[]): string[] | null => {
    if (node.session.id === sessionId) return ancestors;
    for (const child of listedChildren(node)) {
      const result = visit(child, [...ancestors, node.session.id]);
      if (result) return result;
    }
    return null;
  };

  for (const item of items) {
    const result = visit(item.node, []);
    if (result) return result;
  }
  return null;
};

export const selectSwitcherParents = (
  activeSessions: Session[],
  pinnedSessionIds: Set<string>,
  sessionOrderRanks: Map<string, number>,
  scopeProjectId: string | null,
  currentSessionId: string | null,
  getProjectId: (session: Session) => string | null,
  maxParents = MAX_PARENT_SESSIONS,
  isExcluded?: (session: Session) => boolean,
): Session[] => {
  const sessionsById = new Map(activeSessions.map((session) => [session.id, session]));
  const isEligibleParent = (session: Session): boolean => {
    if (session.time?.archived) return false;
    if (isExcluded?.(session)) return false;
    // SAFETY: the SDK Session type omits parentID, but the server includes it on child sessions.
    if ((session as Session & { parentID?: string | null }).parentID) return false;
    return !scopeProjectId || getProjectId(session) === scopeProjectId;
  };
  const parents = activeSessions
    .filter(isEligibleParent)
    .sort((a, b) => compareSessionsByLifecycleOrder(a, b, pinnedSessionIds, sessionOrderRanks));

  const currentSession = currentSessionId ? sessionsById.get(currentSessionId) ?? null : null;
  let currentRoot: Session | null = currentSession?.time?.archived ? null : currentSession;
  const visited = new Set<string>();
  while (currentRoot) {
    // SAFETY: the SDK Session type omits parentID, but the server includes it on child sessions.
    const parentId = (currentRoot as Session & { parentID?: string | null }).parentID;
    if (!parentId) break;
    if (visited.has(parentId)) {
      currentRoot = null;
      break;
    }
    visited.add(parentId);
    currentRoot = sessionsById.get(parentId) ?? null;
  }

  const currentRootIndex = currentRoot && isEligibleParent(currentRoot) ? parents.indexOf(currentRoot) : -1;
  if (currentRootIndex >= maxParents) {
    return [...parents.slice(0, Math.max(0, maxParents - 1)), currentRoot!];
  }
  return parents.slice(0, maxParents);
};

export const collectSwitcherChildren = (
  sessions: readonly Session[],
  compare: (a: Session, b: Session) => number,
): Map<string, Session[]> => {
  const childrenByParent = new Map<string, Session[]>();
  for (const session of sessions) {
    // SAFETY: the SDK Session type omits parentID, but the server includes it on child sessions.
    const parentId = (session as Session & { parentID?: string | null }).parentID;
    if (!parentId || session.time?.archived) continue;
    const bucket = childrenByParent.get(parentId);
    if (bucket) {
      bucket.push(session);
    } else {
      childrenByParent.set(parentId, [session]);
    }
  }
  childrenByParent.forEach((list) => list.sort(compare));
  return childrenByParent;
};

export const buildSwitcherNode = (
  session: Session,
  childrenByParent: ReadonlyMap<string, Session[]>,
  isAdmitted: (session: Session) => boolean,
): SessionNode => ({
  session,
  children: (childrenByParent.get(session.id) ?? []).map((child) => {
    const node = buildSwitcherNode(child, childrenByParent, isAdmitted);
    return isAdmitted(child) ? node : { ...node, unlisted: true };
  }),
  worktree: null,
});

export const RECENT_SWITCHER_OPTIONS = { maxParents: 10, ignorePins: true } as const;

const buildSwitcherDirectoryIndex = (
  projects: ReturnType<typeof useProjectsStore.getState>['projects'],
  availableWorktreesByProject: ReturnType<typeof useSessionUIStore.getState>['availableWorktreesByProject'],
) => {
  const normalizedProjects = projects
    .map((project) => ({ ...project, normalizedPath: normalizePath(project.path) }))
    .filter((project) => project.normalizedPath);
  return { normalizedProjects, worktreeByPath: buildWorktreeByPathIndex(availableWorktreesByProject, normalizedProjects) };
};

type SwitcherSources = ReturnType<typeof buildSwitcherDirectoryIndex> & {
  activeSessions: Session[];
  projects: ReturnType<typeof useProjectsStore.getState>['projects'];
  availableWorktreesByProject: ReturnType<typeof useSessionUIStore.getState>['availableWorktreesByProject'];
  pinnedSessionIds: Set<string>;
  sessionOrderRanks: Map<string, number>;
  branchOf: (directory: string) => string | null | undefined;
  spaces: ReturnType<typeof useSpacesStore.getState>['spaces'];
  spacesJourney: ReturnType<typeof useSpacesStore.getState>['journey'];
  chatsRoot: string | null;
  isVSCode: boolean;
};

const computeSwitcherItems = (sources: SwitcherSources, options: SwitcherItemsOptions): SwitcherItem[] => {
  const { activeSessions, projects, availableWorktreesByProject, pinnedSessionIds, sessionOrderRanks, branchOf, spaces, spacesJourney, chatsRoot, isVSCode, normalizedProjects, worktreeByPath } = sources;
  const { scopeProjectId = null, currentSessionId = null, maxParents = MAX_PARENT_SESSIONS, ignorePins = false } = options;

  const findProjectForDirectory = (sessionDirectory: string | null) => {
    const directory = spaceProjectDirectoryIn({ spaces, journey: spacesJourney }, sessionDirectory) ?? sessionDirectory;
    if (!directory || (chatsRoot && isChatDirectoryPath(directory))) return null;
    const worktreeHit = findPrefixWorktreeEntry(normalizePath(directory) ?? directory, worktreeByPath);
    if (worktreeHit) return worktreeHit.project;
    const matches = normalizedProjects
      .filter((project) => isPathWithinProject(directory, project.normalizedPath))
      .sort((a, b) => (b.normalizedPath?.length ?? 0) - (a.normalizedPath?.length ?? 0));
    return matches[0] ?? null;
  };

  const isAdmitted = (session: Session): boolean => isSessionDirectoryAdmitted(
    resolveGlobalSessionDirectory(session),
    projects,
    availableWorktreesByProject,
  );
  const childrenByParent = collectSwitcherChildren(
    activeSessions,
    (a, b) => compareSessionsByLifecycleOrder(a, b, pinnedSessionIds, sessionOrderRanks),
  );

  const parents = selectSwitcherParents(
    activeSessions,
    ignorePins ? NO_PINS : pinnedSessionIds,
    sessionOrderRanks,
    scopeProjectId,
    currentSessionId,
    (session) => findProjectForDirectory(resolveGlobalSessionDirectory(session))?.id ?? null,
    maxParents,
    (session) => isBtwSession(session) || (isVSCode && !isVSCodeWithoutWorkspace() && isChatDirectoryPath(resolveGlobalSessionDirectory(session)))
      || !isAdmitted(session),
  );

  return parents.map((session) => {
    const directory = resolveGlobalSessionDirectory(session);
    const matchedProject = findProjectForDirectory(directory);
    const projectLabel = formatProjectLabel(matchedProject);
    const worktreeHit = directory ? findPrefixWorktreeEntry(normalizePath(directory) ?? directory, worktreeByPath) : null;
    const liveBranch = directory ? branchOf(directory) : undefined;
    const branchLabel = liveBranch ?? worktreeHit?.meta.branch?.trim() ?? null;
    return {
      node: buildSwitcherNode(session, childrenByParent, isAdmitted),
      projectId: matchedProject?.id ?? null,
      secondaryMeta: {
        projectLabel,
        branchLabel: branchLabel && branchLabel !== projectLabel ? branchLabel : null,
      },
    };
  });
};

export const readSwitcherItems = (options: SwitcherItemsOptions): SwitcherItem[] => {
  const { projects } = useProjectsStore.getState();
  const { availableWorktreesByProject } = useSessionUIStore.getState();
  const { spaces, journey } = useSpacesStore.getState();
  const { directories } = useGitStore.getState();
  return computeSwitcherItems({
    ...buildSwitcherDirectoryIndex(projects, availableWorktreesByProject),
    activeSessions: withoutPendingRemovals(useGlobalSessionsStore.getState().activeSessions, usePendingSessionRemovalStore.getState().ids),
    projects,
    availableWorktreesByProject,
    pinnedSessionIds: useSessionPinnedStore.getState().ids,
    sessionOrderRanks: useSessionOrderingStore.getState().rankById,
    branchOf: (directory) => directories.get(directory)?.status?.current,
    spaces,
    spacesJourney: journey,
    chatsRoot: getChatsRoot(),
    isVSCode: isVSCodeRuntime(),
  }, options);
};

export const openSwitcherItem = (item: SwitcherItem): void => {
  if (item.projectId) useProjectsStore.getState().setActiveProjectIdOnly(item.projectId);
  void useSessionUIStore.getState().setCurrentSession(item.node.session.id, resolveGlobalSessionDirectory(item.node.session));
};

export const useSwitcherItems = (enabled: boolean, options: SwitcherItemsOptions = {}): SwitcherItem[] => {
  const { scopeProjectId = null, currentSessionId = null, maxParents = MAX_PARENT_SESSIONS, ignorePins = false } = options;
  const activeSessions = useWithoutPendingRemovals(useGlobalSessionsStore((state) => state.activeSessions));
  const projects = useProjectsStore((state) => state.projects);
  const pinnedSessionIds = useSessionPinnedStore((state) => state.ids);
  const sessionOrderRanks = useSessionOrderingStore((state) => state.rankById);
  const branchesByDirectory = useGitAllBranches();
  const availableWorktreesByProject = useSessionUIStore((state) => state.availableWorktreesByProject);
  const isVSCode = React.useMemo(() => isVSCodeRuntime(), []);
  const chatsRoot = useChatsRoot();
  const spaces = useSpacesStore((state) => state.spaces);
  const spacesJourney = useSpacesStore((state) => state.journey);
  const directoryIndex = React.useMemo(
    () => buildSwitcherDirectoryIndex(projects, availableWorktreesByProject),
    [availableWorktreesByProject, projects],
  );

  return React.useMemo<SwitcherItem[]>(() => (enabled ? computeSwitcherItems({
    ...directoryIndex,
    activeSessions,
    projects,
    availableWorktreesByProject,
    pinnedSessionIds,
    sessionOrderRanks,
    branchOf: (directory) => branchesByDirectory.get(directory),
    spaces,
    spacesJourney,
    chatsRoot,
    isVSCode,
  }, { scopeProjectId, currentSessionId, maxParents, ignorePins }) : []), [activeSessions, availableWorktreesByProject, branchesByDirectory, chatsRoot, currentSessionId, directoryIndex, enabled, ignorePins, isVSCode, maxParents, pinnedSessionIds, projects, scopeProjectId, sessionOrderRanks, spaces, spacesJourney]);
};
