import { describe, expect, test } from 'bun:test';

import { resolveHybridWorkspaceGeometry } from './hybridWorkspaceGeometry';

describe('resolveHybridWorkspaceGeometry', () => {
    test('closed panel with rail: width 0, logical-end inset 44 (rail only)', () => {
        expect(resolveHybridWorkspaceGeometry({
            isHybridTablet: true,
            panelIsOpen: false,
            isExpanded: false,
            resizeWidth: 320,
            legacyWorkspacePanelWidth: 0,
            viewportWidth: 1468,
            sidebarWidth: 282,
            railWidth: 44,
            workStatusWidth: 0,
        })).toEqual({ workspacePanelWidth: 0, chatInsetEnd: 44 });
    });

    test('docked panel: width = resize, logical-end inset = resize + rail', () => {
        expect(resolveHybridWorkspaceGeometry({
            isHybridTablet: true,
            panelIsOpen: true,
            isExpanded: false,
            resizeWidth: 320,
            legacyWorkspacePanelWidth: 0,
            viewportWidth: 1468,
            sidebarWidth: 282,
            railWidth: 44,
            workStatusWidth: 0,
        })).toEqual({ workspacePanelWidth: 320, chatInsetEnd: 364 });
    });

    test('expanded overlay: width = chat area, logical-end inset is rail only', () => {
        expect(resolveHybridWorkspaceGeometry({
            isHybridTablet: true,
            panelIsOpen: true,
            isExpanded: true,
            resizeWidth: 320,
            legacyWorkspacePanelWidth: 0,
            viewportWidth: 1468,
            sidebarWidth: 282,
            railWidth: 44,
            workStatusWidth: 0,
        })).toEqual({ workspacePanelWidth: 1142, chatInsetEnd: 44 });
    });

    test('expanded panel clamps to 0 when the viewport is too narrow', () => {
        expect(resolveHybridWorkspaceGeometry({
            isHybridTablet: true,
            panelIsOpen: true,
            isExpanded: true,
            resizeWidth: 320,
            legacyWorkspacePanelWidth: 0,
            viewportWidth: 300,
            sidebarWidth: 282,
            railWidth: 44,
            workStatusWidth: 0,
        })).toEqual({ workspacePanelWidth: 0, chatInsetEnd: 44 });
    });

    test('non-hybrid passes legacy width and inset through', () => {
        expect(resolveHybridWorkspaceGeometry({
            isHybridTablet: false,
            panelIsOpen: true,
            isExpanded: false,
            resizeWidth: 320,
            legacyWorkspacePanelWidth: 260,
            viewportWidth: 1468,
            sidebarWidth: 282,
            railWidth: 44,
            workStatusWidth: 0,
        })).toEqual({ workspacePanelWidth: 260, chatInsetEnd: 260 });
    });

    const docked = {
        isHybridTablet: true,
        panelIsOpen: true,
        isExpanded: false,
        resizeWidth: 320,
        legacyWorkspacePanelWidth: 0,
        viewportWidth: 1468,
        sidebarWidth: 282,
        railWidth: 44,
        workStatusWidth: 0,
    };

    test('the Work Status column widens the inset, never the panel', () => {
        expect(resolveHybridWorkspaceGeometry({ ...docked, panelIsOpen: false, workStatusWidth: 310 }))
            .toEqual({ workspacePanelWidth: 0, chatInsetEnd: 354 });
        expect(resolveHybridWorkspaceGeometry({ ...docked, workStatusWidth: 310 }))
            .toEqual({ workspacePanelWidth: 320, chatInsetEnd: 674 });
    });

    test('a rail docked at the bottom takes no width', () => {
        expect(resolveHybridWorkspaceGeometry({ ...docked, railWidth: 0 }))
            .toEqual({ workspacePanelWidth: 320, chatInsetEnd: 320 });
        expect(resolveHybridWorkspaceGeometry({ ...docked, railWidth: 0, isExpanded: true }))
            .toEqual({ workspacePanelWidth: 1186, chatInsetEnd: 0 });
    });
});
