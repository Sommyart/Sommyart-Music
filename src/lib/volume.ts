/** Highest volume on the slider: 4 means 400%, four times the phone's own maximum. */
export const MAX_BOOST = 4;

/**
 * The slider's first half is the normal volume (0 to 100%), so everyday volume keeps its fine control.
 * The second half is the boost (100% to MAX_BOOST). Position is 0 to 1, level is 0 to MAX_BOOST.
 */
export function positionToLevel(pos: number): number {
  const p = Math.min(1, Math.max(0, pos));
  return p <= 0.5 ? p * 2 : 1 + (p - 0.5) * 2 * (MAX_BOOST - 1);
}

export function levelToPosition(level: number): number {
  const l = Math.min(MAX_BOOST, Math.max(0, level));
  return l <= 1 ? l / 2 : 0.5 + (l - 1) / (2 * (MAX_BOOST - 1));
}
