import { CACHE_DIR } from '@/constants.js'
import { launchBrowser } from '@/browser/index.js'
import fs from 'node:fs/promises'
import { createServer } from 'node:http'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { PANEL_WIDTH } from './constants.js'
import { captureStoryImages } from './screenshots.js'

const TEXT = 'A sentence with real content. '.repeat(40)
const PORT = 8932

describe('images for stories without a usable page', () => {
  let paper: Uint8Array
  let slide: Uint8Array
  const server = createServer((request, response) => {
    if (request.url === '/paper.pdf' || request.url === '/pdf/2508.06471') {
      response.writeHead(200, { 'Content-Type': 'application/pdf' }).end(paper)
    } else if (request.url === '/slide.pdf') {
      response.end(slide)
    } else {
      response.writeHead(403).end('Forbidden')
    }
  })

  beforeAll(async () => {
    const browser = await launchBrowser()
    const page = await browser.newPage()
    const nextPage = '<div style="break-before: page">'
    await page.setContent(
      `<h1>Paper</h1><p>${TEXT}</p>${nextPage}&nbsp;</div>${nextPage}<p>${TEXT}</p></div>`,
    )
    paper = await page.pdf({ format: 'A4' })
    await page.setContent(`<h1>Slide</h1><p>${TEXT}</p>`)
    slide = await page.pdf({ width: 1280, height: 720 })
    await browser.close()
    server.listen(PORT)
  })
  afterAll(async () => {
    server.close()
    const files = await fs.readdir(CACHE_DIR)
    await Promise.all(
      files
        .filter(file => file.includes('spec-fallback'))
        .map(file => fs.rm(path.resolve(CACHE_DIR, file))),
    )
  })

  const capture = async (params: { html: null | string; url: null | string }) => {
    const storyId = `spec-fallback-${Date.now()}`
    const images = await captureStoryImages([
      { ...params, source: 'example.com', storyId, title: 'Title' },
    ])
    return images.get(storyId)
  }

  it('makes a page from the text of a text post', async () => {
    expect(await capture({ html: TEXT, url: null })).toMatchObject({ kind: 'page' })
  })

  it('makes a page from the article text when the site blocks the capture', async () => {
    const html = `<html><body><article><p>${TEXT}</p></article></body></html>`
    const image = await capture({ html, url: `http://localhost:${PORT}/blocked` })
    expect(image).toMatchObject({ kind: 'page' })
  })

  it.each(['paper.pdf', 'pdf/2508.06471'])(
    'stacks the pages of the PDF at /%s without the blank page',
    async file => {
      const image = await capture({ html: null, url: `http://localhost:${PORT}/${file}` })
      expect(image?.kind).toBe('page')
      // An A4 page is 1.41 times as high as it is wide
      expect((image?.panelHeight ?? 0) / PANEL_WIDTH).toBeCloseTo(2 * 1.41, 1)
    },
  )

  it('shows a PDF with one slide as a picture', async () => {
    const image = await capture({ html: null, url: `http://localhost:${PORT}/slide.pdf` })
    expect(image?.kind).toBe('picture')
  })

  it('gives no image when the site blocks us and there is no text', async () => {
    expect(await capture({ html: null, url: `http://localhost:${PORT}/blocked` })).toBeUndefined()
  })
})
