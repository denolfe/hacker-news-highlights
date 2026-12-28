import { describe, expect, it } from 'vitest'

import { planCaptures } from './screenshots.js'

describe('planCaptures', () => {
  it.each([
    ['a text post', null, ['text']],
    ['an article', 'https://example.com/post', ['page', 'pdf', 'text']],
    ['a PDF', 'https://example.com/Paper.PDF?download=1', ['pdf']],
    ['a PDF on GitHub', 'https://github.com/a/b/blob/main/paper.pdf', ['pdf', 'picture']],
    ['a site with its own handler', 'https://github.com/denolfe/dotfiles', ['picture']],
  ])('plans the images to try for %s', (_, url, expected) => {
    expect(planCaptures(url)).toEqual(expected)
  })
})
