export const MOTION_PACE = 0.45
export const MOTION_SWING = 0.4
export const LEG_SWING = 0.6

type MotionClock = { pausedAt: number | null; pausedDuration: number }
const motionClocks = new Map<string, MotionClock>()

function getMotionClock(id: string) {
  let clock = motionClocks.get(id)
  if (!clock) {
    clock = { pausedAt: null, pausedDuration: 0 }
    motionClocks.set(id, clock)
  }
  return clock
}

export function setMotionPaused(id: string, paused: boolean) {
  const clock = getMotionClock(id)
  if (paused) {
    if (clock.pausedAt === null) clock.pausedAt = performance.now()
    return
  }
  if (clock.pausedAt !== null) {
    clock.pausedDuration += performance.now() - clock.pausedAt
    clock.pausedAt = null
  }
}

export function motionTime(id: string, timestamp = performance.now()) {
  const clock = getMotionClock(id)
  const currentPause = clock.pausedAt === null ? 0 : timestamp - clock.pausedAt
  return (timestamp - clock.pausedDuration - currentPause) / 1000
}
