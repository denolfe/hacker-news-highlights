export type Narration = {
  sentences: string[]
  /** Index of the first sentence after the title and source */
  bodyIndex: number
  /** Indexes of the sentences that get a quote; empty when the narration has no comments section */
  commentIndexes: number[]
}

const MAX_QUOTES = 3
const SENTENCE_BREAK = /(?<=[.!?]["”]?)\s+(?=[A-Z"“])/

/** Splits the spoken text of a story into sentences and finds its sections. */
export function parseNarration(spokenText: string): Narration {
  const sentences = splitSentences(spokenText)
  const sourceIndex = sentences.findIndex(sentence => sentence.startsWith('Source:'))
  const firstComment = sentences.findIndex(sentence => sentence.startsWith('In the comments'))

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

export function splitSentences(spokenText: string): string[] {
  return spokenText.replace(/\s+/g, ' ').trim().split(SENTENCE_BREAK)
}
