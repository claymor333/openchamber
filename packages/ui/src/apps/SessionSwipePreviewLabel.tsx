import React from 'react';

import { Icon } from '@/components/icon/Icon';
import { cn } from '@/lib/utils';
import type { SessionSwipePreview } from '@/hooks/useHeaderSessionSwipe';

export const SessionSwipePreviewLabel: React.FC<{ preview: SessionSwipePreview | null; placement: 'top' | 'bottom' }> = ({ preview, placement }) => {
  const [shown, setShown] = React.useState(preview);
  if (preview && preview !== shown) setShown(preview);

  return (
    <div
      aria-live="polite"
      data-session-swipe-preview={preview ? 'shown' : 'hidden'}
      className={cn(
        'pointer-events-none absolute inset-x-14 flex justify-center transition-opacity duration-150 motion-reduce:transition-none',
        placement === 'bottom' ? 'bottom-full mb-1' : 'top-full mt-1',
        preview ? 'opacity-100' : 'opacity-0',
      )}
    >
      {shown ? (
        <span className={cn(
          'flex min-w-0 items-center gap-1 typography-micro',
          placement === 'top' && 'rounded-full bg-background px-2 py-0.5',
          shown.ready ? 'text-primary' : 'text-muted-foreground',
        )}>
          <Icon name={shown.direction === 'next' ? 'arrow-right' : 'arrow-left'} className="size-3 shrink-0" />
          <span dir="auto" className="min-w-0 truncate">{shown.text}</span>
        </span>
      ) : null}
    </div>
  );
};
