import { expect, test } from 'bun:test';

import {
  contextModeForWorkspaceTab,
  normalizeWorkspaceDrawerOpen,
  resolveMobileOpenViewIntent,
  resolveMobileWorkspaceBackIntent,
  resolveTopmostOpenContextZone,
  resolveWorkspaceOpenIntent,
} from './mobileWorkspaceNavigation';

test('workspace entry opens the active context surface on hybrid tablets, never the hidden drawer', () => {
  expect(resolveWorkspaceOpenIntent({
    isHybridTablet: true,
    panelIsOpen: false,
    directoryKey: '/workspace',
    activeContextMode: 'notes',
  })).toEqual({ type: 'context-panel', directoryKey: '/workspace', mode: 'notes' });

  expect(resolveWorkspaceOpenIntent({
    isHybridTablet: true,
    panelIsOpen: false,
    directoryKey: '/workspace',
    activeContextMode: undefined,
  })).toEqual({ type: 'context-panel', directoryKey: '/workspace', mode: 'git' });

  expect(resolveWorkspaceOpenIntent({
    isHybridTablet: true,
    panelIsOpen: true,
    directoryKey: '/workspace',
    activeContextMode: 'notes',
  })).toEqual({ type: 'none' });

  expect(resolveWorkspaceOpenIntent({
    isHybridTablet: false,
    panelIsOpen: false,
    directoryKey: '/workspace',
    activeContextMode: undefined,
  })).toEqual({ type: 'drawer' });
});

test('a workspace drawer cannot stay open behind the hybrid tablet panel', () => {
  expect(normalizeWorkspaceDrawerOpen(true, true)).toBe(false);
  expect(normalizeWorkspaceDrawerOpen(false, true)).toBe(false);
  expect(normalizeWorkspaceDrawerOpen(true, false)).toBe(true);
});

test('hybrid MCP deep links use the existing settings page while phones keep the drawer route', () => {
  expect(resolveMobileOpenViewIntent('mcp', true)).toEqual({ type: 'settings-mcp' });
  expect(resolveMobileOpenViewIntent('mcp', false)).toEqual({ type: 'workspace-mcp' });
  expect(resolveMobileOpenViewIntent('files', true)).toEqual({ type: 'files' });
  expect(resolveMobileOpenViewIntent('instances', true)).toEqual({ type: 'surface', surface: 'instances' });
  expect(resolveMobileOpenViewIntent('update', true)).toEqual({ type: 'surface', surface: 'update' });
});

test('native back closes the open context panel before a drawer or sessions sheet', () => {
  expect(resolveMobileWorkspaceBackIntent({ panelIsOpen: true, workspaceOpen: true, sessionsSheetOpen: true }))
    .toBe('context-panel');
  expect(resolveMobileWorkspaceBackIntent({ panelIsOpen: false, workspaceOpen: true, sessionsSheetOpen: true }))
    .toBe('workspace-drawer');
  expect(resolveMobileWorkspaceBackIntent({ panelIsOpen: false, workspaceOpen: false, sessionsSheetOpen: true }))
    .toBe('sessions-sheet');
  expect(resolveMobileWorkspaceBackIntent({ panelIsOpen: false, workspaceOpen: false, sessionsSheetOpen: false }))
    .toBe('none');
});

test('native back picks the topmost open context zone across right, left, and bottom', () => {
  expect(resolveTopmostOpenContextZone({ right: true, left: true, bottom: true })).toBe('right');
  expect(resolveTopmostOpenContextZone({ right: false, left: true, bottom: true })).toBe('left');
  expect(resolveTopmostOpenContextZone({ right: false, left: false, bottom: true })).toBe('bottom');
  expect(resolveTopmostOpenContextZone({ right: false, left: false, bottom: false })).toBeNull();
});

test('every workspace tab asked for by an extension or a link has a hybrid panel', () => {
  expect(contextModeForWorkspaceTab('files')).toBe('file');
  expect(contextModeForWorkspaceTab('preview')).toBe('browser');
  expect(contextModeForWorkspaceTab('lead')).toBe('subagents');
  expect(contextModeForWorkspaceTab('workflows')).toBe('workflows');
  expect(contextModeForWorkspaceTab('pages')).toBe('pages');
  expect(contextModeForWorkspaceTab('plugin:gitlab')).toBe('plugin:gitlab');
});
