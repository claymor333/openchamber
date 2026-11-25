import React, { act } from 'react';
import { expect, test } from 'bun:test';
import { createRoot } from 'react-dom/client';
import { Window } from 'happy-dom';

import { GuestPanelContent } from './GuestPanelContent';
import { useGuestsStore } from '@/lib/guests/store';
import type { InstalledGuest } from '@/lib/guests/types';
import { I18nProvider } from '@/lib/i18n';

test('roomy tablet shared guest panels use the generic surface and approval fallback', async () => {
  const dom = new Window({ url: 'http://localhost' });
  const originals = new Map<string, PropertyDescriptor | undefined>();
  const globals = {
    window: dom,
    document: dom.document,
    navigator: dom.navigator,
    location: dom.location,
    Element: dom.Element,
    HTMLElement: dom.HTMLElement,
    Node: dom.Node,
    Event: dom.Event,
    MutationObserver: dom.MutationObserver,
    ResizeObserver: dom.ResizeObserver,
    getComputedStyle: dom.getComputedStyle.bind(dom),
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  for (const [name, value] of Object.entries(globals)) {
    originals.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  }
  const guest: InstalledGuest = {
    id: 'resource-monitor',
    name: 'Resource Monitor',
    icon: 'pulse',
    entry: 'panel.html',
    enabled: false,
    capabilities: { requested: ['service'], granted: [] },
    service: { runtime: 'host', granted: false, surface: true },
  };
  useGuestsStore.setState({ status: 'ready', guests: [guest], runtimeKey: 'tablet-test' });
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);

  try {
    await act(async () => root.render(
      <I18nProvider>
        <GuestPanelContent mode="plugin:resource-monitor" sharedSurface surfaceMounted docking={null} />
      </I18nProvider>,
    ));

    expect(container.textContent).toContain("This extension's view is unavailable.");
    expect(container.querySelector('iframe')).toBeNull();
  } finally {
    await act(async () => root.unmount());
    container.remove();
    useGuestsStore.getState().resetForRuntimeSwitch('');
    await dom.happyDOM.close();
    for (const [name, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
  }
});
