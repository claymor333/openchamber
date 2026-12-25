import { afterEach, beforeEach, expect, test } from 'bun:test';
import React, { act } from 'react';
import type { Root } from 'react-dom/client';
import { OpenCode } from '@opencode/client';

import { installDom, type TestDom } from '@/components/chat/engine/native/testing/dom';
import { I18nProvider } from '@/lib/i18n';
import { useSettingsSearchAvailability, type SettingsSearchAvailabilityContext } from '@/lib/settings/search-availability';
import { useSettingsRuntimeContext } from '@/hooks/useSettingsRuntimeContext';
import { __ocResetTabletLayout } from '@/lib/tabletLayoutStore';
import { useUIStore } from '@/stores/useUIStore';
import { ChildStoreManager } from '@/sync/child-store';
import { SessionMessageLoader } from '@/sync/session-message-loader';
import { SyncRuntimeContext, type SyncRuntime } from '@/sync/sync-runtime-context';

let dom: TestDom;
let root: Root;
let searchContext: SettingsSearchAvailabilityContext;
let runtime: SyncRuntime;

const Search: React.FC = () => {
  searchContext = useSettingsSearchAvailability(useSettingsRuntimeContext(false, true), false);
  return null;
};

const render = async (surface: 'mobile' | 'desktop', viewport: { width: number; height: number }) => {
  Reflect.set(dom.window, '__OPENCHAMBER_SURFACE__', surface);
  dom.window.happyDOM.setViewport(viewport);
  __ocResetTabletLayout();
  const { createRoot } = await import('react-dom/client');
  const { GeneralInterfaceSettings } = await import('./GeneralWorkspaceSettings');
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root.render(
    <I18nProvider><SyncRuntimeContext.Provider value={runtime}><GeneralInterfaceSettings /><Search /></SyncRuntimeContext.Provider></I18nProvider>,
  ));
};
const edgeReveal = () => document.querySelector('[data-settings-item="appearance.sidebar-edge-peek"] [role="checkbox"]');

beforeEach(() => {
  dom = installDom();
  const childStores = new ChildStoreManager();
  const runtimeKey = 'general-settings-test';
  const sdk = OpenCode.make({ baseUrl: 'https://general-settings.test', fetch: async () => Response.json([]) });
  runtime = {
    childStores, runtimeKey, sdk,
    messageLoader: new SessionMessageLoader(childStores, {
      sdk: { getSessionMessages: async () => { throw new Error('Settings should not load messages'); } },
      runtimeKey,
    }),
    currentDirectory: { get: () => '/project', subscribe: () => () => {} },
  };
});
afterEach(async () => {
  await act(async () => root.unmount());
  runtime.messageLoader.dispose();
  runtime.childStores.disposeAll();
  useUIStore.setState(useUIStore.getInitialState(), true);
  __ocResetTabletLayout();
  await dom.restore();
});

test('a tablet offers the sidebar edge reveal only while the hybrid layout is in use', async () => {
  await render('mobile', { width: 1468, height: 917 });
  expect(Boolean(edgeReveal())).toBe(false);
  expect(searchContext.isHybridTablet).toBe(false);
  await act(async () => useUIStore.setState({ hybridTabletUIEnabled: true }));
  expect(edgeReveal()?.getAttribute('aria-checked')).toBe('true');
  expect(searchContext.isHybridTablet).toBe(true);
});

test('a phone never offers it, and the main window always does', async () => {
  useUIStore.setState({ hybridTabletUIEnabled: true });
  await render('mobile', { width: 412, height: 915 });
  expect(Boolean(edgeReveal())).toBe(false);
  await act(async () => root.unmount());
  await render('desktop', { width: 1468, height: 917 });
  expect(Boolean(edgeReveal())).toBe(true);
});

test('session tabs and their separate sets are offered on a tablet only while the hybrid layout is in use', async () => {
  const tabs = () => document.querySelector('[data-settings-item="appearance.session-tabs"] [role="checkbox"]');
  const perWorkspace = () => document.querySelector('[aria-label="Toggle separate tabs for each project, worktree and space"]');
  useUIStore.setState({ sessionTabsEnabled: true });
  await render('mobile', { width: 1468, height: 917 });
  expect(Boolean(tabs())).toBe(false);
  expect(Boolean(perWorkspace())).toBe(false);
  await act(async () => useUIStore.setState({ hybridTabletUIEnabled: true }));
  expect(tabs()?.getAttribute('aria-checked')).toBe('true');
  expect(Boolean(perWorkspace())).toBe(true);
});
