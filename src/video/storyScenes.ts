import type { Narration } from './narration.js'
import type { Quote } from './quotes/chooseQuotes.js'
import type { StoryScenes } from './types.js'

/** Lets the comments panel arrive before the first quote appears */
export const FIRST_QUOTE_DELAY = 0.6
/** Shortest time to read the full-screen title card */
const MIN_TITLE_SECONDS = 2

/**
 * Plans when each scene of a story starts.
 * @param params.quotes - One entry for each of `narration.commentIndexes`
 * @param params.sentenceStarts - Start time of each narration sentence
 */
export function planStoryScenes(params: {
  hasImage: boolean
  narration: Narration
  quotes: (null | Quote)[]
  sentenceStarts: number[]
}): StoryScenes {
  const { hasImage, narration, quotes, sentenceStarts } = params

  const shown = quotes.flatMap((quote, i) =>
    quote ? [{ ...quote, at: sentenceStarts[narration.commentIndexes[i]] }] : [],
  )
  // The panel waits for the first quote, so that it is never empty
  const commentsAt = shown.at(0)?.at ?? null

  return {
    shrinkAt: hasImage
      ? Math.max(sentenceStarts[narration.bodyIndex], MIN_TITLE_SECONDS)
      : commentsAt,
    commentsAt,
    quotes: shown.map((quote, i) =>
      i === 0 ? { ...quote, at: quote.at + FIRST_QUOTE_DELAY } : quote,
    ),
  }
}
