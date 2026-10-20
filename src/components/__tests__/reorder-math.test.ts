import { describe, expect, it } from '@jest/globals';

import { dropTarget, slotOffset, stack } from '@/components/reorder-math';

// Five cards: a two-line title in the middle makes row 2 taller.
const rows = stack([80, 80, 110, 80, 80]); // tops 0, 80, 160, 270, 350

describe('reorder maths', () => {
  it('stacks rows from their heights', () => {
    expect(rows.map((r) => r.y)).toEqual([0, 80, 160, 270, 350]);
  });

  it('moves one neighbour at a time as the lifted row passes each middle', () => {
    // Row 1 (80 tall, bottom at 160) dragged down: row 2's middle is at 215.
    expect(dropTarget(rows, 1, 1)).toBe(1);
    expect(dropTarget(rows, 1, 54)).toBe(1);
    expect(dropTarget(rows, 1, 56)).toBe(2);
    // Row 3's middle is at 310: the next one only after a further 95.
    expect(dropTarget(rows, 1, 149)).toBe(2);
    expect(dropTarget(rows, 1, 151)).toBe(3);
    expect(dropTarget(rows, 1, 1000)).toBe(4);
  });

  it('moves up the same way, by the lifted row’s top edge', () => {
    // Row 3 (top at 270) dragged up: row 2's middle is at 215, row 1's at 120.
    expect(dropTarget(rows, 3, -54)).toBe(3);
    expect(dropTarget(rows, 3, -56)).toBe(2);
    expect(dropTarget(rows, 3, -149)).toBe(2);
    expect(dropTarget(rows, 3, -151)).toBe(1);
    expect(dropTarget(rows, 3, -1000)).toBe(0);
  });

  it('glides the dropped row exactly into its slot', () => {
    // Row 1 dropped at 3 passes rows 2 and 3 (110 + 80).
    expect(slotOffset(rows, 1, 3)).toBe(190);
    // Row 3 dropped at 0 passes rows 0, 1 and 2 (80 + 80 + 110).
    expect(slotOffset(rows, 3, 0)).toBe(-270);
    expect(slotOffset(rows, 2, 2)).toBe(0);
  });
});
