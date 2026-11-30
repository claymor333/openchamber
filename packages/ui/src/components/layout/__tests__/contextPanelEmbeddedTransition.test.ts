import { describe, expect, test } from 'bun:test';
import { resolveEmbeddedContextPanelLayout } from '../contextPanelEmbeddedLayout';

describe('embedded ContextPanel layout', () => {
  const base = {
    embeddedWidth: 380,
    embeddedResizing: false,
    isVertical: false,
    gutterSize: '0.875rem',
    layoutAnimationMs: 200,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
  };

  test('returns null when not embedded or when vertical', () => {
    expect(resolveEmbeddedContextPanelLayout({ ...base, embeddedWidth: undefined })).toBeNull();
    expect(resolveEmbeddedContextPanelLayout({ ...base, isVertical: true })).toBeNull();
  });

  test('follows --oc-ipad-sidebar-width and preserves layout animation when idle', () => {
    const layout = resolveEmbeddedContextPanelLayout(base);
    expect(layout).not.toBeNull();
    expect(layout!.panelStyle.width).toBe('min(var(--oc-ipad-sidebar-width), 100%)');
    expect(layout!.panelStyle.maxWidth).toBe('100%');
    expect(layout!.panelStyle.overflowX).toBe('clip');
    expect(layout!.cardWidth).toBe('calc(min(var(--oc-ipad-sidebar-width), 100%) - 0.875rem)');
    expect(layout!.transitionDuration).toBe('200ms');
    expect(layout!.panelStyle.transitionDuration).toBe('200ms');
    expect(layout!.suppressTransition).toBe(false);
  });

  test('suppresses transitions only while actively resizing', () => {
    const layout = resolveEmbeddedContextPanelLayout({ ...base, embeddedResizing: true });
    expect(layout).not.toBeNull();
    expect(layout!.transitionDuration).toBe('0ms');
    expect(layout!.panelStyle.transitionDuration).toBe('0ms');
    expect(layout!.suppressTransition).toBe(true);
  });
});
