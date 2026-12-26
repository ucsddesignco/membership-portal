export const DOT_PX = 6
export const DOT_STEP_PX = 14 // dot plus the gap after it

// Where the highlight sits for a swipe position (0 = first page, 1 = second, fractions in between).
// It stretches like a worm: the front edge reaches the next dot first, then the back edge follows.
export function highlightBox(progress: number, count: number, reduceMotion = false) {
  // Overscroll can report positions past either end
  const clamped = Math.min(Math.max(progress, 0), count - 1)
  const position = reduceMotion ? Math.round(clamped) : clamped
  const index = Math.floor(position)
  const fraction = position - index
  const left = (index + Math.max(0, 2 * fraction - 1)) * DOT_STEP_PX
  const right = (index + Math.min(1, 2 * fraction)) * DOT_STEP_PX + DOT_PX
  return { left, width: right - left }
}
