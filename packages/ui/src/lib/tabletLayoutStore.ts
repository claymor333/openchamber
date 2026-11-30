import { readTabletLayout } from "@/lib/device";

type TabletLayoutSnapshot = {
  enabled: boolean;
  roomyForPanels: boolean;
};

const DEFAULT_TABLET_LAYOUT: TabletLayoutSnapshot = {
  enabled: false,
  roomyForPanels: false,
};

const tabletLayoutSubscribers = new Set<() => void>();
let tabletLayoutSnapshot: TabletLayoutSnapshot | null = null;
let tabletLayoutFrameId: number | undefined;
let cleanupTabletLayoutSource: (() => void) | null = null;

const readTabletLayoutSnapshot = (): TabletLayoutSnapshot => {
  if (!globalThis.window) {
    return DEFAULT_TABLET_LAYOUT;
  }
  if (!tabletLayoutSnapshot) {
    tabletLayoutSnapshot = readTabletLayout();
  }
  return tabletLayoutSnapshot;
};

const notifyTabletLayoutSubscribers = () => {
  for (const listener of tabletLayoutSubscribers) {
    listener();
  }
};

const updateTabletLayoutSnapshot = () => {
  const next = readTabletLayout();
  tabletLayoutSnapshot = next;
  notifyTabletLayoutSubscribers();
};

const scheduleTabletLayoutUpdate = () => {
  if (tabletLayoutFrameId !== undefined) {
    return;
  }
  const browserWindow = globalThis.window;
  if (!browserWindow) return;
  tabletLayoutFrameId = browserWindow.requestAnimationFrame(() => {
    tabletLayoutFrameId = undefined;
    updateTabletLayoutSnapshot();
  });
};

const ensureTabletLayoutSource = () => {
  const browserWindow = globalThis.window;
  if (!browserWindow || cleanupTabletLayoutSource !== null) {
    return;
  }
  const handleOrientationChange = () => scheduleTabletLayoutUpdate();
  browserWindow.addEventListener("resize", scheduleTabletLayoutUpdate);
  const orientationQuery = browserWindow.matchMedia?.("(orientation: landscape)") ?? null;
  if (orientationQuery?.addEventListener) {
    orientationQuery.addEventListener("change", handleOrientationChange);
  } else {
    orientationQuery?.addListener?.(handleOrientationChange);
  }
  updateTabletLayoutSnapshot();
  cleanupTabletLayoutSource = () => {
    browserWindow.removeEventListener("resize", scheduleTabletLayoutUpdate);
    if (orientationQuery?.removeEventListener) {
      orientationQuery.removeEventListener("change", handleOrientationChange);
    } else {
      orientationQuery?.removeListener?.(handleOrientationChange);
    }
    if (tabletLayoutFrameId !== undefined) {
      browserWindow.cancelAnimationFrame(tabletLayoutFrameId);
      tabletLayoutFrameId = undefined;
    }
    cleanupTabletLayoutSource = null;
  };
};

export const subscribeTabletLayout = (listener: () => void): (() => void) => {
  ensureTabletLayoutSource();
  tabletLayoutSubscribers.add(listener);
  return () => {
    tabletLayoutSubscribers.delete(listener);
    if (tabletLayoutSubscribers.size === 0) {
      cleanupTabletLayoutSource?.();
    }
  };
};

export const getTabletLayoutSnapshot = (): TabletLayoutSnapshot => {
  if (!globalThis.window) {
    return DEFAULT_TABLET_LAYOUT;
  }
  if (!tabletLayoutSnapshot) {
    ensureTabletLayoutSource();
  }
  return tabletLayoutSnapshot ?? readTabletLayoutSnapshot();
};

export const getTabletLayout = (): TabletLayoutSnapshot => getTabletLayoutSnapshot();

export const __ocResetTabletLayout = (): void => {
  tabletLayoutSnapshot = null;
  notifyTabletLayoutSubscribers();
};
