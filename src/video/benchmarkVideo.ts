import type { BenchmarkEpisode } from '@/types.js'

import type { VideoChapter } from './types.js'

import { renderVideo } from './index.js'
import { captureStoryImages } from './screenshots.js'

/** When the title card shrinks, in place of a time from the narration */
const SHRINK_AT = 3

/** Renders a silent video from a list of URLs, to check page captures and the layout. */
export async function generateBenchmarkVideo(benchmark: BenchmarkEpisode): Promise<void> {
  const { chapterDurationSeconds, intro } = benchmark
  const stories = benchmark.stories.map((story, index) => ({
    ...story,
    storyId: `benchmark-${new URL(story.url).hostname.replace(/^www\./, '')}-${index}`,
  }))
  const images = await captureStoryImages(stories)
  const getImage = (storyId: string) => images.get(storyId) ?? null

  const introDuration = intro ? chapterDurationSeconds : 0
  const introChapters: VideoChapter[] = intro
    ? [
        {
          type: 'intro',
          start: 0,
          end: introDuration,
          storyPreviews: stories.slice(0, 3).map(({ title, source, storyId }) => ({
            title,
            source,
            image: getImage(storyId),
          })),
        },
      ]
    : []
  const storyChapters = stories.map(({ title, source, storyId }, index): VideoChapter => {
    const start = introDuration + index * chapterDurationSeconds
    const image = getImage(storyId)
    return {
      type: 'story',
      start,
      end: start + chapterDurationSeconds,
      card: {
        title,
        source,
        points: null,
        commentCount: null,
        position: index + 1,
        storyCount: stories.length,
        image,
      },
      nextBackdropFile: getImage(stories[index + 1]?.storyId)?.backdropFile ?? null,
      scenes: { shrinkAt: image ? SHRINK_AT : null, commentsAt: null, quotes: [] },
    }
  })

  await renderVideo({ chapters: [...introChapters, ...storyChapters] })
}
