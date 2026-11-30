export const RAIL_WIDTH_PX = 44;

type HybridWorkspaceGeometryInput = {
  isHybridTablet: boolean;
  panelIsOpen: boolean;
  isExpanded: boolean;
  resizeWidth: number;
  legacyWorkspacePanelWidth: number;
  viewportWidth: number;
  sidebarWidth: number;
  workStatusReserved: boolean;
  chatCovered: boolean;
  workStatusColumnWidth: number;
};

type HybridWorkspaceGeometry = {
  workspacePanelWidth: number;
  chatInsetEnd: number;
};

export const resolveHybridWorkspaceGeometry = (input: HybridWorkspaceGeometryInput): HybridWorkspaceGeometry => {
  const {
    isHybridTablet,
    panelIsOpen,
    isExpanded,
    resizeWidth,
    legacyWorkspacePanelWidth,
    viewportWidth,
    sidebarWidth,
    workStatusReserved,
    chatCovered,
    workStatusColumnWidth,
  } = input;
  if (!isHybridTablet) {
    return { workspacePanelWidth: legacyWorkspacePanelWidth, chatInsetEnd: legacyWorkspacePanelWidth };
  }
  const workspacePanelWidth = panelIsOpen
    ? (isExpanded ? Math.max(0, viewportWidth - sidebarWidth - RAIL_WIDTH_PX) : resizeWidth)
    : workStatusReserved && !chatCovered
      ? workStatusColumnWidth
      : 0;
  const chatInsetEnd = isExpanded ? RAIL_WIDTH_PX : workspacePanelWidth + RAIL_WIDTH_PX;
  return { workspacePanelWidth, chatInsetEnd };
};
