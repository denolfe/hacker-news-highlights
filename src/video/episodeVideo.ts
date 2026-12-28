import type { EpisodeData, EpisodeStory } from '@/episode.js'

import { getDecodedDuration } from '@/audio/decodedDuration.js'
import { OUTRO_ID, SILENCE_AUDIO_PATH } from '@/audio/index.js'
import { YOUTUBE_CHAPTERS_OUTPUT } from '@/constants.js'
import { loadStoryHtml, resolveSegmentAudio } from '@/episode.js'
import { log } from '@/utils/log.js'
import { writeToFile } from '@/utils/writeToFile.js'

import type { Narration } from './narration.js'
import type { Quote } from './quotes/chooseQuotes.js'
import type { TimelineEntry } from './timeline.js'
import type { StoryImage, StoryScenes, VideoChapter } from './types.js'

import { renderVideo } from './index.js'
import { parseIntro, planIntroScenes } from './introScenes.js'
import { getDisplaySentences, parseNarration } from './narration.js'
import { chooseQuotes } from './quotes/chooseQuotes.js'
import { maskStrongWords } from './quotes/language.js'
import { captureStoryImages } from './screenshots.js'
import { detectPauses, findSentenceStarts } from './speechTiming.js'
import { planStoryScenes } from './storyScenes.js'
import { buildTimeline } from './timeline.js'
import { generateYouTubeChapters } from './youtubeChapters.js'

/** What the narrator says in a story and when, with the quotes to show */
export type StorySpeech = {
  /** Text to show for each narration sentence */
  displaySentences: string[]
  narration: Narration
  quotes: (null | Quote)[]
  sentenceStarts: number[]
}

/** How many stories the narrator mentions in the intro */
const INTRO_STORY_COUNT = 3

/**
 * Renders the video of a finished episode and writes its YouTube chapters.
 * @param params.audioPath - The full episode audio
 * @param params.cacheDir - Cache directory of the run that made the episode
 */
export async function generateEpisodeVideo(params: {
  audioPath: string
  cacheDir: string
  episode: EpisodeData
}): Promise<void> {
  const { audioPath, cacheDir, episode } = params

  const timeline = await measureTimeline({ cacheDir, episode })
  const [images, introPhraseStarts, speech] = await Promise.all([
    captureImages({ cacheDir, episode }),
    findIntroPhraseStarts({ cacheDir, episode, timeline }),
    analyzeSpeech({ cacheDir, episode, timeline }),
  ])

  const chapters = buildChapters({ episode, images, introPhraseStarts, speech, timeline })
  await renderVideo({ audioPath, chapters })
  await writeToFile(YOUTUBE_CHAPTERS_OUTPUT, generateYouTubeChapters(timeline))
}

async function captureImages(params: {
  cacheDir: string
  episode: EpisodeData
}): Promise<Map<string, StoryImage>> {
  const { cacheDir, episode } = params
  return captureStoryImages(
    await Promise.all(
      episode.stories.map(async story => ({
        ...story,
        html: await loadStoryHtml({ cacheDir, story }),
      })),
    ),
  )
}

/** Matches timeline entries to stories by ID, because a story without speech has no entry. */
export function buildChapters(params: {
  episode: EpisodeData
  images: Map<string, StoryImage>
  introPhraseStarts: number[]
  speech: Map<string, StorySpeech>
  timeline: TimelineEntry[]
}): VideoChapter[] {
  const { episode, images, introPhraseStarts, speech, timeline } = params
  const playedStories = timeline.flatMap(({ storyId }) => findStory({ episode, storyId }) ?? [])

  return timeline.map(({ storyId, start, end }, index) => {
    const story = findStory({ episode, storyId })
    if (!story) {
      return storyId === OUTRO_ID
        ? { type: 'outro', start, end }
        : {
            type: 'intro',
            start,
            end,
            dateLabel: episode.dateLabel,
            stories: playedStories.map(({ title, storyId: id }) => ({
              title,
              image: images.get(id) ?? null,
            })),
            scenes: planIntroScenes({
              duration: end - start,
              phraseStarts: introPhraseStarts,
              rows: episode.stories
                .slice(0, INTRO_STORY_COUNT)
                .map(spoken => playedStories.indexOf(spoken)),
            }),
          }
    }

    const image = images.get(storyId) ?? null
    return {
      type: 'story',
      start,
      end,
      card: {
        title: story.title,
        source: story.source,
        points: story.points,
        commentCount: story.commentCount,
        position: playedStories.indexOf(story) + 1,
        storyCount: playedStories.length,
        image,
      },
      nextBackdropFile: images.get(timeline[index + 1]?.storyId)?.backdropFile ?? null,
      scenes: planScenes({ hasImage: image !== null, speech: speech.get(storyId) }),
    }
  })
}

