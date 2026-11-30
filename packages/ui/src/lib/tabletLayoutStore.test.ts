import { afterEach, describe, expect, test } from "bun:test";
import {
  __ocResetTabletLayout,
  getTabletLayout,
  getTabletLayoutSnapshot,
  subscribeTabletLayout,
} from "./tabletLayoutStore";

describe("tabletLayoutStore", () => {
  afterEach(() => {
    __ocResetTabletLayout();
  });

  test("snapshot returns the readTabletLayout shape", () => {
    const snap = getTabletLayoutSnapshot();
    expect([true, false]).toContain(snap.enabled);
    expect([true, false]).toContain(snap.roomyForPanels);
  });

  test("getTabletLayout matches the snapshot", () => {
    expect(getTabletLayout()).toEqual(getTabletLayoutSnapshot());
  });

  test("subscribe returns an unsubscribe function", () => {
    const unsub = subscribeTabletLayout(() => {});
    unsub();
  });
});
