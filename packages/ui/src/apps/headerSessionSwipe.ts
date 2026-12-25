import type { DirectoryOwner } from '@/components/session/sidebar/sessions/sessionOwnership';
import { CHAT_DRAFT_PROJECT_ID } from '@/lib/chatDirectories';
import type { Session } from '@/lib/opencode/model';
import { normalizePath } from '@/lib/pathNormalization';
import type { SessionFoldersMap } from '@/stores/useSessionFoldersStore';

export type SessionSwipeDirection = 'next' | 'previous';

export type SwipeScope = {
  projectId: string;
  owner: DirectoryOwner | null;
  folderName: string | null;
  sessions: Session[];
};

export type SwipeScopeInput = {
  roots: readonly Session[];
  owners: ReadonlyMap<string, DirectoryOwner>;
  projectIds: readonly string[];
  folders: SessionFoldersMap;
  chatsRootOf: (session: Session) => string | null;
  activityOf: (session: Session) => number;
};

export const swipeDirectionOf = (displacementX: number, rtl: boolean): SessionSwipeDirection => (
  (displacementX < 0) === rtl ? 'previous' : 'next'
);

export const currentSwipeRootId = (sessionId: string, byId: ReadonlyMap<string, Session>): string | null => {
  const visited = new Set<string>();
  let current = byId.get(sessionId);
  while (current && !visited.has(current.id)) {
    if (!current.parentID) return current.id;
    visited.add(current.id);
    current = byId.get(current.parentID);
  }
  return null;
};

const splitByFolder = (
  scope: Pick<SwipeScope, 'projectId' | 'owner'>,
  sessions: readonly Session[],
  scopeKeys: Iterable<string>,
  folders: SessionFoldersMap,
): SwipeScope[] => {
  const listed = [...scopeKeys].flatMap((key) => folders[key] ?? []);
  const folderBySession = new Map(listed.flatMap((folder) => folder.sessionIds.map((id) => [id, folder] as const)));
  return [null, ...listed].flatMap((folder) => {
    const members = sessions.filter((session) => (folderBySession.get(session.id) ?? null) === folder);
    return members.length > 0 ? [{ ...scope, folderName: folder?.name ?? null, sessions: members }] : [];
  });
};

type Checkout = { owner: DirectoryOwner; sessions: Session[]; activity: number };

export const buildSwipeScopes = ({ roots, owners, projectIds, folders, chatsRootOf, activityOf }: SwipeScopeInput): SwipeScope[] => {
  const chats: Session[] = [];
  const chatScopeKeys = new Set<string>();
  const checkoutsByProject = new Map<string, Map<string, Checkout>>();
  for (const session of roots) {
    const chatsRoot = chatsRootOf(session);
    if (chatsRoot) {
      chats.push(session);
      chatScopeKeys.add(chatsRoot);
      const directory = normalizePath(session.directory);
      if (directory) chatScopeKeys.add(directory);
      continue;
    }
    const owner = owners.get(session.id);
    if (!owner) continue;
    const checkouts = checkoutsByProject.get(owner.projectId) ?? new Map<string, Checkout>();
    checkoutsByProject.set(owner.projectId, checkouts);
    const checkout = checkouts.get(owner.scopeDirectory) ?? { owner, sessions: [], activity: 0 };
    checkouts.set(owner.scopeDirectory, checkout);
    checkout.sessions.push(session);
    checkout.activity = Math.max(checkout.activity, activityOf(session));
  }

  const isProjectRoot = ({ owner }: Checkout) => owner.scopeDirectory === owner.projectRoot;
  return [
    ...splitByFolder({ projectId: CHAT_DRAFT_PROJECT_ID, owner: null }, chats, chatScopeKeys, folders),
    ...projectIds.flatMap((projectId) => [...(checkoutsByProject.get(projectId)?.values() ?? [])]
      .sort((left, right) => Number(isProjectRoot(right)) - Number(isProjectRoot(left)) || right.activity - left.activity)
      .flatMap(({ owner, sessions }) => splitByFolder({ projectId, owner }, sessions, [owner.scopeDirectory], folders))),
  ];
};

export type SwipeTarget = { session: Session; scope: SwipeScope };

const reachableSessions = (scope: SwipeScope, currentId: string, limit: number): Session[] => {
  const position = scope.sessions.findIndex((session) => session.id === currentId);
  return position < limit ? scope.sessions.slice(0, limit) : [...scope.sessions.slice(0, limit - 1), scope.sessions[position]];
};

export const resolveSwipeTarget = (
  scopes: readonly SwipeScope[],
  currentId: string | null,
  direction: SessionSwipeDirection,
  limit: number,
  orderOf: (session: Session) => number,
): SwipeTarget | null => {
  const scopeIndex = scopes.findIndex((scope) => scope.sessions.some((session) => session.id === currentId));
  if (!currentId || scopeIndex < 0) return null;
  const scope = scopes[scopeIndex];
  const offset = direction === 'next' ? 1 : -1;
  const reachable = reachableSessions(scope, currentId, limit);
  const neighbour = reachable[reachable.findIndex((session) => session.id === currentId) + offset];
  if (neighbour) return { session: neighbour, scope };
  const nextScope = scopes[scopeIndex + offset];
  if (!nextScope) return null;
  const entered = nextScope.projectId === scope.projectId
    ? [nextScope]
    : scopes.filter((candidate) => candidate.projectId === nextScope.projectId);
  return entered
    .map((candidate): SwipeTarget => ({ session: candidate.sessions[0], scope: candidate }))
    .reduce((latest, candidate) => (orderOf(candidate.session) < orderOf(latest.session) ? candidate : latest));
};
