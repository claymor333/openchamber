import { describe, expect, test } from 'bun:test';
import type { Session } from '@/lib/opencode/model';
import { currentSwipeRootId, swipeDirectionOf } from './headerSessionSwipe';

const session = (id: string, directory: string, extra: Partial<Session> = {}): Session => ({
  id, projectID: 'p', directory, title: id, cost: 0,
  tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
  time: { created: 1, updated: 1 }, ...extra,
});

describe('session swipe start', () => {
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
