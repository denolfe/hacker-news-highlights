import type { Page } from 'puppeteer'

import { loadUsablePage } from '@/browser/fetchContent.js'
import { launchBrowser } from '@/browser/index.js'
import { getOrComputeFile } from '@/utils/cache.js'
import { log } from '@/utils/log.js'
import { execFile } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'

import type { StoryImage } from './types.js'

import { isBlankImage } from './blankImage.js'
import { MAX_PAGE_HEIGHT, PAGE_HEIGHT, PAGE_WIDTH, PANEL_WIDTH } from './constants.js'
import { getDomainHandler } from './domain-handlers/index.js'
import { hideConsentBanners, hideDistractions } from './pageCleanup.js'

type CaptureTarget = { url: null | string; storyId: string; title: string }

const execFileAsync = promisify(execFile)

/** Pages load at the same time to save time; more would slow down each load */
const CONCURRENT_CAPTURES = 3

/** Captures an image for each story, keyed by story ID. Stories without a usable page are left out. */
export async function captureStoryImages(
  targets: CaptureTarget[],
): Promise<Map<string, StoryImage>> {
  const images = new Map<string, StoryImage>()
  for (let i = 0; i < targets.length; i += CONCURRENT_CAPTURES) {
    await Promise.all(
      targets.slice(i, i + CONCURRENT_CAPTURES).map(async target => {
        const image = await captureStoryImage(target)
        if (image) {
          images.set(target.storyId, image)
        }
      }),
    )
  }
  return images
}

async function captureStoryImage(target: CaptureTarget): Promise<null | StoryImage> {
  const { url, storyId, title } = target
  // The page of a text post is its HN thread, which repeats the title and shows unchecked comments
  if (!url) {
    return null
  }

  try {
    const handler = getDomainHandler(url)
    const filepath = handler
      ? await handler.handle({ url, storyId, title })
      : await captureScreenshot({ url, storyId })
    const { width, height } = readPngSize(await fs.readFile(filepath))
    return {
      file: path.basename(filepath),
      backdropFile: path.basename(await createBackdrop({ filepath, storyId })),
      kind: handler ? 'picture' : 'page',
      panelHeight: Math.round((height / width) * PANEL_WIDTH),
    }
  } catch (error) {
    log.warning(`[SCREENSHOT] No image for ${url}: ${String(error)}`)
    return null
  }
}

/** Captures the top of a page as one tall image. */
export async function captureScreenshot(params: { url: string; storyId: string }): Promise<string> {
  const { url, storyId } = params
  const filename = `screenshot-${storyId}.png`

  return getOrComputeFile(filename, async filepath => {
    log.info(`[SCREENSHOT] Capturing: ${url}`)

    const browser = await launchBrowser()
    try {
      const page = await browser.newPage()
      await page.setViewport({
        width: PAGE_WIDTH,
        height: PAGE_HEIGHT,
        deviceScaleFactor: PANEL_WIDTH / PAGE_WIDTH,
      })

      await loadUsablePage({ page, url })

      // Wait for article to render (JS-heavy sites)
      try {
        await page.waitForSelector('article', { timeout: 5000 })
      } catch {
        // No article element, continue anyway
      }

      await hideDistractions(page)
      const height = await loadLazyContent(page)
      // After the scroll, because some banners wait for the visitor to move
      await hideConsentBanners(page)
      await page.screenshot({
        path: filepath,
        type: 'png',
        clip: { x: 0, y: 0, width: PAGE_WIDTH, height },
      })
      if (await isBlankImage(filepath)) {
        await fs.rm(filepath)
        throw new Error('The captured page is blank')
      }
      log.info(`[SCREENSHOT] Saved: ${filename}`)
    } finally {
      await browser.close()
    }
  })
}

/** Scrolls through the part of the page to capture, and returns its height. */
async function loadLazyContent(page: Page): Promise<number> {
  const height = await page.evaluate(
    async ({ maxHeight, step }) => {
      // No named functions here: tsx wraps them in a helper that does not exist in the browser
      for (let y = 0; y < Math.min(document.documentElement.scrollHeight, maxHeight); y += step) {
        window.scrollTo({ top: y, behavior: 'instant' })
        await new Promise(resolve => setTimeout(resolve, 250))
      }
      window.scrollTo({ top: 0, behavior: 'instant' })
      return Math.min(document.documentElement.scrollHeight, maxHeight)
    },
    { maxHeight: MAX_PAGE_HEIGHT, step: PAGE_HEIGHT },
  )
  await new Promise(resolve => setTimeout(resolve, 500))
  return Math.max(height, PAGE_HEIGHT)
}

/** Blurring in ffmpeg once is much faster than a CSS blur on every frame. */
async function createBackdrop(params: { filepath: string; storyId: string }): Promise<string> {
  const { filepath, storyId } = params
  return getOrComputeFile(`screenshot-backdrop-${storyId}.png`, async outputPath => {
    const crop = "crop=iw:'min(ih,iw*9/16)':0:0"
    // Strong enough that a headline on the page cannot be read behind the title
    const blur = 'scale=192:108,gblur=sigma=14,scale=1920:1080:flags=bicubic'
    const args = ['-y', '-v', 'error', '-i', filepath, '-vf', `${crop},${blur}`]
    await execFileAsync('ffmpeg', [...args, '-frames:v', '1', outputPath])
  })
}

/** Reads the size from the PNG header. */
function readPngSize(png: Buffer): { height: number; width: number } {
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) }
}
