import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  scrollTo,
  useAnimatedRef,
  useAnimatedStyle,
  useFrameCallback,
  useScrollOffset,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { dropTarget, slotOffset, stack, type Layout } from '@/components/reorder-math';
import { motion } from '@/theme/tokens';

/** How long a row must be held before it lifts. */
export const HOLD_MS = 400;
/** Dragging within this distance of the list's top or bottom edge scrolls it. */
const EDGE = 72;
/** Fastest auto-scroll, in points per frame, at the very edge. */
const MAX_SPEED = 14;
/** A lifted row grows this much. */
const LIFT_SCALE = 1.02;
const TIMING = { duration: motion.reorderMs };

/** Drag state shared by the list and its rows, read on the UI thread. */
type Drag = {
  /** Index of the lifted row, or -1. */
  active: SharedValue<number>;
  /** Where the lifted row would land if dropped now. */
  target: SharedValue<number>;
  /** The finger's travel since the row lifted. */
  travel: SharedValue<number>;
  /** Scroll offset when the row lifted; auto-scrolling carries the row along. */
  scrollStart: SharedValue<number>;
  scroll: SharedValue<number>;
  layouts: SharedValue<Layout[]>;
  /** 1 while a released row glides into its slot. */
  dropping: SharedValue<number>;
  /** The released row's offset as it glides. */
  settle: SharedValue<number>;
  /** 1 once a move is committed: rows take their new places without sliding. */
  instant: SharedValue<number>;
};

/** How far the lifted row has moved down the content, finger and scrolling together. */
function offset(d: Drag): number {
  'worklet';
  return d.travel.get() + d.scroll.get() - d.scrollStart.get();
}

/** Where the lifted row would land if dropped now. */
function dropIndex(d: Drag): number {
  'worklet';
  return dropTarget(d.layouts.get(), d.active.get(), offset(d));
}

/**
 * A short vertical list whose rows can be rearranged: hold a row to lift it,
 * drag it to its new place and let go. The other rows step aside to show
 * where it will land, and the list scrolls when the row nears an edge. On
 * release the row glides into its slot, then `onMove` commits the move and
 * the list re-renders in the new order.
 */
export function ReorderableList<T>({
  data,
  keyExtractor,
  renderItem,
  onMove,
  gap = 0,
  rowStyle,
  liftStyle,
  footer,
  contentContainerStyle,
}: {
  data: T[];
  keyExtractor: (item: T) => string;
  renderItem: (item: T, index: number) => ReactNode;
  onMove: (from: number, to: number) => void;
  /** Space below each row. */
  gap?: number;
  /** Layout of each row, around the lifted part. */
  rowStyle?: StyleProp<ViewStyle>;
  /** Background and corners of a row, so a lifted row casts its shadow. */
  liftStyle?: StyleProp<ViewStyle>;
  footer?: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
}) {
  const ref = useAnimatedRef<Animated.ScrollView>();
  const scroll = useScrollOffset(ref);
  const viewport = useSharedValue(0);
  const content = useSharedValue(0);
  const drag: Drag = {
    active: useSharedValue(-1),
    target: useSharedValue(-1),
    travel: useSharedValue(0),
    scrollStart: useSharedValue(0),
    scroll,
    layouts: useSharedValue<Layout[]>([]),
    dropping: useSharedValue(0),
    settle: useSharedValue(0),
    instant: useSharedValue(0),
  };
  /** Each row's measured height; positions are stacked from these. */
  const heights = useRef<number[]>([]);

  // A committed move re-renders the rows in their new order; only then do
  // they drop their offsets, at once, so nothing slides back.
  useLayoutEffect(() => {
    drag.instant.set(1);
    drag.active.set(-1);
    drag.dropping.set(0);
    drag.travel.set(0);
    heights.current.length = data.length;
    drag.layouts.set(stack(heights.current));
  }, [data, drag.instant, drag.active, drag.dropping, drag.travel, drag.layouts]);

  const autoScroll = useFrameCallback(() => {
    const a = drag.active.get();
    const lifted = drag.layouts.get()[a];
    if (!lifted || drag.dropping.get()) return;
    const top = lifted.y + offset(drag) - scroll.get();
    const bottom = top + lifted.h;
    const max = Math.max(0, content.get() - viewport.get());
    let next = scroll.get();
    if (top < EDGE) next -= MAX_SPEED * Math.min(1, (EDGE - top) / EDGE);
    else if (bottom > viewport.get() - EDGE) next += MAX_SPEED * Math.min(1, (bottom - viewport.get() + EDGE) / EDGE);
    next = Math.min(max, Math.max(0, next));
    if (next !== scroll.get()) {
      scrollTo(ref, 0, next, false);
      drag.target.set(dropIndex(drag));
    }
  }, false);

  return (
    <Animated.ScrollView
      ref={ref}
      keyboardShouldPersistTaps="handled"
      onLayout={(e) => viewport.set(e.nativeEvent.layout.height)}
      onContentSizeChange={(_, h) => content.set(h)}
      contentContainerStyle={contentContainerStyle}>
      {data.map((item, index) => (
        <Row
          key={keyExtractor(item)}
          index={index}
          drag={drag}
          gap={gap}
          rowStyle={rowStyle}
          liftStyle={liftStyle}
          onHeight={(h) => {
            heights.current[index] = h;
            drag.layouts.set(stack(heights.current));
          }}
          onLift={() => autoScroll.setActive(true)}
          onRelease={() => autoScroll.setActive(false)}
          onDrop={onMove}>
          {renderItem(item, index)}
        </Row>
      ))}
      {footer}
    </Animated.ScrollView>
  );
}

