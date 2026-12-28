export type Narration = {
  sentences: string[]
  /** Index of the first sentence after the title and source */
  bodyIndex: number
  /** Indexes of the sentences that get a quote; empty when the narration has no comments section */
  commentIndexes: number[]
}

const MAX_QUOTES = 3
/** Title, source, article, comments */
const PARAGRAPH_COUNT = 4
const SENTENCE_BREAK = /(?<=[.!?]["”]?)\s+(?=[A-Z"“])/

/** Splits the spoken text of a story into sentences and finds its sections. */
export function parseNarration(spokenText: string): Narration {
  const sentences = splitSentences(spokenText)
  const sourceIndex = sentences.findIndex(sentence => sentence.startsWith('Source:'))
  const firstComment = findFirstComment({ sentences, spokenText })

  return {
    sentences,
    bodyIndex: Math.min(sourceIndex + 1, sentences.length - 1),
    commentIndexes:
      firstComment === -1
        ? []
        : sentences
            .map((_, index) => index)
            .slice(firstComment)
            // The closing sentence repeats the earlier ones, so a quote for it adds nothing
            .filter(index => !sentences[index].startsWith('Overall'))
            .slice(0, MAX_QUOTES),
  }
}

/** Goes by paragraph first, because the summary does not always use the wording it is asked for. */
function findFirstComment(params: { sentences: string[]; spokenText: string }): number {
  const { sentences, spokenText } = params
  const paragraphs = spokenText.trim().split(/\n\s*\n/)
  return paragraphs.length === PARAGRAPH_COUNT
    ? sentences.length - splitSentences(paragraphs[PARAGRAPH_COUNT - 1]).length
    : sentences.findIndex(sentence => sentence.startsWith('In the comments'))
}

/**
 * Finds the sentences to show for the spoken ones: the same text without pronunciation spelling.
 * @param params.summary - The summary as written; null when the episode did not save it
 */
export function getDisplaySentences(params: {
  sentences: string[]
  summary: null | string
}): string[] {
  const { sentences, summary } = params
  const written = splitSentences(summary ?? '')
  // Times belong to spoken sentences, so the two lists must line up
  return written.length === sentences.length ? written : sentences
}

export function splitSentences(spokenText: string): string[] {
  return spokenText.replace(/\s+/g, ' ').trim().split(SENTENCE_BREAK)
}
