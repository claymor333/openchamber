export const RAIL_WIDTH_PX = 44;

type HybridWorkspaceGeometryInput = {
  isHybridTablet: boolean;
  panelIsOpen: boolean;
  isExpanded: boolean;
  resizeWidth: number;
  legacyWorkspacePanelWidth: number;
  viewportWidth: number;
  sidebarWidth: number;
  railWidth: number;
  workStatusWidth: number;
};

type HybridWorkspaceGeometry = {
  workspacePanelWidth: number;
  chatInsetEnd: number;
};

export const resolveHybridWorkspaceGeometry = ({
  isHybridTablet,
  panelIsOpen,
  isExpanded,
  resizeWidth,
  legacyWorkspacePanelWidth,
  viewportWidth,
  sidebarWidth,
  railWidth,
  workStatusWidth,
}: HybridWorkspaceGeometryInput): HybridWorkspaceGeometry => {
  if (!isHybridTablet) {
    return { workspacePanelWidth: legacyWorkspacePanelWidth, chatInsetEnd: legacyWorkspacePanelWidth };
  }
  const openWidth = isExpanded ? Math.max(0, viewportWidth - sidebarWidth - railWidth) : resizeWidth;
  const workspacePanelWidth = panelIsOpen ? openWidth : 0;
  const chatInsetEnd = isExpanded ? railWidth : workspacePanelWidth + workStatusWidth + railWidth;
  return { workspacePanelWidth, chatInsetEnd };
};
