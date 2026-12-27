import type { StoryDataAggregate } from '@/types.js'

import { AUDIO_ASSETS_DIR, OUTRO_ID } from '@/audio/index.js'
import { describe, expect, it } from 'vitest'

import { buildEpisodeData, resolveSegmentAudio } from './episode.js'

const comment = (author: string, children: StoryDataAggregate['comments'] = []) => ({
  id: 1,
  author,
  text: `<p>${author}`,
  created_at: '2026-12-24T00:00:00Z',
  children: children.map(child => ({ ...child, points: 0, parent_id: null, children: [] })),
})

const story = (id: number, title: string): StoryDataAggregate => ({
  storyId: id,
  title,
  source: 'example.com',
  url: `https://example.com/${id}`,
  hnUrl: `https://news.ycombinator.com/item?id=${id}`,
  points: 100,
  content: '',
  comments: [comment('ann', [comment('bob')]), comment('cat')],
  summary: `Title: ${title}.`,
})

const chapter = (storyId: string, title: string) => ({
  audioFilename: `/run/cache/segment-${storyId}.mp3`,
  storyId,
  title,
  start: 0,
  end: 1,
})

describe('buildEpisodeData', () => {
  it('counts replies and keeps only top-level comments', () => {
    const { stories } = buildEpisodeData({
      chapters: [],
      introText: '',
      stories: [story(1, 'One')],
    })

    expect(stories[0].commentCount).toBe(3)
    expect(stories[0].topLevelComments.map(c => c.author)).toEqual(['ann', 'cat'])
  })

  it('stores a text post without a URL', () => {
    const { stories } = buildEpisodeData({
      chapters: [],
      introText: '',
      stories: [{ ...story(1, 'Ask HN'), url: undefined }],
    })

    expect(stories[0].url).toBeNull()
  })

  it('stores the summary as written next to the spoken text', () => {
    const { stories } = buildEpisodeData({
      chapters: [],
      introText: '',
      stories: [{ ...story(1, 'One'), originalSummary: 'On macOS.', summary: 'On mack-OS.' }],
    })

    expect(stories[0]).toMatchObject({ summary: 'On macOS.', spokenText: 'On mack-OS.' })
  })

  it('stores the text of a text post, but not of a linked page', () => {
    const { stories } = buildEpisodeData({
      chapters: [],
      introText: '',
      stories: [
        { ...story(1, 'Ask HN'), content: 'Why?', url: undefined },
        { ...story(2, 'Link'), content: 'Article text' },
      ],
    })

    expect(stories.map(({ postHtml }) => postHtml)).toEqual(['Why?', null])
  })
})

describe('resolveSegmentAudio', () => {
  it('finds segments in the given cache and the outro in the repo', () => {
    const { segments } = buildEpisodeData({
      chapters: [
        chapter('1', 'One'),
        { ...chapter(OUTRO_ID, 'Outro'), audioFilename: '/x/outro.mp3' },
      ],
      introText: '',
      stories: [],
    })

    expect(
      segments.map(segment => resolveSegmentAudio({ cacheDir: '/artifact', segment })),
    ).toEqual(['/artifact/segment-1.mp3', `${AUDIO_ASSETS_DIR}/outro.mp3`])
  })
})
