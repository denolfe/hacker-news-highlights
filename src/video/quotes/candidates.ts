import type { EpisodeStory } from '@/episode.js'

import { JSDOM } from 'jsdom'

import { containsSlur } from './language.js'

export const MAX_QUOTE_LENGTH = 280

export type Candidate = {
  author: string
  /** Unique name for the model; differs from the author when one person has several comments */
  name: string
  sentences: { isOffered: boolean; text: string }[]
}

const MIN_COMMENT_LENGTH = 40
/** Structured output allows 1,000 enum values, and each of the three picks lists every name */
const MAX_CANDIDATES = 300
const SENTENCE_BREAK = /(?<=[.!?]["”)]?)\s+(?=[A-Z0-9"“(['’])/

/** Turns top-level comments into numbered sentences the model can quote from. */
export function buildCandidates(comments: EpisodeStory['topLevelComments']): Candidate[] {
  const commentsByAuthor = new Map<string, number>()
  return comments
    .map(({ author, html }) => ({ author, sentences: parseSentences(html) }))
    .filter(({ sentences }) => offeredLength(sentences) >= MIN_COMMENT_LENGTH)
    .slice(0, MAX_CANDIDATES)
    .map(({ author, sentences }) => {
      const count = (commentsByAuthor.get(author) ?? 0) + 1
      commentsByAuthor.set(author, count)
      return { author, name: count === 1 ? author : `${author} (${count})`, sentences }
    })
}

/** Every sentence keeps its number, so a passage cannot silently skip one that is not offered. */
function parseSentences(html: string): Candidate['sentences'] {
  return html
    .split('<p>')
    .map(toPlainText)
    .filter(Boolean)
    .flatMap(paragraph => {
      const isQuotedText = paragraph.startsWith('>')
      return paragraph.split(SENTENCE_BREAK).map(text => ({
        text,
        isOffered:
          !isQuotedText &&
          !/https?:/.test(text) &&
          !containsSlur(text) &&
          text.length <= MAX_QUOTE_LENGTH,
      }))
    })
}

function offeredLength(sentences: Candidate['sentences']): number {
  return sentences.filter(s => s.isOffered).reduce((sum, s) => sum + s.text.length, 0)
}

function toPlainText(html: string): string {
  return (JSDOM.fragment(html).textContent ?? '').replace(/\s+/g, ' ').trim()
}
