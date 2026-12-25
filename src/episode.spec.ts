import type { StoryDataAggregate } from '@/types.js'

import { AUDIO_ASSETS_DIR, OUTRO_ID } from '@/audio/index.js'
import { describe, expect, it } from 'vitest'

import { buildEpisodeData, resolveSegmentAudio } from './episode.js'
import { buildChapters } from './video/episodeVideo.js'
import { buildTimeline } from './video/timeline.js'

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
    const { stories } = buildEpisodeData({ chapters: [], stories: [story(1, 'One')] })

    expect(stories[0].commentCount).toBe(3)
    expect(stories[0].topLevelComments.map(c => c.author)).toEqual(['ann', 'cat'])
  })

  it('stores a text post without a URL', () => {
    const { stories } = buildEpisodeData({
      chapters: [],
      stories: [{ ...story(1, 'Ask HN'), url: undefined }],
    })

    expect(stories[0].url).toBeNull()
  })
})

describe('resolveSegmentAudio', () => {
  it('finds segments in the given cache and the outro in the repo', () => {
    const { segments } = buildEpisodeData({
      chapters: [
        chapter('1', 'One'),
        { ...chapter(OUTRO_ID, 'Outro'), audioFilename: '/x/outro.mp3' },
      ],
      stories: [],
    })

    expect(
      segments.map(segment => resolveSegmentAudio({ cacheDir: '/artifact', segment })),
    ).toEqual(['/artifact/segment-1.mp3', `${AUDIO_ASSETS_DIR}/outro.mp3`])
  })
})

describe('buildChapters', () => {
  it('keeps titles on the right story when one story has no speech', () => {
    const episode = buildEpisodeData({
      chapters: [
        chapter('intro-abc', 'Intro'),
        chapter('1', 'One'),
        chapter('3', 'Three'),
        chapter(OUTRO_ID, 'Outro'),
      ],
      stories: [story(1, 'One'), story(2, 'Two'), story(3, 'Three')],
    })
    const timeline = buildTimeline({
      segments: episode.segments.map(s => ({ ...s, duration: 10 })),
      silenceDuration: 1,
    })

    expect(
      buildChapters({ episode, timeline }).map(({ type, title, url }) => [type, title, url]),
    ).toEqual([
      ['intro', 'Intro', null],
      ['story', 'One', 'https://example.com/1'],
      ['story', 'Three', 'https://example.com/3'],
      ['outro', 'Outro', null],
    ])
  })
})
