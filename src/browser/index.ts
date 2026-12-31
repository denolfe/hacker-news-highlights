/**
 * Shared Puppeteer browser configuration with stealth and adblocker plugins.
 * Used by both screenshot capture and content fetching.
 */
import type { Browser, Page } from 'puppeteer'
import type { PuppeteerExtra } from 'puppeteer-extra'

import { VIEWPORT_HEIGHT, VIEWPORT_WIDTH } from '@/video/constants.js'
import { createRequire } from 'module'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

// puppeteer-extra has CJS/ESM interop issues - use createRequire for CJS modules
const require = createRequire(import.meta.url)
const puppeteerExtra = require('puppeteer-extra') as PuppeteerExtra
const StealthPlugin = require('puppeteer-extra-plugin-stealth')
const AdblockerPlugin = require('puppeteer-extra-plugin-adblocker').default

// Enable stealth mode to bypass bot detection
const stealth = StealthPlugin()
// For inline frames it returns the main window, so scripts that style the frame restyle the page
stealth.enabledEvasions.delete('iframe.contentWindow')
puppeteerExtra.use(stealth)

// Enable adblocker - blocks ads/trackers and hides empty ad containers
puppeteerExtra.use(
  AdblockerPlugin({
    blockTrackers: true,
    blockTrackersAndAnnoyances: true,
  }),
)

/** Browser launch args for enhanced anti-detection */
const BROWSER_ARGS = [
  '--no-sandbox', // Required for CI (GitHub Actions disables unprivileged user namespaces)
  '--disable-setuid-sandbox',
  '--disable-blink-features=AutomationControlled',
  '--disable-features=IsolateOrigins,site-per-process',
  '--disable-infobars',
  '--disable-notifications',
  '--disable-popup-blocking',
  '--disable-default-apps',
  '--disable-extensions',
  '--disable-translate',
  '--disable-sync',
  '--disable-background-networking',
  '--disable-client-side-phishing-detection',
  '--disable-component-update',
  '--disable-hang-monitor',
  '--disable-prompt-on-repost',
  '--disable-domain-reliability',
  '--disable-renderer-backgrounding',
  '--disable-background-timer-throttling',
  '--disable-backgrounding-occluded-windows',
  '--disable-breakpad',
  '--disable-component-extensions-with-background-pages',
  '--disable-ipc-flooding-protection',
  '--disable-back-forward-cache',
  '--disable-partial-raster',
  '--disable-skia-runtime-opts',
  '--disable-smooth-scrolling',
  '--disable-features=site-per-process,TranslateUI,BlinkGenPropertyTrees',
  '--enable-features=NetworkService,NetworkServiceInProcess',
]

/**
 * Starts a browser with its own profile. The plugins remember only the profile of the newest
 * browser, so without this, a browser that closes deletes the profile of one that still runs.
 */
export async function launchBrowser(): Promise<Browser> {
  const userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'hn-highlights-browser-'))
  try {
    const browser = await puppeteerExtra.launch({
      headless: true,
      args: BROWSER_ARGS,
      userDataDir,
    })
    browser.process()?.once('exit', () => void deleteProfile(userDataDir))
    return browser
  } catch (error) {
    await deleteProfile(userDataDir)
    throw error
  }
}

/** A folder that stays behind does no harm. */
async function deleteProfile(userDataDir: string): Promise<void> {
  await fs.rm(userDataDir, { force: true, maxRetries: 5, recursive: true }).catch(() => undefined)
}

export async function createPage(browser: Browser): Promise<Page> {
  const page = await browser.newPage()
  await page.setViewport({ width: VIEWPORT_WIDTH, height: VIEWPORT_HEIGHT })
  return page
}

export type { Browser, Page }
export { puppeteerExtra }
