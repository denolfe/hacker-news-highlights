import { describe, expect, it } from 'vitest'

import { findSentenceStarts, parsePauses } from './speechTiming.js'

const sentence = (length: number) => 'x'.repeat(length)

describe('parsePauses', () => {
  it('reads pauses from ffmpeg output', () => {
    const output = `[silencedetect @ 0x1] silence_start: 2.2
[silencedetect @ 0x1] silence_end: 3.1 | silence_duration: 0.9
[silencedetect @ 0x1] silence_end: 12.25 | silence_duration: 0.34`

    expect(parsePauses(output)).toEqual([
      { end: 3.1, length: 0.9 },
      { end: 12.25, length: 0.34 },
    ])
  })
})

describe('findSentenceStarts', () => {
  it('prefers a long pause to a nearer short one', () => {
    const starts = findSentenceStarts({
      duration: 30,
      pauses: [
        { end: 10.2, length: 0.3 },
        { end: 11.2, length: 0.9 },
        { end: 20.5, length: 0.8 },
      ],
      sentences: [sentence(100), sentence(100), sentence(100)],
    })

    expect(starts).toEqual([0, 11.2, 20.5])
  })

  it('ignores the pause at the end of the audio', () => {
    const starts = findSentenceStarts({
      duration: 20,
      pauses: [
        { end: 10, length: 0.4 },
        { end: 19.9, length: 1 },
      ],
      sentences: [sentence(100), sentence(100)],
    })

    expect(starts).toEqual([0, 10])
  })

  it('estimates from character counts when there are too few pauses', () => {
    const starts = findSentenceStarts({
      duration: 40,
      pauses: [{ end: 9, length: 0.5 }],
      sentences: [sentence(100), sentence(100), sentence(200)],
    })

    expect(starts).toEqual([0, 10, 20])
  })

  it('returns only the start for a single sentence', () => {
    expect(findSentenceStarts({ duration: 5, pauses: [], sentences: [sentence(10)] })).toEqual([0])
  })
})
