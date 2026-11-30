import { afterAll, afterEach, describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

const browser = new Window({ url: 'http://localhost/' });
Object.assign(globalThis, {
  window: browser,
  document: browser.document,
  navigator: browser.navigator,
  Node: browser.Node,
  Element: browser.Element,
  HTMLElement: browser.HTMLElement,
  HTMLButtonElement: browser.HTMLButtonElement,
  HTMLDivElement: browser.HTMLDivElement,
  Event: browser.Event,
  MouseEvent: browser.MouseEvent,
  PointerEvent: browser.PointerEvent,
  FocusEvent: browser.FocusEvent,
  KeyboardEvent: browser.KeyboardEvent,
  requestAnimationFrame: browser.requestAnimationFrame.bind(browser),
  cancelAnimationFrame: browser.cancelAnimationFrame.bind(browser),
  IS_REACT_ACT_ENVIRONMENT: true,
});

const { OpenCode } = await import('@opencode/client');
const { I18nProvider } = await import('@/lib/i18n');
const { SyncProvider } = await import('@/sync/sync-context');
const { PromptNavigatorRail } = await import('./PromptNavigatorRail');
const { useUIStore } = await import('@/stores/useUIStore');

const sdk = OpenCode.make({
  baseUrl: 'https://sync.test',
  fetch: async (request) => {
    const path = new URL(request instanceof Request ? request.url : request.toString()).pathname;
    if (path.endsWith('/event')) {
      return new Response(new ReadableStream(), { headers: { 'content-type': 'text/event-stream' } });
    }
    const body = path.endsWith('/location')
      ? { directory: '/workspace', project: { id: 'project', directory: '/workspace', canonical: '/workspace' } }
      : { data: [] };
    return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
  },
});

const mounted: Array<{ root: Root; container: HTMLDivElement }> = [];

afterEach(async () => {
  while (mounted.length > 0) {
    const entry = mounted.pop()!;
    await act(async () => {
      entry.root.unmount();
    });
    entry.container.remove();
  }
  useUIStore.setState({ isPromptNavigatorPanelOpen: false });
});

afterAll(() => {
  browser.close();
});

const renderRail = async (opts: {
  isHybridTablet?: boolean;
  onSelectTurn?: (turnId: string) => void;
} = {}) => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted.push({ root, container });

  const turnIds = ['turn-1', 'turn-2', 'turn-3'];
  const previewsByTurnId = new Map([
    ['turn-1', [{ id: 'p1', sessionID: 's1', messageID: 'm1', type: 'text' as const, text: 'First prompt' }]],
    ['turn-2', [{ id: 'p2', sessionID: 's1', messageID: 'm2', type: 'text' as const, text: 'Second prompt' }]],
    ['turn-3', [{ id: 'p3', sessionID: 's1', messageID: 'm3', type: 'text' as const, text: 'Third prompt' }]],
  ]);

  await act(async () => {
    root.render(
      <SyncProvider sdk={sdk} directory="/workspace">
        <I18nProvider>
          <PromptNavigatorRail
            sessionId="s1"
            turnIds={turnIds}
            previewsByTurnId={previewsByTurnId}
            activeTurnId="turn-2"
            onSelectTurn={opts.onSelectTurn ?? (() => {})}
            canLoadEarlier={false}
            isLoadingOlder={false}
            onLoadEarlier={() => {}}
            isHybridTablet={opts.isHybridTablet}
          />
        </I18nProvider>
      </SyncProvider>,
    );
  });

  return container;
};

describe('PromptNavigatorRail hybrid tablet touch support', () => {
  test('opens on trigger tap, selects a turn on option click, and stays 44px touch-sized', async () => {
    const selected: string[] = [];
    const container = await renderRail({
      isHybridTablet: true,
      onSelectTurn: (turnId) => selected.push(turnId),
    });

    const trigger = container.querySelector<HTMLButtonElement>('button[aria-haspopup="listbox"]');
    expect(trigger).not.toBeNull();
    expect(trigger!.className).toContain('min-h-11');
    expect(trigger!.className).toContain('min-w-11');

    await act(async () => {
      trigger!.click();
    });

    const listbox = container.querySelector('[role="listbox"]');
    expect(listbox).not.toBeNull();

    const options = Array.from(container.querySelectorAll<HTMLElement>('[role="option"]'));
    expect(options).toHaveLength(3);
    expect(options[0]!.className).toContain('min-h-11');

    await act(async () => {
      options[0]!.click();
    });

    expect(selected).toEqual(['turn-1']);
    expect(container.querySelector('[role="listbox"]')).toBeNull();

    // Subsequent tap opens again immediately without hover suppression blocking click
    const reopenedTrigger = container.querySelector<HTMLButtonElement>('button[aria-haspopup="listbox"]');
    expect(reopenedTrigger).not.toBeNull();
    await act(async () => {
      reopenedTrigger!.click();
    });
    expect(container.querySelector('[role="listbox"]')).not.toBeNull();
  });

  test('dismisses on a short outside tap while ignoring drags outside', async () => {
    const container = await renderRail({ isHybridTablet: true });
    const trigger = container.querySelector<HTMLButtonElement>('button[aria-haspopup="listbox"]')!;

    await act(async () => {
      trigger.click();
    });
    expect(container.querySelector('[role="listbox"]')).not.toBeNull();

    // Drag outside (>= 6px) must NOT dismiss the open popover
    await act(async () => {
      document.dispatchEvent(new PointerEvent('pointerdown', { clientX: 300, clientY: 300, bubbles: true }));
      document.dispatchEvent(new PointerEvent('pointerup', { clientX: 320, clientY: 300, bubbles: true }));
    });
    expect(container.querySelector('[role="listbox"]')).not.toBeNull();

    // Short outside tap (< 6px) dismisses it
    await act(async () => {
      document.dispatchEvent(new PointerEvent('pointerdown', { clientX: 300, clientY: 300, bubbles: true }));
      document.dispatchEvent(new PointerEvent('pointerup', { clientX: 302, clientY: 301, bubbles: true }));
    });
    expect(container.querySelector('[role="listbox"]')).toBeNull();
  });

  test('desktop/non-hybrid mode keeps compact trigger and skips outside-tap dismissal', async () => {
    const container = await renderRail({ isHybridTablet: false });
    const trigger = container.querySelector<HTMLButtonElement>('button[aria-haspopup="listbox"]')!;
    expect(trigger.className).not.toContain('min-h-11');

    await act(async () => {
      trigger.click();
    });
    expect(container.querySelector('[role="listbox"]')).not.toBeNull();

    await act(async () => {
      document.dispatchEvent(new PointerEvent('pointerdown', { clientX: 300, clientY: 300, bubbles: true }));
      document.dispatchEvent(new PointerEvent('pointerup', { clientX: 300, clientY: 300, bubbles: true }));
    });
    expect(container.querySelector('[role="listbox"]')).not.toBeNull();
  });
});
