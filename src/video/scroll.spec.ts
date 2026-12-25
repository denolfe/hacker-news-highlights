import { describe, expect, it } from 'vitest'

import { scrollDistance } from './scroll.js'

const at = (time: number, maxDistance = 1000) => scrollDistance({ maxDistance, speed: 50, time })

describe('scrollDistance', () => {
  it('does not move before the start or on a page that fits', () => {
    expect(at(-1)).toBe(0)
    expect(at(10, 0)).toBe(0)
  })

  it('stops at the end of the page', () => {
    expect(at(100)).toBe(1000)
  })

  it.each([1000, 30])('never jumps or exceeds the speed for %s px', maxDistance => {
    const step = 1 / 30
    const positions = Array.from({ length: 900 }, (_, i) => at(i * step, maxDistance))

    positions.slice(1).forEach((position, i) => {
      const moved = position - positions[i]
      expect(moved).toBeGreaterThanOrEqual(0)
      expect(moved).toBeLessThanOrEqual(50 * step + 1e-9)
    })
  })
})
