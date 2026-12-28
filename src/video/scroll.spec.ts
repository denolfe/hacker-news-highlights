import { describe, expect, it } from 'vitest'

import { scrollDistance, slowToStop } from './scroll.js'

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

describe('slowToStop', () => {
  const at = (time: number) => slowToStop({ at: 5, duration: 1, time })

  it('runs normally until it slows down', () => {
    expect(at(-2)).toBe(-2)
    expect(at(5)).toBe(5)
  })

  it('slows down without a jump and then stands still', () => {
    expect(at(5.01)).toBeCloseTo(5.01, 3)
    expect(at(5.5)).toBeCloseTo(5.375)
    expect(at(6)).toBe(5.5)
    expect(at(60)).toBe(5.5)
  })
})
