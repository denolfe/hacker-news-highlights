import { fileURLToPath } from 'node:url'
import path from 'path'

import { PODCAST_NAME } from './podcastName.js'

export { PODCAST_NAME }

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export const PROJECT_ROOT = path.resolve(dirname, '..')
export const CACHE_DIR = path.resolve(dirname, '../cache')
export const OUTPUT_DIR = path.resolve(dirname, '../output')
export const EPISODE_OUTPUT = path.resolve(OUTPUT_DIR, 'output.mp3')
export const VIDEO_OUTPUT = path.resolve(OUTPUT_DIR, 'output.mp4')
export const YOUTUBE_CHAPTERS_OUTPUT = path.resolve(OUTPUT_DIR, 'youtube-chapters.txt')

/** Target for both the podcast MP3 and the audio track of the video */
export const EPISODE_AUDIO_BITRATE = '192k'

export const podcastOutro = `Thank you for joining us on another episode of the ${PODCAST_NAME}. Have a great day!`
export const podcastOutroWithGitHub = `Thank you for joining us on another episode of the ${PODCAST_NAME}. If you have suggestions to improve the podcast, feel free to leave them on GitHub. Have a great day!`
export const IMPERATIVE_PHRASES = [
  'begin',
  'dive in',
  'dive right in',
  'get going',
  'get into it',
  'get started',
  'jump in',
  'jump right in',
]
