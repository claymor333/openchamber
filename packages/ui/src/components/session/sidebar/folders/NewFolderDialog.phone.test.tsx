import { afterAll, afterEach, beforeEach, expect, test } from 'bun:test';
import React, { act } from 'react';
import { Window } from 'happy-dom';

const browser = new Window({ url: 'http://localhost' });
const descriptors = new Map<string, PropertyDescriptor | undefined>();
for (const [key, value] of Object.entries({
  window: browser, document: browser.document, Event: browser.Event, CustomEvent: browser.CustomEvent, navigator: browser.navigator,
  localStorage: browser.localStorage, Element: browser.Element, HTMLElement: browser.HTMLElement,
  Node: browser.Node, Text: browser.Text, Document: browser.Document, DocumentFragment: browser.DocumentFragment,
  ShadowRoot: browser.ShadowRoot, MutationObserver: browser.MutationObserver, SVGElement: browser.SVGElement,
  HTMLInputElement: browser.HTMLInputElement, HTMLIFrameElement: browser.HTMLIFrameElement,
  ResizeObserver: browser.ResizeObserver, getComputedStyle: browser.getComputedStyle.bind(browser),
  requestAnimationFrame: browser.requestAnimationFrame.bind(browser), cancelAnimationFrame: browser.cancelAnimationFrame.bind(browser),
  IS_REACT_ACT_ENVIRONMENT: true,
})) {
  descriptors.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
  Object.defineProperty(globalThis, key, { value, configurable: true });
}
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input: RequestInfo | URL): Promise<Response> => {
  const url = new URL(input instanceof Request ? input.url : String(input), 'http://localhost');
  if (url.pathname === '/api/config/settings') return new Response(null, { status: 204 });
  if (url.pathname.includes('session')) return new Response(null, { status: 503 });
  return Response.json({ home: '/home', chatsRoot: '/managed/chats', directory: '/home', project: { directory: '/home' }, data: [], files: [], items: [] });
};

const { createRoot } = await import('react-dom/client');
const { I18nProvider } = await import('@/lib/i18n');
const { RuntimeAPIProvider } = await import('@/contexts/RuntimeAPIProvider');
const { ThemeSystemProvider } = await import('@/contexts/ThemeSystemContext');
const { createWebAPIs } = await import('../../../../../../web/src/api');
const { OpenCode } = await import('@opencode/client');
const { SyncProvider } = await import('@/sync/sync-context');
const { MobileSessionsSheet } = await import('@/apps/MobileSessionsSheet');
const { useSessionFoldersStore } = await import('@/stores/useSessionFoldersStore');
const { closeNewFolderRequest, requestNewFolder } = await import('./newFolderRequest');

const apis = createWebAPIs();
const sdk = OpenCode.make({ baseUrl: 'http://sidebar.test', fetch: () => new Promise<Response>(() => undefined) });
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => {
    closeNewFolderRequest();
    root.unmount();
  });
  document.body.replaceChildren();
  useSessionFoldersStore.setState(useSessionFoldersStore.getInitialState());
});

afterAll(async () => {
  globalThis.fetch = originalFetch;
  await browser.happyDOM.close();
  for (const [key, descriptor] of descriptors) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

const dialogs = () => [...document.querySelectorAll('[role="dialog"]')]
  .filter((dialog) => dialog.querySelector('input') && dialog.textContent?.includes('New folder'));

test('the phone session list, closed beside the tablet chat, names a new folder that a menu asks for', async () => {
  await act(async () => root.render(
    <RuntimeAPIProvider apis={apis}><ThemeSystemProvider><I18nProvider><SyncProvider sdk={sdk} directory="">
      <MobileSessionsSheet open={false} variant="sidebar" onOpenChange={() => undefined} />
    </SyncProvider></I18nProvider></ThemeSystemProvider></RuntimeAPIProvider>,
  ));
  expect(dialogs()).toHaveLength(0);

  await act(async () => requestNewFolder({
    projectLabel: 'repo',
    create: (name) => { useSessionFoldersStore.getState().createFolder('/repo', name); },
  }));
  expect(dialogs()).toHaveLength(1);

  const input = dialogs()[0]!.querySelector('input')!;
  const setValue = Object.getOwnPropertyDescriptor(browser.HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => {
    setValue.call(input, 'Release work');
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
  await act(async () => {
    [...dialogs()[0]!.querySelectorAll('button')].find((button) => button.textContent === 'Create and move')!.click();
  });

  expect(useSessionFoldersStore.getState().getFoldersForScope('/repo').map((folder) => folder.name)).toEqual(['Release work']);
  expect(dialogs()).toHaveLength(0);
});
