import React from 'react';

import { useI18n } from '@/lib/i18n';
import { useUIStore } from '@/stores/useUIStore';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { swipeDirectionOf, type SessionSwipeDirection } from '@/apps/headerSessionSwipe';
import { readSwipeTargets, swipeTargetPlace, type SwipeTargets } from '@/apps/headerSessionSwipeTargets';
import { notifySessionSwipeReady } from '@/apps/mobileHaptics';
import { swipeEdgeAt } from '@/apps/useEdgeSwipe';

const SLOP_PX = 8;
const COMMIT_PX = 72;
const MAX_TRAVEL_PX = 104;

type Gesture = {
  pointerId: number;
  startX: number;
  startY: number;
  targets: SwipeTargets | null;
  vibrated: boolean;
};

export type SessionSwipePreview = { direction: SessionSwipeDirection; ready: boolean; text: string };

const isSwipeSurface = (event: React.PointerEvent<HTMLElement>): boolean => (
  event.isPrimary
  && event.button === 0
  && !(event.target instanceof Element && event.target.closest('[role="dialog"]'))
  && !swipeEdgeAt(event.currentTarget, event.clientX)
  && document.getSelection()?.isCollapsed !== false
);

type HeaderSessionSwipeOptions = {
  enabled: boolean;
  onSwipeStart: () => void;
  notifyReady?: () => void;
};

export const useHeaderSessionSwipe = ({ enabled, onSwipeStart, notifyReady = notifySessionSwipeReady }: HeaderSessionSwipeOptions) => {
  const { t, direction: textDirection } = useI18n();
  const surfaceRef = React.useRef<HTMLSpanElement>(null);
  const gestureRef = React.useRef<Gesture | null>(null);
  const suppressClickRef = React.useRef(false);
  const [preview, setPreview] = React.useState<SessionSwipePreview | null>(null);

  const follow = (offset: number) => {
    const surface = surfaceRef.current;
    if (!surface) return;
    surface.parentElement?.setAttribute('data-session-swiping', '');
    surface.style.transition = 'none';
    surface.style.transform = `translate3d(${offset}px, 0, 0)`;
  };

  const end = React.useCallback((rebounds = true) => {
    const swiped = Boolean(gestureRef.current?.targets);
    gestureRef.current = null;
    setPreview(null);
    const surface = surfaceRef.current;
    if (!swiped || !surface) return;
    surface.parentElement?.removeAttribute('data-session-swiping');
    if (rebounds) surface.style.transition = '';
    surface.style.transform = '';
    surface.getBoundingClientRect();
    surface.style.transition = '';
  }, []);

  React.useEffect(() => {
    if (!enabled) end();
  }, [enabled, end]);

  const describe = (targets: SwipeTargets, direction: SessionSwipeDirection): string => {
    const target = targets[direction];
    if (target) {
      const title = target.session.title?.trim() || t('mobile.sessions.untitled');
      return [title, ...swipeTargetPlace(target, t('sessions.sidebar.activity.chatsTitle')).filter((part) => part !== title)].join(' · ');
    }
    return targets.listLoaded ? t('mobile.header.swipe.boundary') : t('mobile.header.swipe.loading');
  };

  const move = (gesture: Gesture, targets: SwipeTargets, displacementX: number): SessionSwipeDirection | null => {
    follow(Math.max(-MAX_TRAVEL_PX, Math.min(MAX_TRAVEL_PX, displacementX)));
    if (Math.abs(displacementX) < COMMIT_PX) {
      setPreview(null);
      return null;
    }
    const direction = swipeDirectionOf(displacementX, textDirection === 'rtl');
    const ready = targets[direction] !== null;
    setPreview((current) => (current?.direction === direction ? current : { direction, ready, text: describe(targets, direction) }));
    if (ready && !gesture.vibrated) {
      gesture.vibrated = true;
      notifyReady();
    }
    return ready ? direction : null;
  };

  const onPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    end();
    suppressClickRef.current = false;
    if (!enabled || !isSwipeSurface(event)) return;
    gestureRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, targets: null, vibrated: false };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const displacementX = event.clientX - gesture.startX;
    const displacementY = event.clientY - gesture.startY;
    if (!gesture.targets) {
      if (Math.max(Math.abs(displacementX), Math.abs(displacementY)) <= SLOP_PX) return;
      if (Math.abs(displacementY) >= Math.abs(displacementX)) {
        gestureRef.current = null;
        return;
      }
      event.currentTarget.setPointerCapture(event.pointerId);
      suppressClickRef.current = true;
      onSwipeStart();
      gesture.targets = readSwipeTargets(useUIStore.getState().mobileSessionSwipeLimit);
    }
    move(gesture, gesture.targets, displacementX);
  };

  const onPointerUp = (event: React.PointerEvent<HTMLElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const direction = gesture.targets ? move(gesture, gesture.targets, event.clientX - gesture.startX) : null;
    const session = direction ? gesture.targets?.[direction]?.session : undefined;
    const opens = direction !== null && session !== undefined && readSwipeTargets(useUIStore.getState().mobileSessionSwipeLimit)[direction]?.session.id === session.id;
    end(!opens);
    if (!opens) return;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    void useSessionUIStore.getState().setCurrentSession(session.id, session.directory);
  };

  const onPointerCancel = (event: React.PointerEvent<HTMLElement>) => {
    if (gestureRef.current?.pointerId === event.pointerId) end();
    suppressClickRef.current = false;
  };

  const onClickCapture = (event: React.MouseEvent<HTMLElement>) => {
    const fromSwipe = suppressClickRef.current && event.detail > 0;
    suppressClickRef.current = false;
    if (!fromSwipe) return;
    event.preventDefault();
    event.stopPropagation();
  };

  return {
    surfaceRef,
    preview,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onClickCapture },
  };
};
