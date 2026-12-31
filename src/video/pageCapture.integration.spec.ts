import { CACHE_DIR } from '@/constants.js'
import fs from 'node:fs/promises'
import { createServer } from 'node:http'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { captureStoryImages } from './screenshots.js'

const PORT = 8933
const TEXT = `<p>${'Article text that the reader wants to see. '.repeat(5)}</p>`.repeat(50)
const WHITE_LAYER = 'position:fixed;left:0;width:100%;background:#fff;z-index:9'

/** Pages that look mostly empty unless the capture handles what they do */
const PAGES: Record<string, string> = {
  'a first section that fills the window': `<div style="height:100vh"></div>${TEXT}`,
  'a popup that opens when the window grows': `${TEXT}<script>
    addEventListener('resize', () => {
      if (innerHeight > 1000) document.body.insertAdjacentHTML('beforeend',
        '<div style="${WHITE_LAYER};top:0;height:2600px">Subscribe</div>')
    })</script>`,
  'a closed panel below the window': `${TEXT}<div style="${WHITE_LAYER};top:100%;height:1880px"></div>`,
  'a curtain that moves with the page width': `<style>
      #curtain { position: absolute; top: 0; left: 0; width: 820px; height: 2600px; background: #fff }
      @media (min-width: 768px) { #curtain { left: -820px; transition: left 1s ease-in } }
    </style>${TEXT}<div id="curtain"></div>`,
}
const paths = Object.keys(PAGES)

describe('page capture', () => {
  const server = createServer((request, response) => {
    const body =
      PAGES[paths[Number(request.url?.slice(1))]] ??
      (request.url === '/empty'
        ? `<div style="height:600px;overflow:hidden">${TEXT}</div><div style="height:2000px"></div>`
        : `${TEXT}<div style="position:absolute;${WHITE_LAYER.replace('position:fixed;', '')};top:0;height:500px"></div>`)
    response.writeHead(200, { 'Content-Type': 'text/html' }).end(`<!doctype html>${body}`)
  })

  beforeAll(() => {
    server.listen(PORT)
  })
  afterAll(async () => {
    server.close()
    const files = await fs.readdir(CACHE_DIR)
    await Promise.all(
      files
        .filter(file => file.includes('spec-page'))
        .map(file => fs.rm(path.resolve(CACHE_DIR, file))),
    )
  })

  const capture = async (urlPath: string) => {
    const storyId = `spec-page-${urlPath}-${Date.now()}`
    const url = `http://localhost:${PORT}/${urlPath}`
    const images = await captureStoryImages([
      { html: null, source: 'example.com', storyId, title: 'Title', url },
    ])
    return images.get(storyId)
  }

  it.concurrent.each(paths)('shows the text of a page with %s', async name => {
    expect(await capture(String(paths.indexOf(name)))).toMatchObject({ kind: 'page' })
  })

  it.concurrent.each(['empty', 'covered'])('rejects a page that stays %s', async urlPath => {
    expect(await capture(urlPath)).toBeUndefined()
  })
})
