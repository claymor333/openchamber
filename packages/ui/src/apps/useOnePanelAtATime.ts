import React from 'react';

export function useOnePanelAtATime({
  roomyForOnePanel, roomyForPanels, sidebarOpen, workspaceOpen, setSidebarOpen, setWorkspaceOpen,
}: {
  roomyForOnePanel: boolean;
  roomyForPanels: boolean;
  sidebarOpen: boolean;
  workspaceOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  setWorkspaceOpen: (open: boolean) => void;
}): void {
  const displacedPanelRef = React.useRef<'sidebar' | 'workspace' | null>(null);
  const previousPanelsRef = React.useRef({ sidebarOpen, workspaceOpen });
  React.useLayoutEffect(() => {
    const previous = previousPanelsRef.current;
    previousPanelsRef.current = { sidebarOpen, workspaceOpen };
    if (!roomyForOnePanel) {
      const displaced = displacedPanelRef.current;
      displacedPanelRef.current = null;
      if (roomyForPanels && displaced === 'sidebar') setSidebarOpen(true);
      else if (roomyForPanels && displaced === 'workspace') setWorkspaceOpen(true);
      return;
    }
    const sidebarOpened = sidebarOpen && !previous.sidebarOpen;
    const workspaceOpened = workspaceOpen && !previous.workspaceOpen;
    if (sidebarOpen && workspaceOpen) {
      if (sidebarOpened && !workspaceOpened) {
        displacedPanelRef.current = 'workspace';
        setWorkspaceOpen(false);
      } else {
        displacedPanelRef.current = 'sidebar';
        setSidebarOpen(false);
      }
      return;
    }
    if (!workspaceOpen && previous.workspaceOpen && displacedPanelRef.current === 'sidebar') {
      displacedPanelRef.current = null;
      setSidebarOpen(true);
    } else if (!sidebarOpen && previous.sidebarOpen && displacedPanelRef.current === 'workspace') {
      displacedPanelRef.current = null;
      setWorkspaceOpen(true);
    }
  }, [roomyForOnePanel, roomyForPanels, setSidebarOpen, setWorkspaceOpen, sidebarOpen, workspaceOpen]);
}
