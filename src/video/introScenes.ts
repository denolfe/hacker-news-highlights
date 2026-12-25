import type { IntroScenes } from './types.js'

import { splitSentences } from './narration.js'

/** Lets a move finish just before the first story starts */
const LEAVE_SECONDS = 2.1
/** The podcast name fills the screen until the narrator starts to explain the podcast */
const LATEST_LIST_START = 2.7

/**
 * Splits the spoken intro into the greeting, one phrase per story, and the closing line.
 * The stories stay one phrase when they are not separated by "...", as the prompt asks.
 */
export function parseIntro(params: { spokenText: string; storyCount: number }): string[] {
  const { spokenText, storyCount } = params
  const [greeting, ...rest] = splitSentences(spokenText.replace(/<[^>]*>/g, ' '))
  const closing = rest.pop() ?? ''
  const summary = rest.join(' ')
  const stories = summary.split(/(?:\.{3,}|…)\s*/).filter(Boolean)
  return [greeting, ...(stories.length === storyCount ? stories : [summary]), closing]
}

/**
 * Plans the scenes of the intro, in seconds from its start.
 * @param params.duration - Includes the silence before the first story
 * @param params.phraseStarts - Start times of the phrases from `parseIntro()`
 * @param params.rows - List position of each spoken story; -1 when it is not in the episode
 */
export function planIntroScenes(params: {
  duration: number
  phraseStarts: number[]
  rows: number[]
}): IntroScenes {
  const { duration, phraseStarts, rows } = params
  const closingAt = phraseStarts.at(-1) ?? 0
  const storyStarts = phraseStarts.slice(1, -1)
  const [firstAt = 0] = storyStarts
  const spokenAt =
    storyStarts.length === rows.length
      ? storyStarts
      : rows.map((_, i) => firstAt + (i * (closingAt - firstAt)) / rows.length)

  return {
    listAt: Math.min(LATEST_LIST_START, firstAt * 0.45),
    leaveAt: Math.min(closingAt - 0.2, duration - LEAVE_SECONDS),
    highlights: rows.flatMap((row, i) => (row === -1 ? [] : [{ row, at: spokenAt[i] }])),
  }
}
