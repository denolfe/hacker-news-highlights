import { describe, expect, it } from 'vitest'

import { buildStoryPage } from './storyPage.js'

const LONG = 'A sentence with real content. '.repeat(20).trim()

const build = (html: string) => buildStoryPage({ html, source: 'example.com', title: 'A <b> tag' })

describe('buildStoryPage', () => {
  it('splits a Hacker News text post into paragraphs', () => {
    const page = build(`First &amp; <i>best</i>.<p>${LONG}<p>Last.`)

    expect(page).toContain('<p>First &amp; best.</p>')
    expect(page).toContain(`<p>${LONG}</p>`)
    expect(page).toContain('<p>Last.</p>')
  })

  it('takes the article from a full page, without menus and scripts', () => {
    const page = build(`<!DOCTYPE html><html><head><title>T</title></head><body>
      <nav><ul><li>Menu item</li></ul></nav>
      <article><h2>Part one</h2><p>${LONG}</p><ul><li><p>Point</p></li></ul><pre>a  b</pre>
      <p>${LONG}</p><script>alert(1)</script></article></body></html>`)

    expect(page).toContain('<h2>Part one</h2>')
    expect(page?.match(/Point/g)).toHaveLength(1)
    expect(page).toContain('<pre>a  b</pre>')
    expect(page).not.toMatch(/Menu item|alert/)
  })

  it('escapes markup in the title', () => {
    expect(build(LONG)).toContain('<h1>A &lt;b&gt; tag</h1>')
  })

  it('masks strong words', () => {
    expect(build(`${LONG}<p>No shit.`)).toContain('No s***.')
  })

  it.each([
    ['too little text', 'Only one short sentence.'],
    ['a slur', `${LONG}<p>What a retard.`],
  ])('returns null for %s', (_, html) => {
    expect(build(html)).toBeNull()
  })
})
