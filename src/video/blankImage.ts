import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

/** Small enough to be fast, large enough that a line of text still shows */
const SAMPLE_WIDTH = 205
/** Smallest brightness difference from the background that counts as content */
const MIN_CONTRAST = 8
/** Web pages with content are above 8%, and empty pages are at 0% */
const MIN_CONTENT_SHARE = 0.02
/** Smallest brightness step between two neighbor pixels that counts as an edge of text or a picture */
const MIN_EDGE_CONTRAST = 10
/** One edge allows for a border or sidebar that runs along the whole page */
const MAX_EDGES_IN_EMPTY_ROW = 1
/** Articles have empty stretches of up to 52%, for example a short text above unloaded comments */
const MAX_EMPTY_SHARE = 0.6

/** Reports if an image file shows almost nothing but its background. */
export async function isBlankImage(
  filepath: string,
  minContentShare = MIN_CONTENT_SHARE,
): Promise<boolean> {
  return isBlank(await readSample(filepath), minContentShare)
}

/** Reports if most of an image file is one stretch without text or pictures. */
export async function isMostlyEmptyImage(filepath: string): Promise<boolean> {
  return isMostlyEmpty(await readSample(filepath))
}

/** @param pixels - Brightness of each pixel, from 0 to 255 */
export function isBlank(pixels: Uint8Array, minContentShare = MIN_CONTENT_SHARE): boolean {
  const background = findMostCommon(pixels)
  const contentPixels = pixels.filter(pixel => Math.abs(pixel - background) > MIN_CONTRAST).length
  return contentPixels < pixels.length * minContentShare
}

/** @param pixels - Brightness of each pixel, from 0 to 255, in rows of `SAMPLE_WIDTH` */
export function isMostlyEmpty(pixels: Uint8Array): boolean {
  const rowCount = pixels.length / SAMPLE_WIDTH
  let emptyRows = 0
  let longestStretch = 0
  for (let row = 0; row < rowCount; row++) {
    const rowPixels = pixels.subarray(row * SAMPLE_WIDTH, (row + 1) * SAMPLE_WIDTH)
    emptyRows = countEdges(rowPixels) <= MAX_EDGES_IN_EMPTY_ROW ? emptyRows + 1 : 0
    longestStretch = Math.max(longestStretch, emptyRows)
  }
  return longestStretch > rowCount * MAX_EMPTY_SHARE
}

/** Reads a small gray copy of an image file. */
async function readSample(filepath: string): Promise<Uint8Array> {
  const filter = `scale=${SAMPLE_WIDTH}:-1:flags=area,format=gray`
  const { stdout } = await execFileAsync(
    'ffmpeg',
    ['-v', 'error', '-i', filepath, '-vf', filter, '-f', 'rawvideo', 'pipe:1'],
    { encoding: 'buffer' },
  )
  return stdout
}

function countEdges(pixels: Uint8Array): number {
  return pixels.filter((pixel, i) => i > 0 && Math.abs(pixel - pixels[i - 1]) > MIN_EDGE_CONTRAST)
    .length
}

function findMostCommon(pixels: Uint8Array): number {
  const counts = new Uint32Array(256)
  for (const pixel of pixels) {
    counts[pixel]++
  }
  return counts.indexOf(Math.max(...counts))
}
