import { describe, expect, it } from 'vitest'

import { isBlank, isMostlyEmpty } from './blankImage.js'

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

describe('isMostlyEmpty', () => {
  const ROW_WIDTH = 205
  const ROWS = 100

  /** Gray pixels of a white page with lines of text in the given rows */
  const pageWithRows = (hasText: (row: number) => boolean) =>
    Uint8Array.from({ length: ROW_WIDTH * ROWS }, (_, i) =>
      hasText(Math.floor(i / ROW_WIDTH)) && i % 4 === 0 ? 40 : WHITE,
    )

  it('finds a page that is empty below its first section', () => {
    expect(isMostlyEmpty(pageWithRows(row => row < 35))).toBe(true)
  })

  it('finds a page with a large area of one color', () => {
    const page = pageWithRows(row => row < 35)
    page.fill(0, ROW_WIDTH * 35)
    expect(isMostlyEmpty(page)).toBe(true)
  })

  it('accepts a short article', () => {
    expect(isMostlyEmpty(pageWithRows(row => row < 45))).toBe(false)
  })

  it('accepts empty space that is split by content', () => {
    expect(isMostlyEmpty(pageWithRows(row => row === 50))).toBe(false)
  })

  it('ignores a line at the side that runs along the whole page', () => {
    const page = pageWithRows(row => row < 35).map((pixel, i) => (i % ROW_WIDTH === 0 ? 0 : pixel))
    expect(isMostlyEmpty(page)).toBe(true)
  })
})
