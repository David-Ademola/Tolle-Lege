import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { motion } from '@/theme/tokens';

/** Horizontal travel before a swipe is recognised; vertical travel first lets the page scroll instead. */
const ACTIVE_X = 20;
const FAIL_Y = 12;
/** A swipe commits past this share of the width, or with a quick flick. */
const COMMIT_SHARE = 1 / 3;
const FLICK_VELOCITY = 800;
/** How far a page slides as it leaves or arrives, as a share of the width. */
const SLIDE_SHARE = 0.3;
/** Drag resistance when there is nothing further that way. */
const EDGE_RESISTANCE = 0.25;

/**
 * Swipe sideways to move between pages: right-to-left for the next page,
 * left-to-right for the previous one, with the page following the finger.
 * Vertical scrolling and taps inside are unaffected.
 */
export function SwipePager({
  pageKey,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  children,
}: {
  /** Changes whenever the page shown changes, however it was changed. */
  pageKey: string;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  children: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const x = useSharedValue(0);
  const opacity = useSharedValue(1);
  /** +1 after moving to the next page, -1 to the previous, 0 otherwise. */
  const arriving = useRef(0);

  const go = (dir: number) => {
    arriving.current = dir;
    if (dir > 0) onNext();
    else onPrev();
  };

  // Slide the new page in from the side it came from.
  useEffect(() => {
    const dir = arriving.current;
    arriving.current = 0;
    const timing = { duration: motion.pageSlideMs };
    x.set(dir * width * SLIDE_SHARE);
    x.set(withTiming(0, timing));
    opacity.set(dir ? 0 : 1);
    opacity.set(withTiming(1, timing));
  }, [pageKey, width, x, opacity]);

  const pan = usePanGesture({
    activeOffsetX: [-ACTIVE_X, ACTIVE_X],
    failOffsetY: [-FAIL_Y, FAIL_Y],
    onUpdate: (e) => {
      'worklet';
      const allowed = e.translationX < 0 ? hasNext : hasPrev;
      x.set(allowed ? e.translationX : e.translationX * EDGE_RESISTANCE);
    },
    onDeactivate: (e) => {
      'worklet';
      // Dragging content to the left reveals the next page.
      const dir = e.translationX < 0 ? 1 : -1;
      const allowed = dir > 0 ? hasNext : hasPrev;
      const far = Math.abs(e.translationX) > width * COMMIT_SHARE;
      const flick = Math.abs(e.velocityX) > FLICK_VELOCITY && Math.sign(e.velocityX) === -dir;
      if (allowed && (far || flick)) {
        const timing = { duration: motion.pageSlideMs };
        opacity.set(withTiming(0, timing));
        x.set(
          withTiming(-dir * width * SLIDE_SHARE, timing, (finished) => {
            if (finished) scheduleOnRN(go, dir);
          }),
        );
      } else {
        x.set(withTiming(0, { duration: motion.pageSlideMs }));
      }
    },
  });

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }], opacity: opacity.get() }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.fill, style]}>{children}</Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
