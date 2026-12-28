import { describe, expect, it } from 'vitest'

import { planStoryScenes } from './storyScenes.js'

const quote = (author: string) => ({ author, text: `${author} said so.` })

const params = {
  displaySentences: [],
  hasImage: true,
  narration: { sentences: [], bodyIndex: 2, commentIndexes: [4, 5, 6] },
  quotes: [quote('ann'), quote('bob'), quote('cat')],
  sentenceStarts: [0, 2, 3, 15, 30, 40, 50, 60],
}

describe('planStoryScenes', () => {
  it('starts the comments and quotes at their narration sentences', () => {
    const { commentsAt, quotes } = planStoryScenes(params)

    expect(commentsAt).toBe(30)
    expect(quotes.map(({ author, at }) => [author, at])).toEqual([
      ['ann', 30.6],
      ['bob', 40],
      ['cat', 50],
    ])
  })

  it.each([
    { bodyStart: 3, scrollAt: 5 },
    { bodyStart: 10, scrollAt: 11 },
  ])(
    'shows the page early and scrolls it in the article part, which starts at $bodyStart',
    ({ bodyStart, scrollAt }) => {
      const scenes = planStoryScenes({
        ...params,
        sentenceStarts: [0, 2, bodyStart, 15, 30, 40, 50],
      })

      expect(scenes.shrinkAt).toBe(2)
      expect(scenes.scrollAt).toBe(scrollAt)
    },
  )

  it('delays the comments panel until the first sentence with a quote', () => {
    const { commentsAt, quotes } = planStoryScenes({
      ...params,
      quotes: [null, quote('bob'), null],
    })

    expect(commentsAt).toBe(40)
    expect(quotes.map(({ author, at }) => [author, at])).toEqual([['bob', 40.6]])
  })

  it('keeps the title card full screen until the comments when there is no image', () => {
    expect(planStoryScenes({ ...params, hasImage: false }).shrinkAt).toBe(30)
  })

  it('keeps the title card full screen for the whole story without an image and quotes', () => {
    const scenes = planStoryScenes({ ...params, hasImage: false, quotes: [null, null, null] })

    expect(scenes).toEqual({
      shrinkAt: null,
      scrollAt: null,
      keyPoints: [],
      commentsAt: null,
      quotes: [],
    })
  })

  describe('key points', () => {
    const displaySentences = ['Title.', 'Source.', 'One.', 'Two.', 'In the comments.', 'B.', 'C.']

    it('shows each body sentence as it is spoken when there is no image', () => {
      const scenes = planStoryScenes({ ...params, displaySentences, hasImage: false })

      expect(scenes.shrinkAt).toBe(3)
      expect(scenes.keyPoints).toEqual([
        { text: 'One.', at: 3.6 },
        { text: 'Two.', at: 15 },
      ])
      expect(scenes.commentsAt).toBe(30)
    })

    it('shows none next to an image', () => {
      expect(planStoryScenes({ ...params, displaySentences }).keyPoints).toEqual([])
    })

    it('shows the whole body when the narration has no comments section', () => {
      const { keyPoints } = planStoryScenes({
        ...params,
        displaySentences: displaySentences.slice(0, 4),
        hasImage: false,
        narration: { ...params.narration, commentIndexes: [] },
        quotes: [],
      })

      expect(keyPoints.map(({ text }) => text)).toEqual(['One.', 'Two.'])
    })
  })
})
