import { describe, expect, it, vi } from 'vitest'

import type { AskForPicks, Pick } from './chooseQuotes.js'

import { buildCandidates } from './candidates.js'
import { pickQuotes } from './chooseQuotes.js'

const LONG_SENTENCE = `${'Long '.repeat(40)}end.`

const candidates = buildCandidates([
  {
    author: 'ann',
    html: 'Intro here, nothing more to say. This tool is great. It saved me a day.',
  },
  {
    author: 'bob',
    html: '&gt; Copied text from the article.<p>I do not agree with that claim. See https:&#x2F;&#x2F;example.com for more. The tests are too small.',
  },
  { author: 'cat', html: `${LONG_SENTENCE} ${LONG_SENTENCE}` },
  { author: 'ann', html: 'A second comment by the same person, on another point.' },
  { author: 'dan', html: 'Too short.' },
])

const pick = (comment: string, first: number, last: number): Pick => ({ comment, first, last })

const choose = async (...answers: Pick[][]) => {
  const ask = vi.fn<AskForPicks>()
  answers.forEach(answer => ask.mockResolvedValueOnce(answer))
  const quotes = await pickQuotes({
    ask,
    candidates,
    narrationSentences: answers[0].map((_, i) => `Sentence ${i}.`),
    title: 'Story',
  })
  return { ask, quotes }
}

describe('buildCandidates', () => {
  it('gives repeated authors unique names and drops short comments', () => {
    expect(candidates.map(c => c.name)).toEqual(['ann', 'bob', 'cat', 'ann (2)'])
  })

  it('does not offer copied text or links', () => {
    expect(candidates[1].sentences.map(s => s.isOffered)).toEqual([false, true, false, true])
  })

  it('does not offer slurs or sentences that cannot fit on screen', () => {
    const [candidate] = buildCandidates([
      {
        author: 'x',
        html: `This is a good point about the way it works. That is retarded. A${'a'.repeat(281)}`,
      },
    ])

    expect(candidate.sentences.map(s => s.isOffered)).toEqual([true, false, false])
  })
})

describe('pickQuotes', () => {
  it('returns the exact passage without asking again', async () => {
    const { ask, quotes } = await choose([pick('ann', 2, 3), pick('none', 0, 0)])

    expect(quotes).toEqual([
      { author: 'ann', text: 'This tool is great. It saved me a day.' },
      null,
    ])
    expect(ask).toHaveBeenCalledTimes(1)
  })

  it('shows the real author for a second comment by the same person', async () => {
    const { quotes } = await choose([pick('ann (2)', 1, 1)])

    expect(quotes[0]?.author).toBe('ann')
  })

  it('asks again with the reason when a passage includes a sentence that was not offered', async () => {
    const { ask, quotes } = await choose([pick('bob', 2, 4)], [pick('bob', 4, 4)])

    expect(quotes).toEqual([{ author: 'bob', text: 'The tests are too small.' }])
    expect(ask.mock.calls[1][0].prompt).toContain(
      'sentences 2 to 4 of "bob" are not all in the list',
    )
  })

  it('cuts a passage that is still too long at a sentence end', async () => {
    const tooLong = [pick('cat', 1, 2)]
    const { quotes } = await choose(tooLong, tooLong)

    expect(quotes).toEqual([{ author: 'cat', text: LONG_SENTENCE }])
  })

  it('drops a comment that is still used twice', async () => {
    const twice = [pick('ann', 2, 2), pick('ann', 3, 3)]
    const { quotes } = await choose(twice, twice)

    expect(quotes).toEqual([{ author: 'ann', text: 'This tool is great.' }, null])
  })

  it('drops out-of-range and reversed sentence numbers', async () => {
    const invalid = [pick('ann', 3, 9), pick('bob', 4, 2)]
    const { quotes } = await choose(invalid, invalid)

    expect(quotes).toEqual([null, null])
  })
})
