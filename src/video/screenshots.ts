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

import { MAX_PAGE_HEIGHT, PAGE_HEIGHT, PAGE_WIDTH, PANEL_WIDTH } from './constants.js'
import { getDomainHandler } from './domain-handlers/index.js'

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
      await page.screenshot({
        path: filepath,
        type: 'png',
        clip: { x: 0, y: 0, width: PAGE_WIDTH, height },
      })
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

/** Hides popups and ads. */
async function hideDistractions(page: Page): Promise<void> {
  // Try to inject CSS to hide popups/ads, continue without if CSP blocks it
  try {
    await page.addStyleTag({ content: HIDE_ELEMENTS_CSS })
  } catch {
    log.warning(`[SCREENSHOT] Could not inject CSS (CSP?), continuing without`)
  }

  // Collapse empty ad placeholder containers (have min-height but no content)
  // Also hide Usercentrics custom elements (uc-* tags with shadow DOM)
  // And remove gradient overlays used by paywalls
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('*')) {
      const tagName = el.tagName.toLowerCase()
      // Hide Usercentrics custom elements (uc-layer, uc-layer2, etc.)
      if (tagName.startsWith('uc-')) {
        ;(el as HTMLElement).style.display = 'none'
        continue
      }

      const style = window.getComputedStyle(el)

      // Hide overlay-positioned elements with gradient backgrounds (paywall fade overlays)
      // Only target fixed/absolute positioned elements to avoid hiding legitimate gradients
      const bg = style.backgroundImage || ''
      const position = style.position
      const isOverlay = position === 'fixed' || position === 'absolute'
      if (bg.includes('linear-gradient') && isOverlay) {
        ;(el as HTMLElement).style.display = 'none'
        continue
      }

      // Collapse empty divs with min-height (ad placeholders)
      if (tagName === 'div') {
        const minH = parseInt(style.minHeight) || 0
        const text = el.textContent?.trim() || ''
        if (minH > 100 && text.length < 50) {
          ;(el as HTMLElement).style.minHeight = '0'
          ;(el as HTMLElement).style.height = 'auto'
        }
      }
    }
  })
}

/** CSS to hide UI elements not covered by adblocker (consent popups, modals, ad containers) */
const HIDE_ELEMENTS_CSS = `
  /* X/Twitter */
  [data-testid="BottomBar"],
  [data-testid="sidebarColumn"],
  [data-testid="sheetDialog"],

  /* Common consent platforms */
  #onetrust-consent-sdk,
  #onetrust-banner-sdk,
  .qc-cmp2-container,
  #CybotCookiebotDialog,
  .truste_overlay,
  .truste_box_overlay,
  .osano-cm-window,
  #didomi-host,
  .cc-window,
  #sp_message_container,
  /* CookieYes (cky-*) */
  [class^="cky-"],
  [class*=" cky-"],
  [id^="cky-"],
  /* Usercentrics (uc-*) */
  #usercentrics-root,
  [class^="uc-"],
  [class*=" uc-"],
  /* Termly */
  [class^="termly-"],
  [id^="termly-"],
  /* iubenda */
  #iubenda-cs-banner,
  [class^="iubenda-"],
  /* Klaro */
  .klaro,
  #klaro,
  /* Complianz (cmplz-*) */
  [class^="cmplz-"],
  [id^="cmplz-"],
  /* Cookie Notice */
  #cookie-notice,
  [class^="cookie-notice"],
  /* Borlabs Cookie */
  .BorlabsCookie,
  #BorlabsCookieBox,
  /* Axeptio */
  [id^="axeptio_"],
  [class^="axeptio-"],
  /* Cookie Script */
  [id^="cookiescript_"],
  [class^="cookiescript_"],
  /* Consentmanager.net */
  #cmpbox,
  [class^="cmpbox"],
  /* LiveRamp/Evidon */
  [class^="evidon-"],
  [id^="evidon-"],
  /* Generic GDPR patterns */
  [class^="gdpr-"],
  [id^="gdpr-"],
  /* Modality (latimes.com legal popup) */
  modality-custom-element,
  [id^="modality-"],
  [class*="cookie-banner"],
  [class*="cookie-consent"],
  [id*="cookie-banner"],
  [id*="cookie-consent"],

  /* Generic modal/dialog patterns - dialog and its overlay parent */
  [role="dialog"][aria-modal="true"],
  div[aria-hidden="true"]:has([role="dialog"]),

  /* NYTimes login/registration modal */
  #gateway-content,
  [data-testid="inline-message"],
  [class*="gate-"],
  [class*="Gateway"],
  [data-testid="paywall"],
  [data-testid="registration-wall"],
  /* NYTimes modal backdrop and gradient fade */
  [class*="Backdrop"],
  [class*="Overlay"]:has([role="dialog"]),
  [class*="gradient" i],
  [class*="Gradient"],
  [class*="truncate-content" i],

  /* Newsletter/subscription popups */
  [data-testid="newsletter-popup"],
  .newsletter-popup,
  .subscribe-popup,

  /* Ad container placeholders (adblocker blocks content, CSS hides empty containers) */
  [class*="ad-container"],
  [class*="ad-slot"],
  [class*="ad-wrapper"],
  [class*="ad-banner"],
  [class*="advert-"],
  [id*="google_ads"],
  [id*="div-gpt-ad"],
  .adsbygoogle,
  .dfp-leaderboard-container,
  [id^="bordeaux-"] {
    display: none !important;
  }
`
