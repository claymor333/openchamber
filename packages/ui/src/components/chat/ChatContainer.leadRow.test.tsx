import { expect, test } from 'bun:test';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

import { installDom } from '@/components/chat/engine/native/testing/dom';

const directory = '/repo';
const sessionID = 'ses_lead_row';

type Phone = { host: HTMLElement; settle: () => Promise<void> };

const withPhoneLead = async (run: (phone: Phone) => Promise<void>, { readOnly = false, pinnedMessages = [] }: { readOnly?: boolean; pinnedMessages?: string[] } = {}) => {
    const dom = installDom(() => new Promise<Response>(() => {}));
    Reflect.set(dom.window, '__OPENCHAMBER_SURFACE__', 'mobile');
    dom.window.happyDOM.setViewport({ width: 390, height: 844 });
    const { ParityProviders } = await import('@/components/chat/engine/native/testing/ParityProviders');
    const { ChatContainer } = await import('./ChatContainer');
    const { RuntimeAPIContext } = await import('@/contexts/runtimeAPIContext');
    const { createWebAPIs } = await import('../../../../web/src/api/index');
    const { MobileWorkspaceContext } = await import('@/lib/mobileWorkspaceTabs');
    const { __ocResetTabletLayout } = await import('@/lib/tabletLayoutStore');
    const { withSessionLead } = await import('@/lib/sessionLead');
    const { useUIStore } = await import('@/stores/useUIStore');
    const { useSessionUIStore } = await import('@/sync/session-ui-store');
    const { useProjectsStore } = await import('@/stores/useProjectsStore');
    const { getSyncChildStores } = await import('@/sync/sync-refs');
    const sessionBefore = useSessionUIStore.getState();
    const projectsBefore = useProjectsStore.getState();
    const uiBefore = useUIStore.getState();
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    const settle = async () => {
        for (let round = 0; round < 40; round += 1) await act(async () => { await Promise.resolve(); });
    };
    try {
        __ocResetTabletLayout();
        useUIStore.setState({ isMobile: true, mobileUseBottomNavigation: true });
        useProjectsStore.setState({ projects: [{ id: 'repo', path: directory }] });
        useSessionUIStore.setState({ currentSessionId: sessionID, currentSessionDirectory: directory });
        await act(async () => root.render(
            <ParityProviders sessionId={sessionID} directory={directory}>
                <RuntimeAPIContext.Provider value={createWebAPIs()}>
                    <MobileWorkspaceContext.Provider value={null}>
                        <ChatContainer active autoOpenDraft={false} readOnly={readOnly} />
                    </MobileWorkspaceContext.Provider>
                </RuntimeAPIContext.Provider>
            </ParityProviders>,
        ));
        const store = getSyncChildStores().ensureChild(directory, { bootstrap: false });
        await act(async () => store.setState({
            session: [{
                id: sessionID, directory, projectID: 'repo', title: 'Lead', time: { created: 1, updated: 1 },
                cost: 0, tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
                metadata: withSessionLead(pinnedMessages.length ? { openchamber: { context_obligatory_messages: pinnedMessages.map((id) => ({ id, createdAt: 1, role: 'user' })) } } : {}, true, 1),
            }],
            message: { [sessionID]: [{ id: 'msg_1', sessionID, role: 'user', time: { created: 1 } }] },
            part: { msg_1: [{ id: 'prt_1', sessionID, messageID: 'msg_1', type: 'text', text: 'Hello' }] },
        }));
        await settle();
        await run({ host, settle });
    } finally {
        await act(async () => root.unmount());
        useUIStore.setState(uiBefore);
        useSessionUIStore.setState(sessionBefore);
        useProjectsStore.setState(projectsBefore);
        __ocResetTabletLayout();
        await dom.restore();
    }
};

const leadRows = (host: HTMLElement) => [...host.querySelectorAll<HTMLElement>('[data-lead-digest]')]
    .map((button) => button.closest<HTMLElement>('[data-chat-strip]'));

const pressKeepsFocus = (host: HTMLElement) => {
    const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    host.querySelector('[data-lead-activity]')?.dispatchEvent(press);
    return press.defaultPrevented;
};

test('with the bottom bar on, the lead row sits directly above the message box; with it off, at the top', () => withPhoneLead(async ({ host, settle }) => {
    const [docked, ...others] = leadRows(host);
    if (!docked) throw new Error('The lead row is not on screen');
    expect(others).toHaveLength(0);
    expect(docked.closest('form')).not.toBeNull();
    expect(docked.nextElementSibling?.querySelector('[data-composer-box]')).not.toBeNull();
    expect(docked.hasAttribute('data-composer-persistent-rows')).toBe(true);
    expect(pressKeepsFocus(host)).toBe(true);

    const { useUIStore } = await import('@/stores/useUIStore');
    await act(async () => useUIStore.setState({ mobileUseBottomNavigation: false }));
    await settle();

    const [atTop, ...more] = leadRows(host);
    if (!atTop) throw new Error('The lead row left with the bottom bar');
    expect(more).toHaveLength(0);
    expect(atTop.closest('form')).toBeNull();
    expect(atTop.parentElement?.hasAttribute('data-composer-bound')).toBe(true);
    expect(atTop.hasAttribute('data-composer-persistent-rows')).toBe(false);
    expect(pressKeepsFocus(host)).toBe(false);
}), 30_000);

test('the docked lead row counts the pins, so no strip is left at the top', () => withPhoneLead(async ({ host }) => {
    const [docked] = leadRows(host);
    const pins = host.querySelector('[data-pinned-row]');
    if (!docked || !pins) throw new Error('The lead row or its pins are not on screen');
    expect(docked.contains(pins)).toBe(true);
    expect(pins.textContent).toBe('1');
    expect(host.querySelectorAll('[data-chat-strip]')).toHaveLength(1);
}, { pinnedMessages: ['msg_1'] }), 30_000);

test('a phone chat that takes no prompt keeps one lead row above its banner', () => withPhoneLead(async ({ host }) => {
    const [docked, ...others] = leadRows(host);
    if (!docked) throw new Error('The lead row is not on screen');
    expect(others).toHaveLength(0);
    expect(docked.closest('[data-composer-slot] [data-composer-transient]')).not.toBeNull();
}, { readOnly: true }), 30_000);
