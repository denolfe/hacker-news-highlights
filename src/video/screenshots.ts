import type { Page } from 'puppeteer'

import { loadUsablePage } from '@/browser/fetchContent.js'
import { launchBrowser } from '@/browser/index.js'
import { toRawGitHubUrl } from '@/hn/fetchPdfText.js'
import { getOrComputeFile } from '@/utils/cache.js'
import { log } from '@/utils/log.js'
import { execFile } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import { PDFParse } from 'pdf-parse'

import type { StoryImage } from './types.js'

import { isBlankImage } from './blankImage.js'
import {
  MAX_PAGE_HEIGHT,
  PAGE_HEIGHT,
  PAGE_WIDTH,
  PANEL_WIDTH,
  VIEWPORT_HEIGHT,
} from './constants.js'
import { getDomainHandler } from './domain-handlers/index.js'
import { hideConsentBanners, hideDistractions } from './pageCleanup.js'
import { buildStoryPage } from './storyPage.js'

type CaptureTarget = {
  /** The page or text post that the summary was made from */
  html: null | string
  source: string
  storyId: string
  title: string
  url: null | string
}

type CaptureKind = 'page' | 'pdf' | 'picture' | 'text'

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

/** Lists the kinds of image to try for a story, best first. */
export function planCaptures(url: null | string): CaptureKind[] {
  // The page of a text post is its HN thread, which repeats the title and shows unchecked comments
  if (!url) {
    return ['text']
  }
  if (getDomainHandler(url)) {
    return ['picture']
  }
  // Text extracted from a PDF has no paragraphs, so it does not make a readable page
  return /\.pdf$/i.test(new URL(url).pathname) ? ['pdf'] : ['page', 'text']
}

async function captureStoryImage(target: CaptureTarget): Promise<null | StoryImage> {
  for (const kind of planCaptures(target.url)) {
    try {
      const filepath = await captureKind({ kind, target })
      if (filepath) {
        return await describeImage({ filepath, kind })
      }
    } catch (error) {
      log.warning(
        `[SCREENSHOT] No ${kind} image for ${target.url ?? target.title}: ${String(error)}`,
      )
    }
  }
  return null
}

/** Returns the path of the image, or null when the story has nothing to show for this kind. */
async function captureKind(params: {
  kind: CaptureKind
  target: CaptureTarget
}): Promise<null | string> {
  const { kind, target } = params
  const { html, source, storyId, title, url } = target
  if (kind === 'text') {
    const page = html && buildStoryPage({ html, source, title })
    return page ? captureStoryText({ page, storyId }) : null
  }
  if (!url) {
    return null
  }
  if (kind === 'pdf') {
    return capturePdf({ storyId, url })
  }
  return kind === 'page'
    ? captureScreenshot({ storyId, url })
    : ((await getDomainHandler(url)?.handle({ storyId, title, url })) ?? null)
}

async function describeImage(params: { filepath: string; kind: CaptureKind }): Promise<StoryImage> {
  const { filepath, kind } = params
  const { width, height } = readPngSize(await fs.readFile(filepath))
  const panelHeight = Math.round((height / width) * PANEL_WIDTH)
  // A landscape PDF page, such as a slide, is too low to fill the panel
  const isPicture = kind === 'picture' || panelHeight < VIEWPORT_HEIGHT
  return {
    file: path.basename(filepath),
    backdropFile: path.basename(await createBackdrop(filepath)),
    kind: isPicture ? 'picture' : 'page',
    panelHeight,
  }
}

/** Captures the top of a page as one tall image. */
export async function captureScreenshot(params: { url: string; storyId: string }): Promise<string> {
  const { url, storyId } = params
  return captureTallImage({
    filename: `screenshot-${storyId}.png`,
    openPage: async page => {
      log.info(`[SCREENSHOT] Capturing: ${url}`)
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
      return height
    },
  })
}

/** The name differs from a page capture, so that a later run tries the real page again. */
async function captureStoryText(params: { page: string; storyId: string }): Promise<string> {
  return captureTallImage({
    filename: `screenshot-text-${params.storyId}.png`,
    openPage: async page => {
      await page.setContent(params.page, { waitUntil: 'load', timeout: 15000 })
      await page.evaluate(() => document.fonts.ready.then(() => undefined))
      return loadLazyContent(page)
    },
  })
}

/** Renders the first page of a PDF. */
async function capturePdf(params: { storyId: string; url: string }): Promise<string> {
  const { storyId, url } = params
  return getOrComputeFile(`screenshot-pdf-${storyId}.png`, async filepath => {
    log.info(`[SCREENSHOT] Rendering PDF: ${url}`)
    const response = await fetch(toRawGitHubUrl(url), { signal: AbortSignal.timeout(60_000) })
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }
    const parser = new PDFParse({ data: Buffer.from(await response.arrayBuffer()) })
    try {
      const { pages } = await parser.getScreenshot({
        desiredWidth: PANEL_WIDTH,
        imageDataUrl: false,
        partial: [1],
      })
      await fs.writeFile(filepath, pages[0].data)
    } finally {
      await parser.destroy()
    }
    await rejectBlankImage(filepath)
  })
}

/** @param params.openPage - Loads the content and returns the height to capture */
async function captureTallImage(params: {
  filename: string
  openPage: (page: Page) => Promise<number>
}): Promise<string> {
  const { filename, openPage } = params
  return getOrComputeFile(filename, async filepath => {
    const browser = await launchBrowser()
    try {
      const page = await browser.newPage()
      await page.setViewport({
        width: PAGE_WIDTH,
        height: PAGE_HEIGHT,
        deviceScaleFactor: PANEL_WIDTH / PAGE_WIDTH,
      })
      const height = await openPage(page)
      await page.screenshot({
        path: filepath,
        type: 'png',
        clip: { x: 0, y: 0, width: PAGE_WIDTH, height },
      })
      await rejectBlankImage(filepath)
      log.info(`[SCREENSHOT] Saved: ${filename}`)
    } finally {
      await browser.close()
    }
  })
}

/** Deletes a blank image, so that the cache does not keep it. */
async function rejectBlankImage(filepath: string): Promise<void> {
  if (await isBlankImage(filepath)) {
    await fs.rm(filepath)
    throw new Error('The captured page is blank')
  }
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
async function createBackdrop(filepath: string): Promise<string> {
  const filename = path.basename(filepath).replace('screenshot-', 'screenshot-backdrop-')
  return getOrComputeFile(filename, async outputPath => {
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
