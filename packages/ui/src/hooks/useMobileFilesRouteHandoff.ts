import React from 'react';
import { getRuntimeKey } from '@/lib/runtime-switch';
import type { MobileFilesRoute } from '@/apps/mobileFilesList';

export function useMobileFilesRouteHandoff(
  root: string,
  route: MobileFilesRoute,
  onRouteChange?: (value: { root: string; runtimeKey: string; route: MobileFilesRoute }) => void,
  onActiveFileChange?: (path: string | null, root: string) => void,
) {
  React.useLayoutEffect(() => {
    onRouteChange?.({ root, runtimeKey: getRuntimeKey(), route });
  }, [onRouteChange, root, route]);
  React.useEffect(() => {
    onActiveFileChange?.(route.type === 'file' ? route.path : null, root);
  }, [onActiveFileChange, root, route]);
}