function planScenes(params: { hasImage: boolean; speech?: StorySpeech }): StoryScenes {
  const { hasImage, speech } = params
  if (!speech) {
    return { shrinkAt: null, keyPoints: [], commentsAt: null, quotes: [] }
  }
  const scenes = planStoryScenes({ hasImage, ...speech })
  return {
    ...scenes,
    quotes: scenes.quotes.map(quote => ({ ...quote, text: maskStrongWords(quote.text) })),
  }
}

async function measureTimeline(params: {
  cacheDir: string
  episode: EpisodeData
}): Promise<TimelineEntry[]> {
  const { cacheDir, episode } = params
  const [silenceDuration, ...durations] = await Promise.all([
    getDecodedDuration(SILENCE_AUDIO_PATH),
    ...episode.segments.map(segment =>
      getDecodedDuration(resolveSegmentAudio({ cacheDir, segment })),
    ),
  ])
  return buildTimeline({
    segments: episode.segments.map((segment, i) => ({ ...segment, duration: durations[i] })),
    silenceDuration,
  })
}

/** Finds when the narrator says each phrase of the intro. Empty when the episode has no intro. */
async function findIntroPhraseStarts(params: {
  cacheDir: string
  episode: EpisodeData
  timeline: TimelineEntry[]
}): Promise<number[]> {
  const { cacheDir, episode, timeline } = params
  const index = episode.segments.findIndex(
    ({ storyId }) => storyId !== OUTRO_ID && !findStory({ episode, storyId }),
  )
  if (index === -1) {
    return []
  }
  return findSentenceStarts({
    duration: timeline[index].speechEnd - timeline[index].start,
    pauses: await detectPauses(resolveSegmentAudio({ cacheDir, segment: episode.segments[index] })),
    sentences: parseIntro({
      spokenText: episode.introText,
      storyCount: Math.min(INTRO_STORY_COUNT, episode.stories.length),
    }),
  })
}

async function analyzeSpeech(params: {
  cacheDir: string
  episode: EpisodeData
  timeline: TimelineEntry[]
}): Promise<Map<string, StorySpeech>> {
  const { cacheDir, episode, timeline } = params
  const entries = await Promise.all(
    episode.segments.map(async (segment, i): Promise<[string, StorySpeech][]> => {
      const story = findStory({ episode, storyId: segment.storyId })
      if (!story) {
        return []
      }
      if (narration.commentIndexes.length === 0 && story.topLevelComments.length > 0) {
        log.warning(`[VIDEO] No comments section in the narration of "${story.title}"`)
      }
      const narration = parseNarration(story.spokenText)
      const [pauses, quotes] = await Promise.all([
        detectPauses(resolveSegmentAudio({ cacheDir, segment })),
        chooseQuotesOrNone({ narration, story }),
      ])
      const sentenceStarts = findSentenceStarts({
        duration: timeline[i].speechEnd - timeline[i].start,
        pauses,
        sentences: narration.sentences,
      })
      const displaySentences = getDisplaySentences({
        sentences: narration.sentences,
        summary: story.summary,
      })
      return [[segment.storyId, { displaySentences, narration, quotes, sentenceStarts }]]
    }),
  )
  return new Map(entries.flat())
}

/** A story without quotes is still a good scene, so a failed request does not stop the video. */
async function chooseQuotesOrNone(params: {
  narration: Narration
  story: EpisodeStory
}): Promise<(null | Quote)[]> {
  const { narration, story } = params
  const narrationSentences = narration.commentIndexes.map(index => narration.sentences[index])
  try {
    return await chooseQuotes({ narrationSentences, story })
  } catch (error) {
    log.warning(`[VIDEO] No quotes for "${story.title}": ${String(error)}`)
    return narrationSentences.map(() => null)
  }
}

function findStory(params: { episode: EpisodeData; storyId: string }): EpisodeStory | undefined {
  return params.episode.stories.find(story => story.storyId === params.storyId)
}
