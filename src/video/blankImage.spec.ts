import { describe, expect, it } from 'vitest'

import { isBlank } from './blankImage.js'

const WHITE = 255
const PIXELS = 10_000

/** Gray pixels of a white page where the given share is dark text */
const pageWithText = (share: number) =>
  Uint8Array.from({ length: PIXELS }, (_, i) => (i < PIXELS * share ? 40 : WHITE))

describe('isBlank', () => {
  it('finds a page of one color', () => {
    expect(isBlank(pageWithText(0))).toBe(true)
  })

  it('finds a page that shows only a small icon', () => {
    expect(isBlank(pageWithText(0.005))).toBe(true)
  })

  it('ignores differences that the eye cannot see', () => {
    expect(isBlank(Uint8Array.from({ length: PIXELS }, (_, i) => WHITE - (i % 4)))).toBe(true)
  })

  it('accepts a page with a few lines of text', () => {
    expect(isBlank(pageWithText(0.06))).toBe(false)
  })

  it('accepts a cover with only a title when the limit is lower', () => {
    expect(isBlank(pageWithText(0.013), 0.005)).toBe(false)
  })

  it('accepts a dark page with light text', () => {
    expect(isBlank(pageWithText(0.06).map(pixel => 255 - pixel))).toBe(false)
  })
})
