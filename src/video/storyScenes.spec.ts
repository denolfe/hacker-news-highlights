import { describe, expect, it } from 'vitest'

import { planStoryScenes } from './storyScenes.js'

const quote = (author: string) => ({ author, text: `${author} said so.` })

const params = {
  hasImage: true,
  narration: { sentences: [], bodyIndex: 2, commentIndexes: [4, 5, 6] },
  quotes: [quote('ann'), quote('bob'), quote('cat')],
  sentenceStarts: [0, 2, 3, 15, 30, 40, 50, 60],
}

describe('planStoryScenes', () => {
  it('starts each scene at its narration sentence', () => {
    const { shrinkAt, commentsAt, quotes } = planStoryScenes(params)

    expect(shrinkAt).toBe(3)
    expect(commentsAt).toBe(30)
    expect(quotes.map(({ author, at }) => [author, at])).toEqual([
      ['ann', 30.6],
      ['bob', 40],
      ['cat', 50],
    ])
  })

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

    expect(scenes).toEqual({ shrinkAt: null, commentsAt: null, quotes: [] })
  })
})
