import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { OpenCode } from '@opencode/client';
import { I18nProvider, useI18nStore } from '@/lib/i18n';
import type { Session } from '@/lib/opencode/model';
import { __ocResetTabletLayout } from '@/lib/tabletLayoutStore';
import { useDirectoryStore } from '@/stores/useDirectoryStore';
import { useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
import { useProjectsStore } from '@/stores/useProjectsStore';
import { useUIStore } from '@/stores/useUIStore';
import { ChildStoreManager } from '@/sync/child-store';
import { SessionMessageLoader } from '@/sync/session-message-loader';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { SyncRuntimeContext, type SyncRuntime } from '@/sync/sync-runtime-context';
import { useHeaderSessionSwipe } from '@/hooks/useHeaderSessionSwipe';
import { MobileHeader } from './MobileHeader';
import { SessionSwipePreviewLabel } from './SessionSwipePreviewLabel';

const DIR = '/workspace';
const WIDTH = 390;
const session = (id: string, updated: number): Session => ({
  id, projectID: 'proj_1', directory: DIR, title: `Title ${id}`, cost: 0,
  tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
  time: { created: updated, updated },
});

const ignore = () => {};
const VibrationProbe: React.FC<{ notifyReady: () => void }> = ({ notifyReady }) => {
  const swipe = useHeaderSessionSwipe({ enabled: true, onSwipeStart: ignore, notifyReady });
  return (
    <header {...swipe.handlers}>
      <button type="button" aria-haspopup="dialog"><span ref={swipe.surfaceRef}>Title</span></button>
      <SessionSwipePreviewLabel preview={swipe.preview} placement="bottom" />
    </header>
  );
};

describe('MobileHeader session swipe', () => {
  let dom: Window;
  let root: Root;
  let runtime: SyncRuntime;
  let globals: Map<string, PropertyDescriptor | undefined>;
  let restoreStores: () => void;
  let opened: Array<[string | null, string | null | undefined]>;

  let vibrations: number;
  const render = (placement: 'top' | 'bottom' = 'bottom') => (
    mount(<MobileHeader placement={placement} onOpenSessions={ignore} onOpenWorkspace={ignore} />)
  );
  const renderProbe = () => mount(<VibrationProbe notifyReady={() => { vibrations += 1; }} />);
  const mount = async (content: React.ReactElement) => {
    await act(async () => root.render(
      <I18nProvider><SyncRuntimeContext.Provider value={runtime}>
        {content}
      </SyncRuntimeContext.Provider></I18nProvider>,
    ));
    const header = document.querySelector('header');
    if (!header) throw new Error('Missing header');
    Object.defineProperty(header, 'clientWidth', { configurable: true, value: WIDTH });
    header.setPointerCapture = () => {};
  };
  const title = () => {
    const button = document.querySelector<HTMLButtonElement>('header button[aria-haspopup="dialog"]');
    if (!button) throw new Error('Missing title button');
    return button;
  };
  const point = (type: string, x: number, y = 20, target: Element = title()) => act(async () => {
    target.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0, clientX: x, clientY: y,
    }));
  });
  const swipe = async (from: number, to: number, y = 20) => {
    await point('pointerdown', from);
    await point('pointermove', from + (to - from) / 2, 20 + (y - 20) / 2);
    await point('pointermove', to, y);
  };
  const preview = () => document.querySelector('[data-session-swipe-preview="shown"]')?.textContent ?? null;

  beforeEach(() => {
    vibrations = 0;
    opened = [];
    const [sessionUI, global, projects, directory, ui] = [
      useSessionUIStore.getState(), useGlobalSessionsStore.getState(), useProjectsStore.getState(), useDirectoryStore.getState(), useUIStore.getState(),
    ];
    restoreStores = () => {
      useSessionUIStore.setState(sessionUI, true);
      useGlobalSessionsStore.setState(global, true);
      useProjectsStore.setState(projects, true);
      useDirectoryStore.setState(directory, true);
      useUIStore.setState(ui, true);
    };
    dom = new Window({ width: WIDTH, height: 844 });
    globals = new Map();
    for (const [name, value] of Object.entries({
      window: dom, document: dom.document, HTMLElement: dom.HTMLElement, Element: dom.Element, Node: dom.Node,
      Event: dom.Event, CustomEvent: dom.CustomEvent, PointerEvent: dom.PointerEvent, DOMRect: dom.DOMRect, MouseEvent: dom.MouseEvent, IS_REACT_ACT_ENVIRONMENT: true,
    })) {
      globals.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
      Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
    }
    const childStores = new ChildStoreManager();
    runtime = {
      childStores, runtimeKey: 'header-swipe-test',
      sdk: OpenCode.make({ baseUrl: 'https://header-swipe.test', fetch: async () => { throw new Error('A swipe reads the stores without a request'); } }),
      messageLoader: new SessionMessageLoader(childStores, {
        sdk: { getSessionMessages: async () => { throw new Error('The header does not load messages'); } },
        runtimeKey: 'header-swipe-test',
      }),
      currentDirectory: { get: () => DIR, subscribe: () => () => {} },
    };
    root = createRoot(document.body);
    useDirectoryStore.setState({ currentDirectory: DIR });
    useProjectsStore.setState({ projects: [{ id: 'one', path: DIR, label: 'Workspace' }] });
    useGlobalSessionsStore.getState().resetForRuntimeSwitch();
    for (const row of [session('new', 3), session('mid', 2), session('old', 1)]) useGlobalSessionsStore.getState().upsertSession(row);
    useGlobalSessionsStore.setState({ hasLoaded: true, status: 'ready' });
    useSessionUIStore.setState({
      currentSessionId: 'mid', currentSessionDirectory: DIR,
      setCurrentSession: async (id, directory) => { opened.push([id, directory]); },
    });
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    runtime.messageLoader.dispose();
    runtime.childStores.disposeAll();
    useI18nStore.setState({ locale: 'en' });
    restoreStores();
    await dom.happyDOM.abort();
    for (const [name, descriptor] of globals) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
  });

  for (const placement of ['top', 'bottom'] as const) {
    test(`opens the neighbour on release with the header at the ${placement}`, async () => {
      await render(placement);
      await swipe(200, 110);
      expect(opened).toEqual([]);
      await point('pointerup', 110);
      expect(opened).toEqual([['old', DIR]]);
      await swipe(200, 290);
      await point('pointerup', 290);
      expect(opened).toEqual([['old', DIR], ['new', DIR]]);
    });
  }

  test('steps through the recent list of the session switcher, entry by entry', async () => {
    useProjectsStore.setState({
      projects: [{ id: 'one', path: DIR, label: 'Workspace' }, { id: 'two', path: '/second', label: 'Second' }, { id: 'three', path: '/third', label: 'Third' }],
      activeProjectId: 'one',
    });
    useGlobalSessionsStore.getState().resetForRuntimeSwitch();
    const folders = [DIR, '/second', '/third'];
    for (let index = 0; index < 12; index += 1) {
      useGlobalSessionsStore.getState().upsertSession({ ...session(`s${index}`, 100 - index * 2), directory: index === 1 ? '/trees/topic' : folders[index % 3] });
    }
    useGlobalSessionsStore.getState().upsertSession({ ...session('stray', 95), directory: '/elsewhere' });
    useGlobalSessionsStore.getState().upsertSession({ ...session('child', 99), parentID: 's4' });
    useGlobalSessionsStore.setState({ hasLoaded: true, status: 'ready' });
    useSessionUIStore.setState({
      availableWorktreesByProject: new Map([['/second', [{ path: '/trees/topic', projectDirectory: '/second', branch: 'topic', label: 'topic' }]]]),
      currentSessionId: 's0',
      setCurrentSession: async (id, directory) => {
        opened.push([id, directory]);
        useSessionUIStore.setState({ currentSessionId: id });
      },
    });
    await render();
    const listed = async () => {
      await act(async () => title().click());
      const rows = [...document.querySelectorAll('[role="dialog"] button')].map((row) => ({
        id: row.querySelector('[dir="auto"]')?.textContent?.replace('Title ', '') ?? '',
        meta: row.querySelector('[dir="auto"] + span')?.textContent ?? '',
      }));
      await act(async () => title().click());
      return rows;
    };
    const step = async (to: number) => {
      const before = opened.length;
      await swipe(200, to);
      const shown = preview();
      await point('pointerup', to);
      return { id: opened.length > before ? opened[before]?.[0] ?? null : null, shown };
    };
    const walk = async (to: number) => {
      const ids: string[] = [];
      for (let at = await step(to); at.id && ids.length < 20; at = await step(to)) ids.push(at.id);
      return ids;
    };

    const list = await listed();
    expect(list.map((row) => row.id)).toEqual(['s0', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9']);
    expect(list[1]?.meta).toBe('Second · topic');
    expect(await step(300)).toEqual({ id: null, shown: 'No adjacent session' });
    const first = await step(100);
    expect(first).toEqual({ id: 's1', shown: 'Title s1 · Second · topic' });
    expect(opened.at(-1)).toEqual(['s1', '/trees/topic']);
    expect(useProjectsStore.getState().activeProjectId).toBe('two');
    expect(await walk(100)).toEqual(list.slice(2).map((row) => row.id));
    expect(await walk(300)).toEqual(list.slice(0, -1).map((row) => row.id).reverse());

    await act(async () => useSessionUIStore.setState({ currentSessionId: 'child' }));
    expect((await step(100)).id).toBe('s5');

    await act(async () => useSessionUIStore.setState({ currentSessionId: 's11' }));
    expect((await listed()).map((row) => row.id)).toEqual(['s0', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's11']);
    expect((await step(100)).id).toBeNull();
    expect((await step(300)).id).toBe('s8');

    await act(async () => useSessionUIStore.setState({ currentSessionId: 'stray' }));
    expect((await step(100)).id).toBeNull();
    expect((await step(300)).id).toBeNull();
  });

  test('mirrors the directions in a right-to-left language', async () => {
    useI18nStore.setState({ locale: 'ar' });
    await render();
    await swipe(200, 290);
    await point('pointerup', 290);
    await swipe(200, 110);
    await point('pointerup', 110);
    expect(opened.map(([id]) => id)).toEqual(['old', 'new']);
  });

  test('names the session that would open and vibrates once when the release would open it', async () => {
    await renderProbe();
    await swipe(200, 140);
    expect(preview()).toBeNull();
    expect(vibrations).toBe(0);
    await point('pointermove', 128);
    expect(preview()).toBe('Title old · Workspace');
    expect(vibrations).toBe(1);
    await point('pointermove', 200);
    expect(preview()).toBeNull();
    await point('pointermove', 100);
    expect(vibrations).toBe(1);
    await point('pointermove', 200);
    await point('pointerup', 200);
    expect(opened).toEqual([]);
  });

  test('stops at the last session without vibrating', async () => {
    useSessionUIStore.setState({ currentSessionId: 'old' });
    await renderProbe();
    await swipe(200, 100);
    expect(preview()).toBe('No adjacent session');
    await point('pointerup', 100);
    expect(opened).toEqual([]);
    expect(vibrations).toBe(0);
  });

  test('says so while the session list is still loading', async () => {
    useGlobalSessionsStore.setState({ hasLoaded: false, status: 'loading' });
    await render();
    await swipe(200, 100);
    expect(preview()).toBe('Session list is still loading');
    await point('pointerup', 100);
    expect(opened).toEqual([]);
  });

  test('leaves taps, vertical movement, edge swipes, cancelled touches and text selection alone', async () => {
    await render();
    await point('pointerdown', 200);
    await point('pointerup', 203);
    await act(async () => title().click());
    expect(title().getAttribute('aria-expanded')).toBe('true');
    await act(async () => title().click());

    await swipe(200, 110, 160);
    await point('pointerup', 110, 160);
    await swipe(20, 200);
    await point('pointerup', 200);
    await swipe(380, 200);
    await point('pointerup', 200);
    await swipe(200, 100);
    await point('pointercancel', 100);
    await point('pointerup', 100);
    document.getSelection()?.selectAllChildren(title());
    expect(document.getSelection()?.isCollapsed).toBe(false);
    await swipe(200, 100);
    await point('pointerup', 100);
    expect(opened).toEqual([]);
  });

  test('reacts across the whole header beside an open sidebar', async () => {
    await render();
    const header = document.querySelector('header');
    if (!header) throw new Error('Missing header');
    header.getBoundingClientRect = () => new DOMRect(320, 0, WIDTH, 56);
    await swipe(600, 500);
    await point('pointerup', 500);
    expect(opened).toEqual([['old', DIR]]);
    await swipe(330, 500);
    await point('pointerup', 500);
    await swipe(700, 500);
    await point('pointerup', 500);
    expect(opened).toEqual([['old', DIR]]);
  });

  test('ends typing before the next session opens, so an unfinished word stays in its own draft', async () => {
    const editor = document.createElement('textarea');
    document.documentElement.append(editor);
    const typingAtOpen: boolean[] = [];
    useSessionUIStore.setState({ setCurrentSession: async () => { typingAtOpen.push(document.activeElement === editor); } });
    await render();
    editor.focus();
    await swipe(200, 170);
    await point('pointerup', 170);
    expect(document.activeElement === editor).toBe(true);
    await swipe(200, 100);
    await point('pointerup', 100);
    expect(typingAtOpen).toEqual([false]);
  });

  test('leaves a sideways drag in the open usage card alone', async () => {
    await render();
    await act(async () => document.querySelector<HTMLButtonElement>('header button[aria-label="Open session metadata"]')?.click());
    const card = document.querySelector('header [role="dialog"]');
    if (!card) throw new Error('Missing usage card');
    await point('pointerdown', 200, -80, card);
    await point('pointermove', 100, -80, card);
    expect(preview()).toBeNull();
    await point('pointerup', 100, -80, card);
    expect(opened).toEqual([]);
    expect(document.querySelector('header [role="dialog"]')).not.toBeNull();
  });

  test('drops the click a mouse swipe leaves on the title, but not a keyboard one', async () => {
    const mouseClick = () => act(async () => { title().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })); });
    await render();
    await swipe(200, 150);
    await point('pointerup', 150);
    await mouseClick();
    expect(title().getAttribute('aria-expanded')).toBe('false');
    await mouseClick();
    expect(title().getAttribute('aria-expanded')).toBe('true');
    await swipe(200, 150);
    await point('pointerup', 150);
    expect(title().getAttribute('aria-expanded')).toBe('false');
    await act(async () => title().click());
    expect(title().getAttribute('aria-expanded')).toBe('true');
  });

  test('does not open a session that stopped being the neighbour during the swipe', async () => {
    await render();
    await swipe(200, 100);
    await act(async () => useGlobalSessionsStore.getState().removeSessions(['old']));
    await point('pointerup', 100);
    expect(opened).toEqual([]);
  });

  test('does nothing on an open draft', async () => {
    useSessionUIStore.setState({ currentSessionId: null, currentSessionDirectory: null });
    await render();
    await swipe(200, 100);
    await point('pointerup', 100);
    expect(opened).toEqual([]);
    expect(preview()).toBeNull();
  });

  test('does nothing in the hybrid tablet layout', async () => {
    Reflect.set(dom, '__OPENCHAMBER_SURFACE__', 'mobile');
    dom.happyDOM.setViewport({ width: 1280, height: 800 });
    __ocResetTabletLayout();
    useUIStore.setState({ hybridTabletUIEnabled: true });
    try {
      await render('top');
      expect(document.querySelector('[data-session-swipe-preview]')).toBeNull();
      await swipe(200, 100);
      await point('pointerup', 100);
      expect(opened).toEqual([]);
    } finally {
      __ocResetTabletLayout();
    }
  });
});
