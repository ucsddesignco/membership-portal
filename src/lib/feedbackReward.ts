export const FEEDBACK_POINTS = 20

// Points the Dashboard still has to count up. Held in memory, so a refresh doesn't replay it.
let pending = 0

export function setPendingReward(points: number) {
  pending = points
}

export function pendingReward() {
  return pending
}
