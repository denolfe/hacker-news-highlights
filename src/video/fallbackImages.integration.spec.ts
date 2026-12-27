import { CACHE_DIR } from '@/constants.js'
import { launchBrowser } from '@/browser/index.js'
import fs from 'node:fs/promises'
import { createServer } from 'node:http'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { captureStoryImages } from './screenshots.js'

const TEXT = 'A sentence with real content. '.repeat(40)
const PORT = 8932

describe('images for stories without a usable page', () => {
  let pdf: Uint8Array
  const server = createServer((request, response) => {
    if (request.url === '/paper.pdf') {
      response.end(pdf)
    } else {
      response.writeHead(403).end('Forbidden')
    }
  })

  beforeAll(async () => {
    const browser = await launchBrowser()
    const page = await browser.newPage()
    await page.setContent(`<h1>Paper</h1><p>${TEXT}</p>`)
    pdf = await page.pdf({ format: 'A4' })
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

  it('shows the first page of a PDF', async () => {
    const image = await capture({ html: null, url: `http://localhost:${PORT}/paper.pdf` })
    expect(image?.kind).toBe('page')
    // A4 is 1.41 times as high as it is wide
    expect((image?.panelHeight ?? 0) / 1230).toBeCloseTo(1.41, 1)
  })

  it('gives no image when the site blocks us and there is no text', async () => {
    expect(await capture({ html: null, url: `http://localhost:${PORT}/blocked` })).toBeUndefined()
  })
})
