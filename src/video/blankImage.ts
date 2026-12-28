import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

/** Small enough to be fast, large enough that a line of text still shows */
const SAMPLE_WIDTH = 205
/** Smallest brightness difference from the background that counts as content */
const MIN_CONTRAST = 8
/** Web pages with content are above 8%, and empty pages are at 0% */
const MIN_CONTENT_SHARE = 0.02

/** Reports if an image file shows almost nothing but its background. */
export async function isBlankImage(
  filepath: string,
  minContentShare = MIN_CONTENT_SHARE,
): Promise<boolean> {
  const filter = `scale=${SAMPLE_WIDTH}:-1:flags=area,format=gray`
  const { stdout } = await execFileAsync(
    'ffmpeg',
    ['-v', 'error', '-i', filepath, '-vf', filter, '-f', 'rawvideo', 'pipe:1'],
    { encoding: 'buffer' },
  )
  return isBlank(stdout, minContentShare)
}

/** @param pixels - Brightness of each pixel, from 0 to 255 */
export function isBlank(pixels: Uint8Array, minContentShare = MIN_CONTENT_SHARE): boolean {
  const background = findMostCommon(pixels)
  const contentPixels = pixels.filter(pixel => Math.abs(pixel - background) > MIN_CONTRAST).length
  return contentPixels < pixels.length * minContentShare
}

function findMostCommon(pixels: Uint8Array): number {
  const counts = new Uint32Array(256)
  for (const pixel of pixels) {
    counts[pixel]++
  }
  return counts.indexOf(Math.max(...counts))
}
