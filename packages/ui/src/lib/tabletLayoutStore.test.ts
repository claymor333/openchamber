import { afterEach, describe, expect, test } from "bun:test";
import {
  __ocResetTabletLayout,
  subscribeTabletLayout,
} from "./tabletLayoutStore";

describe("tabletLayoutStore", () => {
  afterEach(() => {
    __ocResetTabletLayout();
  });

  test("subscribe returns an unsubscribe function", () => {
    const unsub = subscribeTabletLayout(() => {});
    unsub();
  });
});
