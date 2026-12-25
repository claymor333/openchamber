import { afterEach, describe, expect, test } from 'bun:test';
import { useUIStore } from './useUIStore';

describe('mobileSessionSwipeLimit', () => {
  afterEach(() => {
    useUIStore.setState(useUIStore.getInitialState());
  });

  test('starts at five sessions and stays between one and five', () => {
    expect(useUIStore.getInitialState().mobileSessionSwipeLimit).toBe(5);
    for (const [entered, kept] of [[3, 3], [0, 1], [99, 5], [1.6, 2], [Number.NaN, 5]] as const) {
      useUIStore.getState().setMobileSessionSwipeLimit(entered);
      expect(useUIStore.getState().mobileSessionSwipeLimit).toBe(kept);
    }
  });

  test('is kept on this device', () => {
    useUIStore.getState().setMobileSessionSwipeLimit(2);
    expect(useUIStore.persist.getOptions().partialize?.(useUIStore.getState())).toMatchObject({ mobileSessionSwipeLimit: 2 });
  });
});
