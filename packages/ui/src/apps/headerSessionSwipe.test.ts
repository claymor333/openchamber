import { describe, expect, test } from 'bun:test';
import type { Session } from '@/lib/opencode/model';
import type { SessionFoldersMap } from '@/stores/useSessionFoldersStore';
import type { DirectoryOwner } from '@/components/session/sidebar/sessions/sessionOwnership';
import { buildSwipeScopes, currentSwipeRootId, resolveSwipeTarget, swipeDirectionOf, type SwipeScopeInput } from './headerSessionSwipe';

const session = (id: string, directory: string, extra: Partial<Session> = {}): Session => ({
  id, projectID: 'p', directory, title: id, cost: 0,
  tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
  time: { created: 1, updated: 1 }, ...extra,
});
const owner = (projectId: string, projectRoot: string, scopeDirectory = projectRoot): DirectoryOwner => ({
  projectId, projectRoot, scopeDirectory, kind: scopeDirectory === projectRoot ? 'project' : 'worktree',
});

const input = (rows: Array<[Session, DirectoryOwner | null]>, extra: Partial<SwipeScopeInput> = {}): SwipeScopeInput => ({
  roots: rows.map(([row]) => row),
  owners: new Map(rows.flatMap(([row, value]) => (value ? [[row.id, value] as const] : []))),
  projectIds: ['a', 'b'],
  folders: {},
  activityOf: () => 0,
  chatsRootOf: (row) => (row.directory.startsWith('/chats/') ? '/chats' : null),
  ...extra,
});
const ids = (value: SwipeScopeInput) => buildSwipeScopes(value).map((scope) => scope.sessions.map((row) => row.id));
const step = (value: SwipeScopeInput, current: string, direction: 'next' | 'previous', limit = 5) => (
  resolveSwipeTarget(buildSwipeScopes(value), current, direction, limit, (row) => value.roots.indexOf(row))?.session.id ?? null
);

const A = owner('a', '/a');
const B = owner('b', '/b');

describe('session swipe order', () => {
  test('lists chats first, then each project with its root, folders and worktrees', () => {
    const folders: SessionFoldersMap = { '/a': [{ id: 'f', name: 'Folder', sessionIds: ['a-filed'], createdAt: 1 }] };
    expect(ids(input([
      [session('b1', '/b'), B],
      [session('a-tree', '/trees/a'), owner('a', '/a', '/trees/a')],
      [session('a-filed', '/a'), A],
      [session('a1', '/a'), A],
      [session('chat', '/chats/2026-01-01'), null],
    ], { folders }))).toEqual([['chat'], ['a1'], ['a-filed'], ['a-tree'], ['b1']]);
  });

  test('puts the worktree used last first', () => {
    const activity = new Map([['old', 1], ['recent', 2]]);
    expect(ids(input([
      [session('old', '/trees/old'), owner('a', '/a', '/trees/old')],
      [session('recent', '/trees/recent'), owner('a', '/a', '/trees/recent')],
    ], { activityOf: (row) => activity.get(row.id) ?? 0 }))).toEqual([['recent'], ['old']]);
  });

  test('files chats by the folders of the chats list', () => {
    const folders: SessionFoldersMap = { '/chats': [{ id: 'f', name: 'Ideas', sessionIds: ['filed'], createdAt: 1 }] };
    const scopes = buildSwipeScopes(input([[session('filed', '/chats/1'), null], [session('loose', '/chats/2'), null]], { folders }));
    expect(scopes.map((scope) => [scope.folderName, scope.sessions.map((row) => row.id)])).toEqual([[null, ['loose']], ['Ideas', ['filed']]]);
  });

  test('leaves out sessions that belong to no listed project', () => {
    expect(ids(input([[session('a1', '/a'), A], [session('lost', '/lost'), null]]))).toEqual([['a1']]);
  });
});

describe('session swipe target', () => {
  const three = input([[session('a1', '/a'), A], [session('a2', '/a'), A], [session('a3', '/a'), A], [session('b1', '/b'), B], [session('b2', '/b'), B]]);

  test('steps through the scope and stops at both ends without wrapping', () => {
    expect(step(three, 'a1', 'next')).toBe('a2');
    expect(step(three, 'a2', 'previous')).toBe('a1');
    expect(step(three, 'a1', 'previous')).toBeNull();
    expect(step(three, 'b2', 'next')).toBeNull();
  });

  test('enters the neighbouring scope at its latest session in both directions', () => {
    expect(step(three, 'a3', 'next')).toBe('b1');
    expect(step(three, 'b1', 'previous')).toBe('a1');
  });

  test('opens the latest session of the whole project when the project changes', () => {
    const value = input([
      [session('a1', '/a'), A],
      [session('b-tree', '/trees/b'), owner('b', '/b', '/trees/b')],
      [session('b1', '/b'), B],
    ]);
    expect(step(value, 'a1', 'next')).toBe('b-tree');
  });

  test('skips sessions past the limit, and keeps the open one reachable', () => {
    expect(step(three, 'a1', 'next', 1)).toBe('b1');
    expect(step(three, 'a2', 'next', 2)).toBe('b1');
    expect(step(three, 'a3', 'previous', 2)).toBe('a1');
    expect(step(three, 'a3', 'next', 1)).toBe('b1');
  });

  test('has no target for a session outside the list', () => {
    expect(step(three, 'missing', 'next')).toBeNull();
  });

  test('starts from the main session of an open subagent session', () => {
    const rows = new Map([session('main', '/a'), session('child', '/a', { parentID: 'main' }), session('grandchild', '/a', { parentID: 'child' })]
      .map((row) => [row.id, row]));
    expect(currentSwipeRootId('grandchild', rows)).toBe('main');
    expect(currentSwipeRootId('main', rows)).toBe('main');
  });

  test('stops on a broken or circular parent chain', () => {
    const rows = new Map([session('x', '/a', { parentID: 'y' }), session('y', '/a', { parentID: 'x' }), session('orphan', '/a', { parentID: 'gone' })]
      .map((row) => [row.id, row]));
    expect(currentSwipeRootId('x', rows)).toBeNull();
    expect(currentSwipeRootId('orphan', rows)).toBeNull();
  });
});

describe('session swipe direction', () => {
  test('goes to the next session toward the start of the line', () => {
    expect(swipeDirectionOf(-80, false)).toBe('next');
    expect(swipeDirectionOf(80, false)).toBe('previous');
    expect(swipeDirectionOf(80, true)).toBe('next');
    expect(swipeDirectionOf(-80, true)).toBe('previous');
  });
});
