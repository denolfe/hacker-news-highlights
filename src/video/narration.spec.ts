import { describe, expect, it } from 'vitest'

import { getDisplaySentences, parseNarration } from './narration.js'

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

  it('finds the comments in the last paragraph without the usual wording', () => {
    const reworded = text.replace('In the comments, sentiment was', 'Comments were largely')
    const { sentences, commentIndexes } = parseNarration(reworded)

    expect(commentIndexes.map(i => sentences[i])).toEqual([
      'Comments were largely positive.',
      'Users debated "safety."',
      'Supporters liked it.',
    ])
  })

  it('finds the comments by their wording when the paragraphs are different', () => {
    const { sentences, commentIndexes } = parseNarration(
      text.replace('models. It', 'models.\n\nIt'),
    )

    expect(sentences[commentIndexes[0]]).toBe('In the comments, sentiment was positive.')
  })

  it('selects nothing without a comments section', () => {
    expect(parseNarration('Title: One. Source: Two. Text.').commentIndexes).toEqual([])
  })

  it('starts the body at the first sentence without a source line', () => {
    expect(parseNarration('Some text. More text.').bodyIndex).toBe(0)
  })
})

describe('getDisplaySentences', () => {
  const sentences = ['It runs on mack-OS.', 'Version 1-point-5 is out.']

  it('uses the summary as written', () => {
    expect(
      getDisplaySentences({ sentences, summary: 'It runs on macOS. Version 1.5 is out.' }),
    ).toEqual(['It runs on macOS.', 'Version 1.5 is out.'])
  })

  it('uses the spoken sentences when the summary does not line up with them', () => {
    expect(getDisplaySentences({ sentences, summary: 'Only one sentence.' })).toEqual(sentences)
  })

  it('uses the spoken sentences without a summary', () => {
    expect(getDisplaySentences({ sentences, summary: null })).toEqual(sentences)
  })
})
