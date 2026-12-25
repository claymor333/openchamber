import { HYBRID_PANEL_MIN_WIDTH, WORK_STATUS_COLUMN_WIDTH } from '@/components/chat/work-status/useWorkStatusVisibility';

export const RAIL_WIDTH_PX = 44;

const CHAT_WIDTH_KEPT_FROM_PANEL = 400;

export const resolvePanelLimitBesideWorkStatus = (chatAreaWidth: number): number => (
  Math.max(HYBRID_PANEL_MIN_WIDTH, chatAreaWidth - WORK_STATUS_COLUMN_WIDTH - CHAT_WIDTH_KEPT_FROM_PANEL)
);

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
