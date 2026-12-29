import { afterEach, describe, expect, test } from "bun:test";
import { installDom } from "@/components/chat/engine/native/testing/dom";
import {
  __ocResetTabletLayout,
  subscribeTabletLayout,
} from "./tabletLayoutStore";

describe("tabletLayoutStore", () => {
  afterEach(() => {
    __ocResetTabletLayout();
  });

  test("a listener hears a resize until it unsubscribes", async () => {
    const dom = installDom();
    const frames: FrameRequestCallback[] = [];
    Reflect.set(dom.window, "requestAnimationFrame", (frame: FrameRequestCallback) => frames.push(frame));
    const resize = (width: number, height: number) => {
      dom.window.happyDOM.setViewport({ width, height });
      for (const frame of frames.splice(0)) frame(0);
    };
    let calls = 0;
    const unsubscribe = subscribeTabletLayout(() => { calls += 1; });
    try {
      resize(1280, 800);
      expect(calls).toBe(1);
      unsubscribe();
      resize(800, 1280);
      expect(calls).toBe(1);
    } finally {
      unsubscribe();
      await dom.restore();
    }
  });
});
