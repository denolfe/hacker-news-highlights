import { CACHE_DIR, OUTPUT_DIR } from '@/constants.js'
import { log } from '@/utils/log.js'
import { bundle } from '@remotion/bundler'
import { renderMedia, selectComposition } from '@remotion/renderer'
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'path'

import type { VideoChapter, VideoProps } from './types.js'

const VIDEO_OUTPUT = path.resolve(OUTPUT_DIR, 'output.mp4')
const VIDEO_NO_AUDIO = path.resolve(OUTPUT_DIR, 'output-no-audio.mp4')

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const COVER_SOURCE = path.resolve(__dirname, '../../cover.png')
const COVER_DEST = path.resolve(CACHE_DIR, 'cover.png')

/** Renders chapters to `output/output.mp4`. Images must be in the cache directory. */
export async function renderVideo(params: {
  /** Omit for a video without sound */
  audioPath?: string
  chapters: VideoChapter[]
}): Promise<void> {
  const { audioPath, chapters } = params

  // Copy cover.png to cache dir so staticFile() can find it
  if (!fs.existsSync(COVER_DEST)) {
    fs.copyFileSync(COVER_SOURCE, COVER_DEST)
  }

  log.info('[VIDEO] Bundling Remotion project...')
  const serveUrl = await bundle({
    entryPoint: path.resolve(__dirname, 'remotion-entry.tsx'),
    publicDir: CACHE_DIR,
  })

  const inputProps: VideoProps = { chapters }
  const composition = await selectComposition({ serveUrl, id: 'PodcastVideo', inputProps })

  log.info(
    `[VIDEO] Rendering video (no audio): ${composition.durationInFrames} frames (${composition.durationInFrames / composition.fps}s)`,
  )
  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    colorSpace: 'bt709',
    outputLocation: VIDEO_NO_AUDIO,
    inputProps,
    onProgress: createProgressLogger(),
  })
  if (process.stdout.isTTY) {
    process.stdout.write('\n')
  }

  if (audioPath) {
    log.info('[VIDEO] Adding audio track...')
    execSync(
      `ffmpeg -y -i "${VIDEO_NO_AUDIO}" -i "${audioPath}" -c:v copy -c:a aac -map 0:v:0 -map 1:a:0 "${VIDEO_OUTPUT}"`,
      { stdio: 'inherit' },
    )
    fs.unlinkSync(VIDEO_NO_AUDIO)
  } else {
    fs.renameSync(VIDEO_NO_AUDIO, VIDEO_OUTPUT)
  }
  log.info(`[VIDEO] Video saved to: ${VIDEO_OUTPUT}${audioPath ? '' : ' (no audio)'}`)
}

function createProgressLogger(): (params: { progress: number }) => void {
  let lastLogged = -1
  return ({ progress }) => {
    const percent = Math.round(progress * 100)
    if (process.stdout.isTTY) {
      process.stdout.write(`\r[VIDEO] Rendering: ${percent}%`)
    } else if (percent >= lastLogged + 10) {
      log.info(`[VIDEO] Rendering: ${percent}%`)
      lastLogged = percent
    }
  }
}
