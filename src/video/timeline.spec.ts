import { describe, expect, it } from 'vitest'

import { buildTimeline } from './timeline.js'

const segments = [
  { storyId: 'intro', title: 'Intro', duration: 10 },
  { storyId: '1', title: 'Story', duration: 60 },
  { storyId: 'outro', title: 'Outro', duration: 4 },
]

describe('buildTimeline', () => {
  it('covers the silence between segments, so the end equals the audio length', () => {
    const timeline = buildTimeline({ segments, silenceDuration: 1 })

    expect(timeline.map(({ start, speechEnd, end }) => [start, speechEnd, end])).toEqual([
      [0, 10, 11],
      [11, 71, 72],
      [72, 76, 76],
    ])
  })

  it('has no silence after a single segment', () => {
    expect(buildTimeline({ segments: segments.slice(0, 1), silenceDuration: 1 })[0].end).toBe(10)
  })
})
