import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import type { StoreApi } from 'zustand';
import { useFolderPresenceStore } from '@/lib/locations/folderPresence';
import { parseNodeMarks, useNodesStore } from '@/lib/locations/nodes-store';
import type { Session } from '@/lib/opencode/model';
import { useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
import { useProjectsStore } from '@/stores/useProjectsStore';
import { useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import { useGlobalSyncStore } from '@/sync/global-sync-store';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { readSwipeTargets, swipeTargetPlace } from './headerSessionSwipeTargets';

const ROOT = '/repo';
const GONE = '/trees/deleted';
const NODE = 'a1b2c3d4e5f6';
const onMachine = (path: string) => `/nodes/${NODE}${path}`;

const restorerOf = <T>(store: StoreApi<T>) => {
  const before = store.getState();
  return () => store.setState(before, true);
};

const session = (id: string, updated: number, directory = ROOT): Session => ({
  id, projectID: 'opencode-repo', directory, title: id, cost: 0,
  tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
  time: { created: updated, updated },
});
const list = (current: string, ...sessions: Session[]) => {
  for (const row of sessions) useGlobalSessionsStore.getState().upsertSession(row);
  useGlobalSessionsStore.setState({ hasLoaded: true, status: 'ready' });
  useSessionUIStore.setState({ currentSessionId: current });
};
const pairMachine = (...projects: Array<{ directory: string; path: string; name: string; hubProjectDirectory?: string }>) => (
  useNodesStore.getState().applyMarks(parseNodeMarks([{ id: NODE, name: 'Studio', state: 'complete', reach: 'online', chatsRoots: [onMachine('/srv/chats')], projects }]) ?? [])
);
const next = (limit = 5) => readSwipeTargets(limit).next?.session.id ?? null;

describe('sessions a header swipe can reach', () => {
  let restore: Array<() => void>;

  beforeEach(() => {
    restore = [
      restorerOf(useFolderPresenceStore), restorerOf(useGlobalSessionsStore), restorerOf(useGlobalSyncStore),
      restorerOf(useNodesStore), restorerOf(useProjectsStore),
      restorerOf(useSessionDisplayStore), restorerOf(useSessionUIStore),
    ];
    useGlobalSessionsStore.getState().resetForRuntimeSwitch();
    useProjectsStore.setState({ projects: [{ id: 'one', path: ROOT, label: 'Repo' }] });
    useGlobalSyncStore.setState({ projects: [{ id: 'opencode-repo', worktree: ROOT, time: { created: 1, updated: 1 }, sandboxes: [] }] });
  });
  afterEach(() => restore.forEach((put) => put()));

  test('steps over a session of a deleted worktree, which the list shows as archived', () => {
    useFolderPresenceStore.setState({ missing: new Set([GONE]) });
    list('new', session('new', 3), session('orphan', 2, GONE), session('old', 1));
    expect(next()).toBe('old');
    expect(next(2)).toBe('old');
  });

  test('keeps a pinned session of a deleted worktree, which the list keeps in the project', () => {
    useFolderPresenceStore.setState({ missing: new Set([GONE]) });
    const pinned = { ...session('pinned', 2, GONE), metadata: { openchamber: { pinned: { at: 1 } } } };
    list('pinned', pinned, session('orphan', 3, GONE), session('new', 1));
    expect(next()).toBe('new');
  });

  test('steps over a session whose folder belongs to no listed project or worktree', () => {
    list('new', session('new', 3), session('stray', 2, '/elsewhere'), session('old', 1));
    expect(next()).toBe('old');
  });

  test('leaves out the chats of other machines while the list hides other machines', () => {
    pairMachine();
    list('new', session('new', 3), session('machine-chat', 2, onMachine('/srv/chats/2026-01-01')));
    expect(readSwipeTargets(5).previous?.session.id).toBe('machine-chat');
    useSessionDisplayStore.setState({ showOtherMachines: false });
    expect(readSwipeTargets(5).previous).toBeNull();
  });

  test('leaves out the chats while the list hides the chats section', () => {
    pairMachine();
    list('new', session('new', 3), session('machine-chat', 2, onMachine('/srv/chats/2026-01-01')));
    useSessionDisplayStore.setState({ showChatsSection: false });
    expect(readSwipeTargets(5).previous).toBeNull();
  });

  test('reaches a project that only another machine has, after the projects of this computer', () => {
    pairMachine({ directory: onMachine('/srv/notes'), path: '/srv/notes', name: 'Notes' });
    list('new', session('new', 3), { ...session('remote', 4, onMachine('/srv/notes')), projectID: 'opencode-notes' }, { ...session('remote-old', 1, onMachine('/srv/notes')), projectID: 'opencode-notes' });
    const target = readSwipeTargets(5).next;
    expect(target?.session.id).toBe('remote');
    expect(target && swipeTargetPlace(target, 'Chats')).toEqual(['Notes']);
    useSessionUIStore.setState({ currentSessionId: 'remote' });
    expect(next()).toBe('remote-old');
    useSessionDisplayStore.setState({ showOtherMachines: false });
    useSessionUIStore.setState({ currentSessionId: 'new' });
    expect(next()).toBeNull();
  });

  test('puts a machine\'s copy of a project after this computer when the list is split by computer', () => {
    pairMachine({ directory: onMachine('/srv/repo'), path: '/srv/repo', name: 'Repo', hubProjectDirectory: ROOT });
    useProjectsStore.setState({ projects: [{ id: 'one', path: ROOT, label: 'Repo' }, { id: 'two', path: '/second', label: 'Second' }] });
    list('new', session('new', 3), session('copy', 2, onMachine('/srv/repo')), { ...session('second', 1, '/second'), projectID: 'opencode-second' });
    expect(next()).toBe('copy');
    useSessionDisplayStore.setState({ splitByComputer: true });
    expect(next()).toBe('second');
  });
});
