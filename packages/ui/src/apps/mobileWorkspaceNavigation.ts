import type { MobileWorkspaceTab } from '@/lib/mobileWorkspaceTabs';
import type { ContextPanelMode } from '@/lib/surfaces/modes';
import type { ContextZone } from '@/lib/workspace/zones';

export type MobileOpenViewTarget = 'files' | 'mcp' | 'instances' | 'update';

type WorkspaceOpenIntent =
  | { type: 'context-panel'; directoryKey: string; mode: ContextPanelMode }
  | { type: 'drawer' }
  | { type: 'none' };

export const resolveWorkspaceOpenIntent = (input: {
  isHybridTablet: boolean;
  panelIsOpen: boolean;
  directoryKey: string;
  activeContextMode: ContextPanelMode | undefined;
}): WorkspaceOpenIntent => {
  if (!input.isHybridTablet) return { type: 'drawer' };
  if (input.panelIsOpen || !input.directoryKey) return { type: 'none' };
  return {
    type: 'context-panel',
    directoryKey: input.directoryKey,
    mode: input.activeContextMode ?? 'git',
  };
};

export const contextModeForWorkspaceTab = (tab: Exclude<MobileWorkspaceTab, 'status' | 'changes'>): ContextPanelMode => {
  switch (tab) {
    case 'files': return 'file';
    case 'preview': return 'browser';
    case 'lead': return 'subagents';
    default: return tab;
  }
};

export const normalizeWorkspaceDrawerOpen = (open: boolean, isHybridTablet: boolean): boolean =>
  open && !isHybridTablet;

type MobileOpenViewIntent =
  | { type: 'files' }
  | { type: 'workspace-mcp' }
  | { type: 'settings-mcp' }
  | { type: 'surface'; surface: 'instances' | 'update' };

export const resolveMobileOpenViewIntent = (
  target: MobileOpenViewTarget,
  isHybridTablet: boolean,
): MobileOpenViewIntent => {
  if (target === 'files') return { type: 'files' };
  if (target === 'mcp') return isHybridTablet ? { type: 'settings-mcp' } : { type: 'workspace-mcp' };
  return { type: 'surface', surface: target };
};

type MobileWorkspaceBackIntent = 'context-panel' | 'workspace-drawer' | 'sessions-sheet' | 'none';

export const resolveMobileWorkspaceBackIntent = (input: {
  panelIsOpen: boolean;
  workspaceOpen: boolean;
  sessionsSheetOpen: boolean;
}): MobileWorkspaceBackIntent => {
  if (input.panelIsOpen) return 'context-panel';
  if (input.workspaceOpen) return 'workspace-drawer';
  if (input.sessionsSheetOpen) return 'sessions-sheet';
  return 'none';
};

export const resolveTopmostOpenContextZone = (openZones: {
  right: boolean;
  left: boolean;
  bottom: boolean;
}): ContextZone | null => {
  if (openZones.right) return 'right';
  if (openZones.left) return 'left';
  if (openZones.bottom) return 'bottom';
  return null;
};
