import { Easing, interpolate } from 'remotion'

/** Accelerates and brakes, for large moves */
export const MOVE_EASING = Easing.bezier(0.65, 0, 0.2, 1)
/** Brakes only, for items that appear */
export const ENTER_EASING = Easing.out(value => Easing.cubic(value))

/** Progress from 0 to 1 of a move that starts at `at` and takes `duration` seconds. */
export function progress(params: {
  at: number
  duration: number
  easing?: (value: number) => number
  time: number
}): number {
  const { at, duration, easing = MOVE_EASING, time } = params
  return interpolate(time, [at, at + duration], [0, 1], {
    easing,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })
}

export function mix(from: number, to: number, amount: number): number {
  return from + (to - from) * amount
}
