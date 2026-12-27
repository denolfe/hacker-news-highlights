import type { StoryImage, VideoChapter } from './types.js'

const picture = (name: string): StoryImage => ({
  file: `src/video/data/screenshot-${name}.png`,
  backdropFile: `src/video/data/screenshot-${name}.png`,
  kind: 'picture',
  panelHeight: 692,
})

const QUOTES = [
  { author: 'short_quote', text: 'This is a gem. I will be memorizing that!' },
  {
    author: 'long_quote',
    text: 'A quote with the maximum length. '.repeat(8).trim(),
  },
  {
    author: 'another_long_quote',
    text: 'Three long quotes do not fit together. '.repeat(7).trim(),
  },
]

/** Sample data for `pnpm preview:video`, with one story for each layout case */
export const PREVIEW_CHAPTERS: VideoChapter[] = [
  {
    type: 'intro',
    start: 0,
    end: 9,
    dateLabel: 'Thursday, December 24',
    stories: [
      { title: '430k-year-old Wooden Tools', image: picture('nytimes') },
      { title: 'Ask HN: A story without an image', image: null },
      { title: 'Introducing Prism', image: picture('openai') },
    ],
    scenes: {
      listAt: 1.5,
      highlights: [
        { row: 0, at: 3 },
        { row: 1, at: 4.4 },
        { row: 2, at: 5.7 },
      ],
      leaveAt: 6.9,
    },
  },
  {
    type: 'story',
    start: 9,
    end: 24,
    card: {
      title: '430k-year-old Wooden Tools',
      source: 'NY Times',
      points: 1204,
      commentCount: 318,
      position: 1,
      storyCount: 3,
      image: picture('nytimes'),
    },
    nextBackdropFile: null,
    scenes: {
      shrinkAt: 2,
      keyPoints: [],
      commentsAt: 5,
      quotes: QUOTES.map((quote, i) => ({ ...quote, at: 5.6 + i * 2.5 })),
    },
  },
  {
    type: 'story',
    start: 24,
    end: 32,
    card: {
      title: 'Ask HN: What is the longest possible title that fits in the eighty characters?!!',
      source: 'Hacker News',
      points: 88,
      commentCount: 41,
      position: 2,
      storyCount: 3,
      image: null,
    },
    nextBackdropFile: null,
    scenes: {
      shrinkAt: 1.5,
      keyPoints: [
        { text: 'The post asked for the longest title that fits.', at: 2.1 },
        { text: 'It ran on macOS. '.repeat(10).trim(), at: 3.5 },
      ],
      commentsAt: 5.5,
      quotes: [{ ...QUOTES[0], at: 6.1 }],
    },
  },
  {
    type: 'story',
    start: 32,
    end: 38,
    card: {
      title: 'Introducing Prism',
      source: 'openai.com',
      points: 501,
      commentCount: 220,
      position: 3,
      storyCount: 3,
      image: null,
    },
    nextBackdropFile: null,
    scenes: { shrinkAt: null, keyPoints: [], commentsAt: null, quotes: [] },
  },
  { type: 'outro', start: 38, end: 40 },
]
