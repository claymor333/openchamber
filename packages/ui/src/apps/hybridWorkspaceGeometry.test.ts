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
            workStatusReserved: false,
            chatCovered: false,
            workStatusColumnWidth: 324,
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
            workStatusReserved: false,
            chatCovered: false,
            workStatusColumnWidth: 324,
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
            workStatusReserved: false,
            chatCovered: false,
            workStatusColumnWidth: 324,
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
            workStatusReserved: false,
            chatCovered: false,
            workStatusColumnWidth: 324,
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
            workStatusReserved: false,
            chatCovered: false,
            workStatusColumnWidth: 324,
        })).toEqual({ workspacePanelWidth: 260, chatInsetEnd: 260 });
    });

    test('reserves the work-status column when the hybrid context panel is closed', () => {
        expect(resolveHybridWorkspaceGeometry({
            isHybridTablet: true,
            panelIsOpen: false,
            isExpanded: false,
            resizeWidth: 320,
            legacyWorkspacePanelWidth: 0,
            viewportWidth: 1468,
            sidebarWidth: 282,
            workStatusReserved: true,
            chatCovered: false,
            workStatusColumnWidth: 324,
        })).toEqual({ workspacePanelWidth: 324, chatInsetEnd: 368 });
    });

    test('does not reserve work-status space while another surface covers the chat', () => {
        expect(resolveHybridWorkspaceGeometry({
            isHybridTablet: true,
            panelIsOpen: false,
            isExpanded: false,
            resizeWidth: 320,
            legacyWorkspacePanelWidth: 0,
            viewportWidth: 1468,
            sidebarWidth: 282,
            workStatusReserved: true,
            chatCovered: true,
            workStatusColumnWidth: 324,
        })).toEqual({ workspacePanelWidth: 0, chatInsetEnd: 44 });
    });
});
