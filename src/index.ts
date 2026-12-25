import type { BenchmarkEpisode } from '@/types.js'
import type { ChapterInput } from '@/video/types.js'

import {
  generateEpisodeTitle,
  generatePodcastIntro,
  summarize,
  summarizeStory,
} from '@/ai/index.js'
import { adjustPronunciation } from '@/audio/adjustPronunciation.js'
import { generateAudioFromText } from '@/audio/index.js'
import { CACHE_DIR, EPISODE_OUTPUT, PODCAST_NAME } from '@/constants.js'
import { buildEpisodeData, loadEpisodeData, saveEpisodeData } from '@/episode.js'
import { fetchStoryDataById, fetchTopStories } from '@/hn/index.js'
import { parseSiteContent } from '@/hn/parseSiteContent.js'
import { findEpisodeForToday, uploadPodcast } from '@/podcast.js'
import { getTtsService } from '@/services.js'
import { generateShowNotes } from '@/show-notes.js'
import { initCacheDir, writeToCache } from '@/utils/cache.js'
import { loadEnvIfExists } from '@/utils/env.js'
import { initOutputDir } from '@/utils/initOutputDir.js'
import { log } from '@/utils/log.js'
import { getScheduledPublishTime } from '@/utils/publishTime.js'
import { generateEpisodeVideo } from '@/video/episodeVideo.js'
import { generateVideo } from '@/video/index.js'
import { captureScreenshot } from '@/video/screenshots.js'
import minimist from 'minimist'
import fs from 'node:fs'
import path from 'node:path'

loadEnvIfExists()

const args = minimist(process.argv.slice(2)) as {
  /** Number of top stories to fetch */
  count?: number
  /** Can pass --no-audio to skip audio generation */
  audio?: boolean
  preview?: boolean
  /** --publish to upload to podcast host, publishes automatically in CI */
  publish?: boolean
  /** Get raw data of url via readability */
  summarizeLink?: string
  /** Summarize a specific story by its HN id */
  storyId?: number
  /** Generate audio from arbitrary text */
  textToAudio?: string
  /** Generate intro from 3 comma-separated story IDs (e.g., --testIntro 123,456,789) */
  testIntro?: string
  /** Generate video from podcast audio */
  video?: boolean
  /** Render the video of a finished episode from its downloaded `output-and-cache` artifact folder */
  videoFrom?: string
  /** Test screenshot capture for a URL */
  testScreenshot?: string
  /** Run benchmark mode with predefined URLs, optionally specify JSON file path */
  benchmark?: boolean | string
}

