import { expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

import { installDom } from '@/components/chat/engine/native/testing/dom';
import { registerComposerInsetReader } from '../composer/state/composerInsetReaders';
import { useComposerPresentation } from './useComposerPresentation';

const ignore = () => {};

function Column({ slotHeight, rows }: { slotHeight: number; rows: readonly number[] }) {
    const { attachComposerSlot } = useComposerPresentation({
        currentSessionId: 'ses', materializedDraftSessionId: null, draftOpen: false,
        isDesktopExpandedInput: false, useCompactDraftLayout: true, clearMaterializedDraftSession: ignore, working: false,
    });
    return (
        <div>
            <div ref={registerComposerInsetReader} data-reader="" />
            <div ref={attachComposerSlot} data-height={slotHeight}>
                {rows.map((height, index) => <div key={index} data-composer-persistent-rows="" data-height={height} />)}
            </div>
        </div>
    );
}

test('every persistent row in the composer slot adds to the transcript end, not only the first', async () => {
    const dom = installDom();
    const observed: (() => void)[] = [];
    const previousObserver = globalThis.ResizeObserver;
    const previousRect = dom.window.HTMLElement.prototype.getBoundingClientRect;
    Object.defineProperty(dom.window.HTMLElement.prototype, 'getBoundingClientRect', {
        configurable: true,
        value(this: HTMLElement) { return new dom.window.DOMRect(0, 0, 390, Number(this.dataset.height ?? 0)); },
    });
    globalThis.ResizeObserver = class {
        constructor(callback: ResizeObserverCallback) { observed.push(() => callback([], this)); }
        observe() {}
        unobserve() {}
        disconnect() {}
    };
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    const tail = () => host.querySelector<HTMLElement>('[data-reader]')?.style.getPropertyValue('--chat-composer-tail-inset');
    try {
        await act(async () => root.render(<Column slotHeight={140} rows={[]} />));
        expect(tail()).toBe('220px');
        await act(async () => root.render(<Column slotHeight={216} rows={[36, 40]} />));
        await act(async () => { for (const resize of observed) resize(); });
        expect(tail()).toBe('296px');
    } finally {
        await act(async () => root.unmount());
        globalThis.ResizeObserver = previousObserver;
        Object.defineProperty(dom.window.HTMLElement.prototype, 'getBoundingClientRect', { configurable: true, value: previousRect });
        await dom.restore();
    }
});
