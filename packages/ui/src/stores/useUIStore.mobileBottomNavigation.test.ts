import { afterEach, describe, expect, test } from 'bun:test';
import { useUIStore } from './useUIStore';

describe('mobileUseBottomNavigation', () => {
  afterEach(() => {
    useUIStore.setState(useUIStore.getInitialState());
  });

  test('is kept on this device', () => {
    useUIStore.getState().setMobileUseBottomNavigation(false);
    expect(useUIStore.persist.getOptions().partialize?.(useUIStore.getState())).toMatchObject({ mobileUseBottomNavigation: false });
  });
});
