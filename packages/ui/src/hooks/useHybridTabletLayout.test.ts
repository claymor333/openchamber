import { describe, expect, test } from "bun:test";
import { computeIsHybridTablet } from "./useHybridTabletLayout";

describe("computeIsHybridTablet", () => {
  test("false when surface is not mobile", () => {
    expect(computeIsHybridTablet(false, true, true, true)).toBe(false);
  });
});
