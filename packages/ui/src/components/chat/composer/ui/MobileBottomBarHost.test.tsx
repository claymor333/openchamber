import { afterEach, beforeEach, expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { installDom, type TestDom } from '@/components/chat/engine/native/testing/dom';
import { ComposerPromptReadOnlyContext } from '@/lib/dictation/composerRecording';
import { MobileBottomBarHostContext } from '@/lib/mobileBottomBar';
import { MobileBottomBarHost } from './MobileBottomBarHost';

let dom: TestDom;
let root: Root;
let host: HTMLElement | null = null;
const attach = (node: HTMLElement | null) => { host = node; };
const render = (offered: boolean, readOnly: boolean) => act(async () => root.render(
  <MobileBottomBarHostContext.Provider value={offered ? attach : null}>
    <ComposerPromptReadOnlyContext.Provider value={readOnly}>
      <MobileBottomBarHost />
    </ComposerPromptReadOnlyContext.Provider>
  </MobileBottomBarHostContext.Provider>,
));

beforeEach(() => {
  dom = installDom();
  root = createRoot(document.body);
  host = null;
});
afterEach(async () => {
  await act(async () => root.unmount());
  await dom.restore();
});

test('an editable composer offers the shell a place for the bar', async () => {
  await render(true, false);
  expect(host?.isConnected).toBe(true);
});

test('a read-only session takes the place back, so the header returns to the top', async () => {
  await render(true, false);
  await render(true, true);
  expect(host).toBeNull();
  expect(document.body.childElementCount).toBe(0);
});

test('a composer outside the mobile shell draws nothing', async () => {
  await render(false, false);
  expect(host).toBeNull();
  expect(document.body.childElementCount).toBe(0);
});
