import type { Narration } from './narration.js'
import type { Quote } from './quotes/chooseQuotes.js'
import type { StoryScenes } from './types.js'

/** Lets the panel arrive before its first text appears */
export const FIRST_TEXT_DELAY = 0.6
/** Time to read the full-screen title card, which stays readable at the side after that */
const TITLE_SECONDS = 2
/** Lets the page arrive and stand still, so that the viewer sees its top before it scrolls */
export const PAGE_STILL_SECONDS = 3
/** How far into the article part of the narration the page starts to scroll */
const SCROLL_DELAY = 1

/**
 * Plans when each scene of a story starts.
 * @param params.displaySentences - Text to show for each narration sentence
 * @param params.quotes - One entry for each of `narration.commentIndexes`
 * @param params.sentenceStarts - Start time of each narration sentence
 */
export function planStoryScenes(params: {
  displaySentences: string[]
  hasImage: boolean
  narration: Narration
  quotes: (null | Quote)[]
  sentenceStarts: number[]
}): StoryScenes {
  const { displaySentences, hasImage, narration, quotes, sentenceStarts } = params
  const { bodyIndex, commentIndexes } = narration

  const shown = quotes.flatMap((quote, i) =>
    quote ? [{ ...quote, at: sentenceStarts[commentIndexes[i]] }] : [],
  )
  // The panel waits for the first quote, so that it is never empty
  const commentsAt = shown.at(0)?.at ?? null

  const bodyAt = Math.max(sentenceStarts[bodyIndex], TITLE_SECONDS)
  const body = hasImage ? [] : displaySentences.slice(bodyIndex, commentIndexes.at(0))

  return {
    ...(hasImage
      ? {
          shrinkAt: TITLE_SECONDS,
          scrollAt: Math.max(bodyAt + SCROLL_DELAY, TITLE_SECONDS + PAGE_STILL_SECONDS),
        }
      : { shrinkAt: body.length > 0 ? bodyAt : commentsAt, scrollAt: null }),
    keyPoints: body.map((text, i) => ({
      text,
      at: i === 0 ? bodyAt + FIRST_TEXT_DELAY : sentenceStarts[bodyIndex + i],
    })),
    commentsAt,
    quotes: shown.map((quote, i) =>
      i === 0 ? { ...quote, at: quote.at + FIRST_TEXT_DELAY } : quote,
    ),
  }
}
