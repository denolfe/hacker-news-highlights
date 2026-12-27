import type { StoryDataAggregate } from '@/types.js'

import { AUDIO_ASSETS_DIR, OUTRO_ID } from '@/audio/index.js'
import { writeToCache } from '@/utils/cache.js'
import { getEpisodeDateLabel } from '@/utils/episodeDate.js'
import fs from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'

import type { Chapter } from './audio/index.js'

export const EPISODE_DATA_FILE = 'episode.json'

const episodeSchema = z.object({
  /** For example "Thursday, December 24" */
  dateLabel: z.string(),
  introText: z.string(),
  /** Audio segments in the order they play, with 1 second of silence between them */
  segments: z.array(z.object({ storyId: z.string(), title: z.string(), audioFile: z.string() })),
  stories: z.array(
    z.object({
      storyId: z.string(),
      title: z.string(),
      source: z.string(),
      /** Null for text posts such as Ask HN */
      url: z.string().nullable(),
      points: z.number(),
      /** All comments, including replies */
      commentCount: z.number(),
      topLevelComments: z.array(z.object({ author: z.string(), html: z.string() })),
      spokenText: z.string(),
      /** The summary before pronunciation adjustments; null in episodes that did not save it */
      summary: z.string().nullable().default(null),
      /** Text of a text post; null for a story with a link */
      postHtml: z.string().nullable().default(null),
    }),
  ),
})

/** Everything the video needs from an episode, so it can be rendered after the episode is made */
export type EpisodeData = z.infer<typeof episodeSchema>
export type EpisodeStory = EpisodeData['stories'][number]

export function buildEpisodeData(params: {
  chapters: Chapter[]
  introText: string
  stories: StoryDataAggregate[]
}): EpisodeData {
  const { chapters, introText, stories } = params
  return {
    dateLabel: getEpisodeDateLabel(),
    introText,
    segments: chapters.map(({ storyId, title, audioFilename }) => ({
      storyId,
      title,
      audioFile: path.basename(audioFilename),
    })),
    stories: stories.map(story => ({
      storyId: String(story.storyId),
      title: story.title,
      source: story.source,
      url: story.url ?? null,
      points: story.points,
      commentCount: countComments(story.comments),
      topLevelComments: story.comments
        .filter(comment => comment.author && comment.text)
        .map(comment => ({ author: comment.author, html: comment.text })),
      spokenText: story.summary ?? '',
      summary: story.originalSummary ?? null,
      postHtml: story.url ? null : story.content,
    })),
  }
}

export async function saveEpisodeData(episode: EpisodeData): Promise<void> {
  await writeToCache(EPISODE_DATA_FILE, JSON.stringify(episode))
}

/** @param cacheDir - Cache directory of the run that made the episode */
export async function loadEpisodeData(cacheDir: string): Promise<EpisodeData> {
  const content = await fs.readFile(path.resolve(cacheDir, EPISODE_DATA_FILE), 'utf-8')
  return episodeSchema.parse(JSON.parse(content))
}

/** Finds the HTML that the summary was made from. Null when the site blocked the download. */
export async function loadStoryHtml(params: {
  cacheDir: string
  story: EpisodeStory
}): Promise<null | string> {
  const { cacheDir, story } = params
  if (story.postHtml !== null) {
    return story.postHtml
  }
  return fs.readFile(path.resolve(cacheDir, `story-${story.storyId}`), 'utf-8').catch(() => null)
}

/** The outro is a file in the repo; all other segments are in the cache of their run */
export function resolveSegmentAudio(params: {
  cacheDir: string
  segment: EpisodeData['segments'][number]
}): string {
  const { cacheDir, segment } = params
  return path.resolve(
    segment.storyId === OUTRO_ID ? AUDIO_ASSETS_DIR : cacheDir,
    path.basename(segment.audioFile),
  )
}

function countComments(comments: StoryDataAggregate['comments']): number {
  return comments.reduce((count, comment) => count + 1 + countComments(comment.children), 0)
}
