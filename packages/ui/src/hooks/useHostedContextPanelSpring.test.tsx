import { afterEach, describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

const dom = new Window({ url: 'http://localhost/mobile.html' });
Object.assign(globalThis, {
  window: dom,
  document: dom.document,
  navigator: dom.navigator,
  HTMLElement: dom.HTMLElement,
  Element: dom.Element,
  Node: dom.Node,
  getComputedStyle: dom.getComputedStyle.bind(dom),
  requestAnimationFrame: dom.requestAnimationFrame.bind(dom),
  cancelAnimationFrame: dom.cancelAnimationFrame.bind(dom),
  IS_REACT_ACT_ENVIRONMENT: true,
});

const { useHostedContextPanelSpring } = await import('./useHostedContextPanelSpring');

const Panel: React.FC<{ hostRef: React.RefObject<HTMLElement | null>; open: boolean; width: number }> = ({ hostRef, open, width }) => {
  const panelRef = React.useRef<HTMLElement | null>(null);
  const cardRef = React.useRef<HTMLDivElement | null>(null);
  const sizeFromDragRef = React.useRef(false);
  const writeWidthRef = React.useRef<((width: number) => void) | null>(null);
  useHostedContextPanelSpring({ hostRef, width, resizing: false, writeWidthRef }, {
    panelRef, cardRef, isOpen: open, isVertical: false, isResizing: false, disabled: false, coverChanged: false,
    size: width, closedSize: '0px', gutterSize: '0px', layoutAnimationMs: 0, sizeFromDragRef,
  });
  return <section ref={panelRef}><div ref={cardRef} /></section>;
};

const Shell: React.FC<{ open: boolean; width: number }> = ({ open, width }) => {
  const hostRef = React.useRef<HTMLElement | null>(null);
  return <aside ref={hostRef}><Panel hostRef={hostRef} open={open} width={width} /></aside>;
};

let root: Root;
const mount = async (open: boolean, width: number) => {
  const container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(<Shell open={open} width={width} />));
  // Happy DOM drops the `min()` width an open panel gets, so the target the spring writes beside it is read.
  return () => container.querySelector('aside')?.dataset.targetWidth;
};

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = '';
});

describe('useHostedContextPanelSpring', () => {
  test('sizes the shell of a panel that is already open when the shell mounts', async () => {
    const targetWidth = await mount(true, 916);
    expect(targetWidth()).toBe('916');
  });

  test('keeps the shell of a closed panel closed, and opens it to its width', async () => {
    const targetWidth = await mount(false, 380);
    expect(targetWidth()).toBe('0');
    await act(async () => root.render(<Shell open width={380} />));
    expect(targetWidth()).toBe('380');
  });
});
