export interface LogicalRange {
  from: number;
  to: number;
}

export const DEFAULT_VISIBLE_BARS = 48;
export const DEFAULT_RIGHT_PAD = 4;

/**
 * Compute a visible logical range for a series with `barCount` bars (0-based).
 * Places the latest bar near the right edge with modest future padding.
 */
export function computeResetLogicalRange(
  barCount: number,
  visibleBars: number = DEFAULT_VISIBLE_BARS,
  rightPad: number = DEFAULT_RIGHT_PAD,
): LogicalRange | null {
  if (barCount <= 0) {
    return null;
  }
  const windowBars = Math.min(Math.max(visibleBars, 1), barCount);
  return {
    from: barCount - windowBars,
    to: barCount - 1 + rightPad,
  };
}

/**
 * Follow the latest bar only when it would leave the current window.
 * Preserves zoom width when the user has scrolled historically.
 */
export function computeFollowLogicalRange(
  barCount: number,
  current: LogicalRange | null,
  rightPad: number = DEFAULT_RIGHT_PAD,
): LogicalRange | null {
  if (barCount <= 0) {
    return null;
  }
  const latest = barCount - 1;
  if (!current) {
    return computeResetLogicalRange(barCount);
  }
  const width = Math.max(current.to - current.from, 8);
  if (current.to >= latest + 1) {
    return current;
  }
  return {
    from: latest + rightPad - width,
    to: latest + rightPad,
  };
}
