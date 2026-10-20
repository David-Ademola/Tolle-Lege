/** A row's top within the list and its height (gap below included). */
export type Layout = { y: number; h: number };

/**
 * Row positions from their heights, rows stacked from 0. Heights alone are
 * measured, because each row sits inside a gesture detector that takes no
 * part in layout, so a row's own reported y is not its place in the list.
 */
export function stack(heights: number[]): Layout[] {
  'worklet';
  const layouts: Layout[] = [];
  let y = 0;
  for (const h of heights) {
    layouts.push({ y, h: h ?? 0 });
    y += h ?? 0;
  }
  return layouts;
}

/**
 * Where the row lifted from index `a` lands after moving `offset` down
 * (negative: up). A neighbour steps aside once the lifted row's leading edge
 * passes that neighbour's middle, one row at a time.
 */
export function dropTarget(layouts: Layout[], a: number, offset: number): number {
  'worklet';
  const lifted = layouts[a];
  if (!lifted) return a;
  const top = lifted.y + offset;
  const bottom = top + lifted.h;
  let to = a;
  if (offset > 0) {
    for (let i = a + 1; i < layouts.length && layouts[i].y + layouts[i].h / 2 < bottom; i++) to = i;
  } else {
    for (let i = a - 1; i >= 0 && layouts[i].y + layouts[i].h / 2 > top; i--) to = i;
  }
  return to;
}

/** How far the row lifted from `a` moves to sit in slot `to`. */
export function slotOffset(layouts: Layout[], a: number, to: number): number {
  'worklet';
  const from = layouts[a];
  const at = layouts[to];
  if (!from || !at || to === a) return 0;
  return to > a ? at.y + at.h - (from.y + from.h) : at.y - from.y;
}
