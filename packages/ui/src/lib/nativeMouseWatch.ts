import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { z } from 'zod';

import { isAndroidApp } from '@/lib/platform';

type NativeMouseReport = 'over' | 'out' | 'press';

export interface MouseRegion {
  left?: number;
  right?: number;
  top: number;
}

interface MouseWatchPlugin {
  watch(region: MouseRegion & { id: number }): Promise<void>;
  stop(options: { id: number }): Promise<void>;
  addListener(event: 'mouse', handler: (event: { id: number; at: NativeMouseReport }) => void): Promise<PluginListenerHandle>;
}

const MouseWatch = registerPlugin<MouseWatchPlugin>('MouseWatch');
const reportSchema = z.object({ id: z.number(), at: z.enum(['over', 'out', 'press']) });

let lastId = 0;

const toDevicePixels = ({ left, right, top }: MouseRegion): MouseRegion => {
  const scale = window.devicePixelRatio || 1;
  const region: MouseRegion = { top: top * scale };
  if (left !== undefined) region.left = left * scale;
  if (right !== undefined) region.right = right * scale;
  return region;
};

export const watchNativeMouse = (readRegion: () => MouseRegion, onReport: (at: NativeMouseReport) => void): (() => void) => {
  if (!isAndroidApp()) return () => {};
  lastId += 1;
  const id = lastId;
  const listener = MouseWatch.addListener('mouse', (event) => {
    const report = reportSchema.safeParse(event);
    if (report.success && report.data.id === id) onReport(report.data.at);
  });
  const watch = () => { void MouseWatch.watch({ id, ...toDevicePixels(readRegion()) }).catch(() => {}); };
  watch();
  window.addEventListener('resize', watch);
  return () => {
    window.removeEventListener('resize', watch);
    void MouseWatch.stop({ id }).catch(() => {});
    void listener.then((handle) => handle.remove()).catch(() => {});
  };
};