async function main() {
  // TODO: Use zod
  if (!process.env.OPENAI_API_KEY) {
    throw new Error('Missing required env OPENAI_API_KEY')
  }
  if (process.env.CI) {
    if (args.publish !== false && !process.env.TRANSISTOR_API_KEY) {
      throw new Error('Missing required env TRANSISTOR_API_KEY')
    }
    if (process.env.VOICE_SERVICE === 'elevenlabs' && !process.env.ELEVEN_LABS_API_KEY) {
      throw new Error('Missing required env ELEVEN_LABS_API_KEY')
    }
  }

  await initOutputDir()
  await initCacheDir()
  const ttsService = getTtsService()

  if (args.summarizeLink) {
    log.info('Summarizing link', { url: args.summarizeLink })
    const { textContent, byline, excerpt, siteName } = await parseSiteContent(args.summarizeLink)
    log.info({ textContent, byline, excerpt, siteName })
    // TODO: Summarize this with AI
    return
  }

  if (args.storyId) {
    log.info(`Summarizing story: ${args.storyId}`)
    log.info('Fetching story data...')
    const story = await fetchStoryDataById(args.storyId)
    log.info('Summarizing...')
    const summary = await summarizeStory(story)
    if (!summary.summary) {
      log.error('No summary generated')
      return
    }
    const filteredSummary = adjustPronunciation(summary.summary)
    log.info(`Summary for ${story.title}:\n\n${filteredSummary}`)
    return
  }

  // Generate audio from arbitrary text
  if (args.textToAudio) {
    log.info('Generating audio from text')
    const buffer = await ttsService.convert(args.textToAudio)
    const filename = 'texttoaudio-output.mp3'
    log.info(`Audio file generated: ${filename}`)
    await writeToCache(filename, buffer)
    return
  }

  // Test screenshot capture for a URL
  if (args.testScreenshot) {
    log.info(`Testing screenshot capture for: ${args.testScreenshot}`)
    const domain = new URL(args.testScreenshot).hostname.replace(/^www\./, '')
    const randomChars = Math.random().toString(36).substring(2, 8)
    const storyId = `${domain}-${randomChars}`
    const filepath = await captureScreenshot({
      url: args.testScreenshot,
      storyId,
    })
    log.info(`Screenshot saved to: ${filepath}`)
    return
  }

  if (args.videoFrom) {
    const cacheDir = path.resolve(args.videoFrom, 'cache')
    await generateEpisodeVideo({
      audioPath: path.resolve(args.videoFrom, 'output/output.mp3'),
      cacheDir,
      episode: await loadEpisodeData(cacheDir),
    })
    return
  }

  // Benchmark mode: generate video from predefined URLs
  if (args.benchmark) {
    log.info('[BENCHMARK] Starting benchmark video generation...')
    const benchmarkFile =
      typeof args.benchmark === 'string' ? args.benchmark : 'data/showcase-episode.json'
    const benchmarkPath = path.resolve(benchmarkFile)
    const benchmarkData: BenchmarkEpisode = JSON.parse(fs.readFileSync(benchmarkPath, 'utf-8'))

    const { chapterDurationSeconds, intro, stories } = benchmarkData
    log.info(`[BENCHMARK] Loaded ${stories.length} stories, ${chapterDurationSeconds}s per chapter`)

    const chapters: ChapterInput[] = []

    if (intro) {
      chapters.push({
        type: 'intro',
        title: intro.title,
        source: PODCAST_NAME,
        url: null,
        storyId: 'benchmark-intro',
        start: 0,
        end: chapterDurationSeconds,
      })
    }

    const storyOffset = intro ? 1 : 0
    stories.forEach((story, index) => {
      const hostname = new URL(story.url).hostname.replace(/^www\./, '')
      const storyId = `benchmark-${hostname}-${index}`
      const chapterIndex = index + storyOffset
      const start = chapterIndex * chapterDurationSeconds
      const end = start + chapterDurationSeconds

      chapters.push({
        type: 'story',
        title: story.title,
        source: story.source,
        url: story.url,
        storyId,
        start,
        end,
      })
    })

    await generateVideo({ chapters })
    log.info('[BENCHMARK] Done!')
    return
  }

  // Test intro generation with specific story IDs
  if (args.testIntro) {
    const ids = args.testIntro.split(',').map(id => parseInt(id.trim(), 10))
    if (ids.length !== 3 || ids.some(isNaN)) {
      log.error('--testIntro requires exactly 3 comma-separated story IDs')
      return
    }
    log.info(`Testing intro with story IDs: ${ids.join(', ')}`)
    const stories = await Promise.all(ids.map(id => fetchStoryDataById(id)))
    stories.forEach((s, i) => {
      log.info(`[${i + 1}] ${s.title} | content length: ${s.content?.length ?? 0}`)
    })
    const intro = await generatePodcastIntro(stories)
    log.info(`\nGenerated intro:\n${intro.text}`)
    return
  }

  const shouldPublish =
    !args.preview && args.audio !== false && (args.publish ?? Boolean(process.env.CI))

  // Pi retries and manual reruns can start several runs per day; any run after
  // the first exits cleanly before spending anything on summaries or TTS.
  if (shouldPublish) {
    const existing = await findEpisodeForToday()
    if (existing) {
      log.info(
        `Episode already exists for today: id ${existing.id}, status ${existing.attributes?.status}. Skipping.`,
      )
      return
    }
  }

  const storyData = await fetchTopStories(args.count ?? 10)

  if (args.preview) {
    log.info(
      '\n' +
        storyData
          .map(story => {
            let str = `${story.title}\nHN: ${story.hnUrl}\n`
            if (story.url) {
              str += `Link: ${story.url}\n`
            }
            str += `Points: ${story.points} | Comments: ${story.comments.length}\n`
            return str
          })
          .join('\n'),
    )
    return
  }

  const intro = await generatePodcastIntro(storyData)
  intro.text = adjustPronunciation(intro.text)

  const title = await generateEpisodeTitle(storyData)
  const unfilteredSummaries = await summarize(storyData)
  const summaries = unfilteredSummaries.map(s => {
    return s.summary
      ? {
          ...s,
          summary: adjustPronunciation(s.summary),
        }
      : s
  })

  const showNotes = await generateShowNotes({ stories: summaries, introText: intro.text })

  if (args.audio === false) {
    log.info('SKIPPING audio generation')
  } else {
    const { chapters } = await generateAudioFromText(
      [{ summary: intro.text, storyId: intro.cacheKey, title: intro.title }, ...summaries],
      ttsService,
    )
    log.info(`Total character count: ${showNotes.replace(/\s+/g, '').length}`)

    // Publish podcast before video generation so it succeeds even if video fails
    if (shouldPublish) {
      await uploadPodcast({
        audioFilePath: EPISODE_OUTPUT,
        title,
        showNotes,
        // Pi-dispatched runs release at a consistent 6:30am ET; other manual runs publish immediately
        publishAt: process.env.SCHEDULED_RELEASE === 'true' ? getScheduledPublishTime() : undefined,
      })
    } else {
      log.info('SKIPPING episode publish')
    }

    try {
      const episode = buildEpisodeData({ chapters, stories: summaries })
      await saveEpisodeData(episode)
      const shouldGenerateVideo = args.video ?? Boolean(process.env.CI)
      if (shouldGenerateVideo) {
        await generateEpisodeVideo({ audioPath: EPISODE_OUTPUT, cacheDir: CACHE_DIR, episode })
      }
    } catch (error) {
      // A failed run does not save covered-stories, so the next episode would repeat these stories
      if (!shouldPublish) {
        throw error
      }
      log.error('Video generation failed after the episode was published:', error)
      log.info('::warning::Video generation failed. The podcast episode is published.')
    }
  }

  log.info('Done!')
}

void main()
