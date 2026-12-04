export const MOTION_PACE = 0.45
export const MOTION_SWING = 0.4
export const LEG_SWING = 0.6
export const GROUND_LIMIT = 5
export const SKY_LIMIT = 3

let pausedAt: number | null = null
let pausedDuration = 0

export function setMotionPaused(paused: boolean) {
  if (paused) {
    if (pausedAt === null) pausedAt = performance.now()
    return
  }
  if (pausedAt !== null) {
    pausedDuration += performance.now() - pausedAt
    pausedAt = null
  }
}

export function motionTime(timestamp = performance.now()) {
  const currentPause = pausedAt === null ? 0 : timestamp - pausedAt
  return (timestamp - pausedDuration - currentPause) / 1000
}
