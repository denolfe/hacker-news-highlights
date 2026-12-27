import { Readability } from '@mozilla/readability'
import { JSDOM, VirtualConsole } from 'jsdom'

import { PAGE_HEIGHT } from './constants.js'
import { containsSlur, maskStrongWords } from './quotes/language.js'

type Block = { tag: 'h2' | 'p' | 'pre'; text: string }

/** Shorter texts look like an empty page, in characters */
const MIN_TEXT_LENGTH = 400
/** More than fits in a capture, in characters */
const MAX_TEXT_LENGTH = 8000
const BLOCK_SELECTOR = 'h2, h3, h4, p, pre, li, blockquote'

/**
 * Makes a plain page with the headline and text of a story, for when its own page cannot be shown.
 * @param params.html - A full page, or the HTML of a Hacker News text post
 * @returns the HTML of the page, or null when the text is too short or not fit to show
 */
export function buildStoryPage(params: {
  html: string
  source: string
  title: string
}): null | string {
  const { html, source, title } = params

  const blocks = limitLength(extractBlocks(extractArticle(html)))
  const text = blocks.map(block => block.text).join(' ')
  if (text.length < MIN_TEXT_LENGTH || containsSlur(text)) {
    return null
  }

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;700;800&family=JetBrains+Mono&display=block">
<style>${STYLE}</style>
</head>
<body>
<div class="source">${escapeHtml(source)}</div>
<h1>${escapeHtml(title)}</h1>
${blocks.map(block => `<${block.tag}>${escapeHtml(maskStrongWords(block.text))}</${block.tag}>`).join('\n')}
</body>
</html>`
}

/** Hacker News text posts are a fragment that starts with a bare paragraph. */
function extractArticle(html: string): string {
  if (!/<(?:html|body)\b/i.test(html)) {
    return `<p>${html}`
  }
  const { document } = new JSDOM(html, { virtualConsole: new VirtualConsole() }).window
  return new Readability(document).parse()?.content ?? ''
}

function extractBlocks(html: string): Block[] {
  return [...JSDOM.fragment(html).querySelectorAll(BLOCK_SELECTOR)]
    .filter(element => !element.parentElement?.closest(BLOCK_SELECTOR))
    .map((element): Block => {
      const text = element.textContent ?? ''
      if (element.matches('pre') || element.querySelector('pre')) {
        return { tag: 'pre', text: text.trimEnd() }
      }
      return {
        tag: element.matches('h2, h3, h4') ? 'h2' : 'p',
        text: text.replace(/\s+/g, ' ').trim(),
      }
    })
    .filter(block => block.text.trim())
}

function limitLength(blocks: Block[]): Block[] {
  let length = 0
  return blocks.filter(block => {
    const isWithinLimit = length < MAX_TEXT_LENGTH
    length += block.text.length
    return isWithinLimit
  })
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

const STYLE = `
  body {
    box-sizing: border-box;
    min-height: ${PAGE_HEIGHT}px;
    margin: 0;
    padding: 56px 48px;
    background: #fff;
    color: #2a2a2a;
    font: 400 23px/1.5 Inter, system-ui, sans-serif;
    overflow-wrap: anywhere;
  }
  .source { font: 400 17px/1.2 'JetBrains Mono', monospace; color: #777; }
  h1 {
    margin: 14px 0 26px;
    font-size: 41px;
    font-weight: 800;
    line-height: 1.14;
    letter-spacing: -0.02em;
    color: #1a1a1a;
    text-wrap: balance;
  }
  h2 { margin: 34px 0 12px; font-size: 28px; font-weight: 700; line-height: 1.25; color: #1a1a1a; }
  p { margin: 0 0 19px; }
  pre {
    margin: 0 0 19px;
    padding: 16px 20px;
    border-radius: 8px;
    background: #f4f4f4;
    font: 400 17px/1.5 'JetBrains Mono', monospace;
    white-space: pre-wrap;
  }
`
