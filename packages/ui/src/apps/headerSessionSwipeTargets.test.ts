import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import type { StoreApi } from 'zustand';
import { useFolderPresenceStore } from '@/lib/locations/folderPresence';
import type { Session } from '@/lib/opencode/model';
import { useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
import { useProjectsStore } from '@/stores/useProjectsStore';
import { useGlobalSyncStore } from '@/sync/global-sync-store';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { readSwipeTargets } from './headerSessionSwipeTargets';

const ROOT = '/repo';
const GONE = '/trees/deleted';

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
const next = (limit = 5) => readSwipeTargets(limit).next?.session.id ?? null;

describe('sessions a header swipe can reach', () => {
  let restore: Array<() => void>;

  beforeEach(() => {
    restore = [
      restorerOf(useFolderPresenceStore), restorerOf(useGlobalSessionsStore), restorerOf(useGlobalSyncStore),
      restorerOf(useProjectsStore), restorerOf(useSessionUIStore),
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
});
