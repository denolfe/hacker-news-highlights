import type { EpisodeData } from '@/episode.js'

import { getDecodedDuration } from '@/audio/decodedDuration.js'
import { OUTRO_ID, SILENCE_AUDIO_PATH } from '@/audio/index.js'
import { PODCAST_NAME, YOUTUBE_CHAPTERS_OUTPUT } from '@/constants.js'
import { resolveSegmentAudio } from '@/episode.js'
import { log } from '@/utils/log.js'
import { writeToFile } from '@/utils/writeToFile.js'

import type { TimelineEntry } from './timeline.js'
import type { ChapterInput } from './types.js'

import { generateVideo, generateYouTubeChapters } from './index.js'
import { buildTimeline } from './timeline.js'

/**
 * Renders the video of a finished episode and writes its YouTube chapters.
 * @param params.cacheDir - Cache directory of the run that made the episode
 * @param params.audioPath - The full episode audio
 */
export async function generateEpisodeVideo(params: {
  audioPath: string
  cacheDir: string
  episode: EpisodeData
}): Promise<void> {
  const { audioPath, cacheDir, episode } = params

  const [silenceDuration, ...durations] = await Promise.all([
    getDecodedDuration(SILENCE_AUDIO_PATH),
    ...episode.segments.map(segment =>
      getDecodedDuration(resolveSegmentAudio({ cacheDir, segment })),
    ),
  ])
  const timeline = buildTimeline({
    segments: episode.segments.map((segment, i) => ({ ...segment, duration: durations[i] })),
    silenceDuration,
  })

  await generateVideo({ audioPath, chapters: buildChapters({ episode, timeline }) })
  await writeToFile(YOUTUBE_CHAPTERS_OUTPUT, generateYouTubeChapters({ chapters: timeline }))
  log.info(`YouTube chapters saved to: ${YOUTUBE_CHAPTERS_OUTPUT}`)
}

/** Matches timeline entries to stories by ID, because a story without speech has no entry. */
export function buildChapters(params: {
  episode: EpisodeData
  timeline: TimelineEntry[]
}): ChapterInput[] {
  const { episode, timeline } = params
  return timeline.map(({ storyId, title, start, end }) => {
    const story = episode.stories.find(s => s.storyId === storyId)
    if (!story) {
      const type = storyId === OUTRO_ID ? 'outro' : 'intro'
      return { type, title, source: PODCAST_NAME, url: null, storyId, start, end }
    }
    return {
      type: 'story',
      title: story.title,
      source: story.source,
      url: story.url ?? `https://news.ycombinator.com/item?id=${storyId}`,
      storyId,
      start,
      end,
    }
  })
}
