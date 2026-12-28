/** Time to reach full scroll speed, and to stop again */
const RAMP_SECONDS = 1

/**
 * Scroll distance after `time` seconds: a constant speed with a soft start, and a soft stop
 * when it reaches `maxDistance`.
 */
export function scrollDistance(params: {
  maxDistance: number
  speed: number
  time: number
}): number {
  const { maxDistance, speed, time } = params
  if (time <= 0 || maxDistance <= 0) {
    return 0
  }
  const topSpeed = Math.min(speed, maxDistance / RAMP_SECONDS)
  const total = maxDistance / topSpeed + RAMP_SECONDS
  if (time >= total) {
    return maxDistance
  }
  if (time < RAMP_SECONDS) {
    return (topSpeed * time ** 2) / (2 * RAMP_SECONDS)
  }
  const remaining = total - time
  if (remaining < RAMP_SECONDS) {
    return maxDistance - (topSpeed * remaining ** 2) / (2 * RAMP_SECONDS)
  }
  return topSpeed * (time - RAMP_SECONDS / 2)
}

/** A clock that runs normally until `at`, then slows down and stops within `duration` seconds. */
export function slowToStop(params: { at: number; duration: number; time: number }): number {
  const { at, duration, time } = params
  if (time <= at) {
    return time
  }
  const slowed = Math.min((time - at) / duration, 1)
  return at + duration * (slowed - slowed ** 2 / 2)
}
