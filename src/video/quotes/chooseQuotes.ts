import type { EpisodeStory } from '@/episode.js'
import type { OpenAILanguageModelResponsesOptions } from '@ai-sdk/openai'

import { getOrCompute } from '@/utils/cache.js'
import { childLogger } from '@/utils/log.js'
import { createOpenAI } from '@ai-sdk/openai'
import { generateText, Output } from 'ai'
import { z } from 'zod'

import type { Candidate } from './candidates.js'

import { buildCandidates, MAX_QUOTE_LENGTH } from './candidates.js'

export type Quote = { author: string; text: string }

/** Sentence numbers start at 1; `comment` is "none" when no comment fits */
export type Pick = { comment: string; first: number; last: number }

export type AskForPicks = (params: {
  commentNames: string[]
  pickCount: number
  prompt: string
}) => Promise<Pick[]>

const logger = childLogger('QUOTES')

const MODEL = 'gpt-5.6-luna'
const NO_COMMENT = 'none'

const quotesSchema = z.array(z.object({ author: z.string(), text: z.string() }).nullable())

/**
 * Chooses the comment passage to show for each narration sentence, or null when none fits.
 * Results are cached per story. Text is unmasked.
 */
export async function chooseQuotes(params: {
  ask?: AskForPicks
  narrationSentences: string[]
  story: EpisodeStory
}): Promise<(null | Quote)[]> {
  const { ask = askModel, narrationSentences, story } = params
  const candidates = buildCandidates(story.topLevelComments)
  if (narrationSentences.length === 0 || candidates.length === 0) {
    return narrationSentences.map(() => null)
  }

  const cached = await getOrCompute(`quotes-${story.storyId}`, async () => {
    logger.info(`Choosing quotes: ${story.title}`)
    const quotes = await pickQuotes({ ask, candidates, narrationSentences, title: story.title })
    return JSON.stringify(quotes)
  })
  return quotesSchema.parse(JSON.parse(cached))
}

export async function pickQuotes(params: {
  ask: AskForPicks
  candidates: Candidate[]
  narrationSentences: string[]
  title: string
}): Promise<(null | Quote)[]> {
  const { ask, candidates, narrationSentences, title } = params
  const prompt = buildPrompt({ candidates, narrationSentences, title })
  const request = {
    commentNames: candidates.map(candidate => candidate.name),
    pickCount: narrationSentences.length,
  }

  let picks = await ask({ ...request, prompt })
  const problems = findProblems({ candidates, picks })
  if (problems.length > 0) {
    logger.info(`Asking again: ${problems.join(' ')}`)
    const correction = `Your previous answer was ${JSON.stringify(picks)}. It is not valid. ${problems.join(' ')} Answer again for every narration sentence.`
    picks = await ask({ ...request, prompt: `${prompt}\n\n${correction}` })
  }

  const usedComments = new Set<string>()
  return picks.map(pick => {
    const passage = readPassage({ candidates, pick })
    if (!passage || usedComments.has(pick.comment)) {
      return null
    }
    usedComments.add(pick.comment)
    return { author: passage.author, text: cutToLength(passage.sentences) }
  })
}

function buildPrompt(params: {
  candidates: Candidate[]
  narrationSentences: string[]
  title: string
}): string {
  const { candidates, narrationSentences, title } = params
  const comments = candidates.map(({ name, sentences }) => {
    const offered = sentences.flatMap(({ isOffered, text }, i) =>
      isOffered ? [`(${i + 1}) ${text}`] : [],
    )
    return `[${name}] ${offered.join(' ')}`
  })

  return `Story: ${title}

Podcast narration about the Hacker News comments:
${narrationSentences.map((sentence, i) => `${i + 1}. ${sentence}`).join('\n')}

Hacker News comments, with numbered sentences:
${comments.join('\n')}

For each numbered narration sentence, choose one comment and the passage from it to show on screen while the narrator says that sentence. The passage is one or more consecutive sentences, given by the first and last sentence number, and at most ${MAX_QUOTE_LENGTH} characters. Do not include sentence numbers that are missing from the list. Choose the passage that states the point most directly, and leave out introductions. It must make sense to a viewer who has not read the thread. If the narration mentions several things, a passage about one of them is enough. Choose the set as a whole: no two passages may make the same point, and no comment may be used twice. Use "${NO_COMMENT}", with sentence numbers 0, only when no comment is related to the narration sentence.`
}

function findProblems(params: { candidates: Candidate[]; picks: Pick[] }): string[] {
  const { candidates, picks } = params
  return picks.flatMap((pick, i) => {
    if (pick.comment === NO_COMMENT) {
      return []
    }
    if (picks.slice(0, i).some(earlier => earlier.comment === pick.comment)) {
      return [`Narration sentence ${i + 1}: the comment "${pick.comment}" is already used.`]
    }
    const passage = readPassage({ candidates, pick })
    if (!passage) {
      return [
        `Narration sentence ${i + 1}: sentences ${pick.first} to ${pick.last} of "${pick.comment}" are not all in the list.`,
      ]
    }
    const { length } = passage.sentences.join(' ')
    return length > MAX_QUOTE_LENGTH
      ? [
          `Narration sentence ${i + 1}: the passage has ${length} characters, but the limit is ${MAX_QUOTE_LENGTH}.`,
        ]
      : []
  })
}

/** Returns null when the pick is "none" or includes a sentence that was not offered. */
function readPassage(params: {
  candidates: Candidate[]
  pick: Pick
}): { author: string; sentences: string[] } | null {
  const { candidates, pick } = params
  const candidate = candidates.find(({ name }) => name === pick.comment)
  if (!candidate || pick.first < 1 || pick.last > candidate.sentences.length) {
    return null
  }
  const passage = candidate.sentences.slice(pick.first - 1, pick.last)
  if (passage.length === 0 || passage.some(sentence => !sentence.isOffered)) {
    return null
  }
  return { author: candidate.author, sentences: passage.map(sentence => sentence.text) }
}

/** Drops sentences from the end until the passage fits. One offered sentence always fits. */
function cutToLength(sentences: string[]): string {
  const passage = sentences.join(' ')
  return passage.length <= MAX_QUOTE_LENGTH || sentences.length === 1
    ? passage
    : cutToLength(sentences.slice(0, -1))
}

const askModel: AskForPicks = async ({ commentNames, pickCount, prompt }) => {
  const openai = createOpenAI({ apiKey: process.env.OPENAI_API_KEY })
  const pick = z.object({
    comment: z.enum([NO_COMMENT, ...commentNames]),
    first: z.number().int(),
    last: z.number().int(),
  })
  const keys = Array.from({ length: pickCount }, (_, i) => `sentence_${i + 1}`)

  const { output } = await generateText({
    model: openai(MODEL),
    output: Output.object({
      schema: z.object(Object.fromEntries(keys.map(key => [key, pick]))),
    }),
    prompt,
    providerOptions: {
      openai: { reasoningEffort: 'low' } satisfies OpenAILanguageModelResponsesOptions,
    },
  })
  return keys.map(key => output[key])
}
