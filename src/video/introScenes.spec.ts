import { describe, expect, it } from 'vitest'

import { parseIntro, planIntroScenes } from './introScenes.js'

const GREETING =
  'Welcome to the Hacker News Highlights, where we explore the top 10 posts on Hacker News every day.'

const intro = (summary: string) => `
${GREETING}

${summary}

<break time="0.5s" />

Let's get into it.
`

describe('parseIntro', () => {
  it('finds one phrase per story', () => {
    const spokenText = intro(
      'Today, we dive into fonts... entering a new age... and launching 3.2.',
    )

    expect(parseIntro({ spokenText, storyCount: 3 })).toEqual([
      GREETING,
      'Today, we dive into fonts',
      'entering a new age',
      'and launching 3.2.',
      "Let's get into it.",
    ])
  })

  it('keeps the stories together when they are not separated as expected', () => {
    const spokenText = intro('Today, we dive into fonts, a new age, and a launch. It is a big day.')

    expect(parseIntro({ spokenText, storyCount: 3 })).toEqual([
      GREETING,
      'Today, we dive into fonts, a new age, and a launch. It is a big day.',
      "Let's get into it.",
    ])
  })
})

describe('planIntroScenes', () => {
  it('highlights each story when it is spoken', () => {
    const phraseStarts = [0, 6, 9.4, 12.4, 16.3]

    expect(planIntroScenes({ duration: 18.4, phraseStarts, rows: [0, 1, 2] })).toEqual({
      listAt: 2.7,
      leaveAt: 16.1,
      highlights: [
        { row: 0, at: 6 },
        { row: 1, at: 9.4 },
        { row: 2, at: 12.4 },
      ],
    })
  })

  it('skips a spoken story that is not in the episode', () => {
    const { highlights } = planIntroScenes({
      duration: 18.4,
      phraseStarts: [0, 6, 9.4, 12.4, 16.3],
      rows: [0, -1, 1],
    })

    expect(highlights).toEqual([
      { row: 0, at: 6 },
      { row: 1, at: 12.4 },
    ])
  })

  it('spaces the stories evenly when their phrases are unknown', () => {
    const { highlights } = planIntroScenes({
      duration: 18,
      phraseStarts: [0, 6, 15],
      rows: [0, 1, 2],
    })

    expect(highlights.map(({ at }) => at)).toEqual([6, 9, 12])
  })

  it('leaves time to move to the first story', () => {
    const { leaveAt } = planIntroScenes({ duration: 17, phraseStarts: [0, 6, 16], rows: [0] })

    expect(leaveAt).toBeCloseTo(14.9)
  })
})