function Row({
  index,
  drag,
  gap,
  rowStyle,
  liftStyle,
  onHeight,
  onLift,
  onRelease,
  onDrop,
  children,
}: {
  index: number;
  drag: Drag;
  gap: number;
  rowStyle?: StyleProp<ViewStyle>;
  liftStyle?: StyleProp<ViewStyle>;
  onHeight: (h: number) => void;
  onLift: () => void;
  onRelease: () => void;
  onDrop: (from: number, to: number) => void;
  children: ReactNode;
}) {
  const pan = usePanGesture({
    activateAfterLongPress: HOLD_MS,
    onActivate: () => {
      'worklet';
      // One row at a time: ignore a hold while another is still settling.
      if (drag.dropping.get()) return;
      drag.instant.set(0);
      drag.scrollStart.set(drag.scroll.get());
      drag.travel.set(0);
      drag.target.set(index);
      drag.active.set(index);
      scheduleOnRN(onLift);
    },
    onUpdate: (e) => {
      'worklet';
      if (drag.active.get() !== index) return;
      drag.travel.set(e.translationY);
      drag.target.set(dropIndex(drag));
    },
    onDeactivate: () => {
      'worklet';
      if (drag.active.get() !== index || drag.dropping.get()) return;
      const to = drag.target.get();
      scheduleOnRN(onRelease);
      // Glide into the slot, then commit; the new order renders in place.
      drag.settle.set(offset(drag));
      drag.dropping.set(1);
      drag.settle.set(
        withTiming(slotOffset(drag.layouts.get(), index, to), TIMING, () => {
          if (to === index) {
            drag.active.set(-1);
            drag.dropping.set(0);
            drag.travel.set(0);
          } else {
            scheduleOnRN(onDrop, index, to);
          }
        }),
      );
    },
  });

  const moveStyle = useAnimatedStyle(() => {
    const a = drag.active.get();
    if (a === index) {
      const y = drag.dropping.get() ? drag.settle.get() : offset(drag);
      return { transform: [{ translateY: y }], zIndex: 1 };
    }
    let shift = 0;
    if (a >= 0) {
      const t = drag.target.get();
      const h = drag.layouts.get()[a]?.h ?? 0;
      if (a < index && index <= t) shift = -h;
      else if (t <= index && index < a) shift = h;
    }
    return { transform: [{ translateY: drag.instant.get() ? shift : withTiming(shift, TIMING) }], zIndex: 0 };
  });

  // Rises when lifted; sets down as it settles.
  const liftedStyle = useAnimatedStyle(() => {
    const lifted = drag.active.get() === index && !drag.dropping.get();
    return {
      elevation: withTiming(lifted ? 8 : 0, TIMING),
      shadowOpacity: withTiming(lifted ? 0.22 : 0, TIMING),
      transform: [{ scale: withTiming(lifted ? LIFT_SCALE : 1, TIMING) }],
    };
  });

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[rowStyle, moveStyle]} onLayout={(e) => onHeight(e.nativeEvent.layout.height)}>
        <Animated.View
          style={[
            { shadowColor: '#000', shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
            liftStyle,
            liftedStyle,
          ]}>
          {children}
        </Animated.View>
        <View style={{ height: gap }} />
      </Animated.View>
    </GestureDetector>
  );
}
