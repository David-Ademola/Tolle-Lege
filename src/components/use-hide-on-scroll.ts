import { useMemo, useRef } from 'react';
import { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { motion } from '@/theme/tokens';

/** Scroll movement (px per event) that counts as reading on, or looking back. */
const SCROLL_SLOP = 4;

/**
 * Chrome that gets out of the way while reading: it slides off the top as the
 * reader scrolls down through the text and returns on any scroll back up, or
 * near the top of the page. Feed it scroll offsets from `onScroll`.
 */
export function useHideOnScroll({ fade = false }: { fade?: boolean } = {}) {
  const hidden = useSharedValue(0);
  /** How far to slide to be fully off-screen. */
  const travel = useSharedValue(0);
  const prevY = useRef(0);
  const isHidden = useRef(false);
  const quietUntil = useRef(0);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -hidden.get() * travel.get() }],
    ...(fade && { opacity: 1 - hidden.get() }),
  }));

  // Stable across renders (refs and shared values only), so screens can call it from effects.
  return useMemo(() => {
    const setHidden = (hide: boolean) => {
      if (isHidden.current === hide) return;
      isHidden.current = hide;
      hidden.set(withTiming(hide ? 1 : 0, { duration: motion.chipSlideMs }));
    };
    return {
      style,
      setTravel: (px: number) => travel.set(px),
      show: () => setHidden(false),
      /** Ignore scrolling for a moment, e.g. while the page jumps to a saved place. */
      quiet: (ms: number) => {
        quietUntil.current = Date.now() + ms;
      },
      /** `nearTop`: offsets at or above this always show the chrome. `locked` keeps it shown. */
      onScroll: (y: number, nearTop: number, locked = false) => {
        const dy = y - prevY.current;
        prevY.current = y;
        if (locked) return setHidden(false);
        if (Date.now() < quietUntil.current) return;
        if (y <= nearTop) setHidden(false);
        else if (dy > SCROLL_SLOP) setHidden(true);
        else if (dy < -SCROLL_SLOP) setHidden(false);
      },
    };
  }, [hidden, travel, style]);
}
