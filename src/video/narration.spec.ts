import { describe, expect, it } from 'vitest'

import { parseNarration } from './narration.js'

const text = `Title: Neon vs. Opus: we measured it.

Source: Cognition.

The article compared two models. It was long.

In the comments, sentiment was positive. Users debated "safety." Supporters liked it. Overall, users saw a winner.`

describe('parseNarration', () => {
  it('finds the body after a title that contains a sentence break', () => {
    const { sentences, bodyIndex } = parseNarration(text)

    expect(sentences[bodyIndex]).toBe('The article compared two models.')
  })

  it('selects the comment sentences without the closing sentence', () => {
    const { sentences, commentIndexes } = parseNarration(text)

    expect(commentIndexes.map(i => sentences[i])).toEqual([
      'In the comments, sentiment was positive.',
      'Users debated "safety."',
      'Supporters liked it.',
    ])
  })

  it('selects at most three comment sentences', () => {
    const longer = text.replace('Supporters liked it.', 'Supporters liked it. Critics did not.')

    expect(parseNarration(longer).commentIndexes).toHaveLength(3)
  })

  it('selects nothing without a comments section', () => {
    expect(parseNarration('Title: One. Source: Two. Text.').commentIndexes).toEqual([])
  })

  it('starts the body at the first sentence without a source line', () => {
    expect(parseNarration('Some text. More text.').bodyIndex).toBe(0)
  })
})
