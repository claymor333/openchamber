import { CONTEXT_ZONES, isZoneShown, resolveZoneActiveTab } from '@/lib/workspace/zones';
import { normalizeContextPanelDirectoryKey, useUIStore } from '@/stores/useUIStore';
import type { MobileWorkspaceTab } from '@/lib/mobileWorkspaceTabs';
import { isPluginContextPanelMode, type PluginContextPanelMode } from '@/lib/surfaces/modes';

type PendingChangesDiff = { path: string; staged: boolean } | null;

const CONTEXT_MODE_BY_WORKSPACE_TAB = {
  changes: 'git',
  files: 'file',
  terminal: 'terminal',
  notes: 'notes',
} as const;

export const openMobileWorkspaceInContext = (
  directory: string | undefined,
  tab: MobileWorkspaceTab,
  diff: PendingChangesDiff = null,
  phoneGuests: readonly PluginContextPanelMode[] = [],
): boolean => {
  if (!directory) return false;

  const store = useUIStore.getState();
  if (tab === 'changes' && diff) {
    store.openContextDiff(directory, diff.path, diff.staged);
    return true;
  }

  const mode = isPluginContextPanelMode(tab)
    ? (phoneGuests.includes(tab) ? tab : null)
    : tab === 'changes' || tab === 'files' || tab === 'terminal' || tab === 'notes'
      ? CONTEXT_MODE_BY_WORKSPACE_TAB[tab]
      : null;
  if (!mode) return false;
  const directoryKey = normalizeContextPanelDirectoryKey(directory);
  const panel = store.contextPanelByDirectory[directoryKey];
  const alreadyShown = CONTEXT_ZONES.some((zone) => (
    isZoneShown(panel, store.contextSurfaceZones, zone)
      && resolveZoneActiveTab(panel, store.contextSurfaceZones, zone)?.mode === mode
  ));
  if (!alreadyShown) store.openContextSurface(directoryKey, mode);
  return true;
};

export const mobileWorkspaceForOpenContext = (directory: string | undefined, phoneGuests: readonly PluginContextPanelMode[] = []): {
  tab: MobileWorkspaceTab;
  diff: PendingChangesDiff;
  filePath: string | null;
} | null => {
  if (!directory) return null;

  const store = useUIStore.getState();
  const directoryKey = normalizeContextPanelDirectoryKey(directory);
  const panel = store.contextPanelByDirectory[directoryKey];
  if (!panel) return null;

  const active = CONTEXT_ZONES
    .filter((zone) => isZoneShown(panel, store.contextSurfaceZones, zone))
    .flatMap((zone) => {
      const tab = resolveZoneActiveTab(panel, store.contextSurfaceZones, zone);
      return tab ? [{ tab }] : [];
    })
    .sort((a, b) => b.tab.touchedAt - a.tab.touchedAt);
  for (const { tab: activeTab } of active) {
    const mode = activeTab.mode;
    if (mode === 'git') return {
      tab: 'changes',
      diff: activeTab.targetPath && (activeTab.diffScope === 'working' || activeTab.diffScope === 'staged')
        ? { path: activeTab.targetPath, staged: activeTab.diffScope === 'staged' }
        : null,
      filePath: null,
    };
    if (mode === 'file') return { tab: 'files', diff: null, filePath: activeTab.targetPath };
    if (mode === 'terminal') return { tab: 'terminal', diff: null, filePath: null };
    if (mode === 'notes') return { tab: 'notes', diff: null, filePath: null };
    if (isPluginContextPanelMode(mode) && phoneGuests.includes(mode)) return { tab: mode, diff: null, filePath: null };
    if (mode === 'diff') {
      return {
        tab: 'changes',
        diff: activeTab.targetPath ? { path: activeTab.targetPath, staged: activeTab.stagedDiff } : null,
        filePath: null,
      };
    }
  }
  return null;
};

export const closeMostRecentContextZone = (directory: string | undefined): boolean => {
  if (!directory) return false;

  const store = useUIStore.getState();
  const directoryKey = normalizeContextPanelDirectoryKey(directory);
  const panel = store.contextPanelByDirectory[directoryKey];
  if (!panel) return false;

  const zone = CONTEXT_ZONES
    .filter((candidate) => isZoneShown(panel, store.contextSurfaceZones, candidate))
    .map((candidate) => ({
      candidate,
      touchedAt: resolveZoneActiveTab(panel, store.contextSurfaceZones, candidate)?.touchedAt ?? 0,
    }))
    .sort((a, b) => b.touchedAt - a.touchedAt)[0]?.candidate;
  if (!zone) return false;

  store.closeContextZone(directoryKey, zone);
  return true;
};

export const closeAllContextZones = (directory: string | undefined): number => {
  let closedCount = 0;
  while (closeMostRecentContextZone(directory)) closedCount += 1;
  return closedCount;
};
