import type { EpisodeStory } from '@/episode.js'

import { OUTRO_ID } from '@/audio/index.js'
import { describe, expect, it } from 'vitest'

import type { StoryImage } from './types.js'

import { buildChapters } from './episodeVideo.js'
import { buildTimeline } from './timeline.js'

const story = (storyId: string): EpisodeStory => ({
  storyId,
  title: `Story ${storyId}`,
  source: 'example.com',
  url: `https://example.com/${storyId}`,
  points: 100,
  commentCount: 20,
  topLevelComments: [],
  spokenText: '',
})

const image: StoryImage = { file: 'a.png', backdropFile: 'b.png', kind: 'page', panelHeight: 2000 }

/** Story 2 has no speech, so it has no segment */
const chapters = buildChapters({
  episode: { segments: [], stories: [story('1'), story('2'), story('3')] },
  images: new Map([['3', image]]),
  speech: new Map([
    [
      '3',
      {
        narration: { sentences: [], bodyIndex: 1, commentIndexes: [2] },
        quotes: [{ author: 'ann', text: 'No shit.' }],
        sentenceStarts: [0, 4, 8],
      },
    ],
  ]),
  timeline: buildTimeline({
    segments: ['intro-abc', '1', '3', OUTRO_ID].map(storyId => ({
      storyId,
      title: storyId,
      duration: 10,
    })),
    silenceDuration: 1,
  }),
})

describe('buildChapters', () => {
  it('keeps titles on the right story when one story has no speech', () => {
    expect(
      chapters.map(chapter =>
        chapter.type === 'story'
          ? [chapter.start, chapter.card.title, chapter.card.position, chapter.card.storyCount]
          : [chapter.start, chapter.type],
      ),
    ).toEqual([
      [0, 'intro'],
      [11, 'Story 1', 1, 2],
      [22, 'Story 3', 2, 2],
      [33, 'outro'],
    ])
  })

  it('previews only stories that play', () => {
    const [intro] = chapters

    expect(intro.type === 'intro' && intro.storyPreviews.map(p => p.title)).toEqual([
      'Story 1',
      'Story 3',
    ])
  })

  it('closes each story on the background of the next one', () => {
    expect(
      chapters.flatMap(chapter => (chapter.type === 'story' ? [chapter.nextBackdropFile] : [])),
    ).toEqual(['b.png', null])
  })

  it('masks strong words in quotes', () => {
    const [, , chapter] = chapters

    expect(chapter.type === 'story' && chapter.scenes).toEqual({
      shrinkAt: 4,
      commentsAt: 8,
      quotes: [{ author: 'ann', text: 'No s***.', at: 8.6 }],
    })
  })
})
