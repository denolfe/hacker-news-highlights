import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

export type Pause = { end: number; length: number }

const execFileAsync = promisify(execFile)

/** Finds pauses in speech, in seconds from the start of the file. */
export async function detectPauses(filepath: string): Promise<Pause[]> {
  const filter = 'silencedetect=noise=-35dB:d=0.25'
  const args = ['-hide_banner', '-nostats', '-i', filepath, '-af', filter, '-f', 'null', '-']
  const { stderr } = await execFileAsync('ffmpeg', args)
  return parsePauses(stderr)
}

export function parsePauses(ffmpegOutput: string): Pause[] {
  return [...ffmpegOutput.matchAll(/silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/g)].map(
    ([, end, length]) => ({ end: Number(end), length: Number(length) }),
  )
}

/** Shorter than any final sentence, so that the pause before a short one still counts */
const TRAILING_PAUSE_MARGIN = 0.3

type Path = { cost: number; pauses: number[] }

/**
 * Finds the start time of each sentence. Picks one pause per sentence boundary, in order, so
 * that sentence lengths fit their character counts and longer pauses win. Falls back to
 * character counts alone when the audio has too few pauses.
 */
export function findSentenceStarts(params: {
  duration: number
  pauses: Pause[]
  sentences: string[]
}): number[] {
  const { duration, sentences } = params
  // The trailing pause ends with the file and is not a boundary
  const pauses = params.pauses.filter(pause => pause.end < duration - TRAILING_PAUSE_MARGIN)
  const characters = sentences.reduce((sum, sentence) => sum + sentence.length, 0)
  const expected = sentences.map(sentence => (sentence.length / characters) * duration)
  const boundaries = sentences.length - 1

  if (pauses.length < boundaries) {
    return expected.map((_, i) => expected.slice(0, i).reduce((sum, length) => sum + length, 0))
  }

  // Cheapest path to each pause, keyed by pause index; -1 is the start of the audio
  let paths = new Map<number, Path>([[-1, { cost: 0, pauses: [] }]])
  for (let boundary = 0; boundary < boundaries; boundary++) {
    const next = new Map<number, Path>()
    for (const [from, path] of paths) {
      const start = from === -1 ? 0 : pauses[from].end
      for (let to = from + 1; to < pauses.length; to++) {
        const misfit = lengthMisfit(pauses[to].end - start, expected[boundary])
        const cost = path.cost + misfit - PAUSE_WEIGHT * Math.min(pauses[to].length, 1)
        if (cost < (next.get(to)?.cost ?? Infinity)) {
          next.set(to, { cost, pauses: [...path.pauses, to] })
        }
      }
    }
    paths = next
  }

  let best: Path = { cost: Infinity, pauses: [] }
  for (const [last, path] of paths) {
    const start = last === -1 ? 0 : pauses[last].end
    const cost = path.cost + lengthMisfit(duration - start, expected[boundaries])
    if (cost < best.cost) {
      best = { cost, pauses: path.pauses }
    }
  }
  return [0, ...best.pauses.map(index => pauses[index].end)]
}

/** How strongly a 1 second pause outweighs a poor length fit */
const PAUSE_WEIGHT = 4

/** Squared deviation from the expected sentence length, in units of its normal variation */
function lengthMisfit(actual: number, expected: number): number {
  return ((actual - expected) / (0.6 + 0.15 * expected)) ** 2
}
