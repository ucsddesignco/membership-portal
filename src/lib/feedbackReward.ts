export const FEEDBACK_POINTS = 20

// Where the Dashboard's reward tag starts, in px right of centre: just past the number,
// but not so far that a narrow screen cuts it off
export function rewardStartX(numberWidth: number, viewportWidth: number) {
  return Math.min(numberWidth / 2 + 48, viewportWidth / 2 - 56)
}

// Points the Dashboard still has to count up. Held in memory, so a refresh doesn't replay it.
let pending = 0

export function setPendingReward(points: number) {
  pending = points
}

export function pendingReward() {
  return pending
}
