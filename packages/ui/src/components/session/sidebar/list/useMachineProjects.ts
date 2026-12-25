import React from 'react';
import { useHasPairedMachines } from '@/hooks/useMachines';
import { isVSCodeRuntime } from '@/lib/desktop';
import { nodeIdOfLocation } from '@/lib/locations/location';
import { useNodesStore, type NodeMark } from '@/lib/locations/nodes-store';
import { machineGlyphs } from '@/lib/locations/machine-icons';
import { normalizePath } from '@/lib/pathNormalization';
import { updateDesktopSettings } from '@/lib/persistence';
import { captureRuntimeInstance } from '@/lib/runtime-switch';
import { useEnterprisePolicyStore } from '@/stores/useEnterprisePolicyStore';
import { isSplitByComputer, useSessionDisplayStore } from '@/stores/useSessionDisplayStore';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { machineWorksOf, unmatchedMachineProjects, type MachineProjectEntry } from './machineProjects';

const NO_ROOTS: ReadonlySet<string> = new Set();
const NO_MACHINES: ReadonlyMap<string, NodeMark> = new Map();

type MachinePolicy = Pick<ReturnType<typeof useEnterprisePolicyStore.getState>, 'status' | 'remoteMachines'>;

const policyAllowsMachines = (policy: MachinePolicy): boolean => policy.status !== 'known' || policy.remoteMachines;

export const useMachinesAllowed = (): boolean => useEnterprisePolicyStore(policyAllowsMachines) && !isVSCodeRuntime();

const mergedHubRoots = (registered: ReadonlyArray<{ path: string }>, listedByComputer: boolean): ReadonlySet<string> => (
  listedByComputer ? NO_ROOTS : new Set(registered.flatMap((project) => normalizePath(project.path) ?? []))
);

export const useMergedHubRoots = (registered: ReadonlyArray<{ path: string }>): ReadonlySet<string> => {
  const split = useSessionDisplayStore((state) => state.showOtherMachines && isSplitByComputer(state));
  const allowed = useMachinesAllowed();
  return React.useMemo(() => mergedHubRoots(registered, split && allowed), [allowed, registered, split]);
};

export const readSidebarMachines = (registered: ReadonlyArray<{ path: string }>) => {
  const display = useSessionDisplayStore.getState();
  const allowed = policyAllowsMachines(useEnterprisePolicyStore.getState()) && !isVSCodeRuntime();
  const nodes = allowed ? useNodesStore.getState().nodes : NO_MACHINES;
  const hubRoots = mergedHubRoots(registered, allowed && display.showOtherMachines && isSplitByComputer(display));
  return {
    works: machineWorksOf(nodes, hubRoots, display.showOtherMachines).ownership,
    projects: display.showOtherMachines ? unmatchedMachineProjects(nodes, hubRoots) : [],
  };
};

export const toggleSidebarMachines = async () => {
  const isCurrentRuntime = captureRuntimeInstance();
  const { showOtherMachines, setShowOtherMachines } = useSessionDisplayStore.getState();
  setShowOtherMachines(!showOtherMachines);
  const { ok } = await updateDesktopSettings({ sidebarShowOtherMachines: !showOtherMachines });
  if (!ok && isCurrentRuntime() && useSessionDisplayStore.getState().showOtherMachines !== showOtherMachines) {
    setShowOtherMachines(showOtherMachines);
  }
};

export const useMachineProjects = (registered: ReadonlyArray<{ path: string }>) => {
  const split = useSessionDisplayStore(isSplitByComputer);
  const hubRoots = useMergedHubRoots(registered);
  const allowed = useMachinesAllowed();
  const showOtherMachines = useSessionDisplayStore((state) => state.showOtherMachines);
  const machineProjects = useNodesStore((state) => (allowed && showOtherMachines ? JSON.stringify(unmatchedMachineProjects(state.nodes, hubRoots)) : '[]'));
  return React.useMemo(() => {
    const entries: MachineProjectEntry[] = JSON.parse(machineProjects);
    return entries.map(({ icon, color, machineIcon, ...entry }) => ({ ...entry, normalizedPath: entry.path, ...(split ? { icon, color } : { icon: machineGlyphs[machineIcon ?? 'server'] }) }));
  }, [machineProjects, split]);
};

export const useMobileSidebarProjects = (registered: ReadonlyArray<{ path: string }>) => {
  const machineProjects = useMachineProjects(registered);
  const hasMachines = useHasPairedMachines();
  return { hasProjects: registered.length > 0 || machineProjects.length > 0, hasMachines };
};

export const useOwnWorktreesByProject = () => {
  const published = useSessionUIStore((state) => state.availableWorktreesByProject);
  return React.useMemo(() => new Map([...published].filter(([path]) => nodeIdOfLocation(path) === null)), [published]);
};
