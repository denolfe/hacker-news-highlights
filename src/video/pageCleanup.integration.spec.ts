import type { Browser, Page } from '@/browser/index.js'

import { launchBrowser } from '@/browser/index.js'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { hideConsentBanners, hideDistractions } from './pageCleanup.js'

const ARTICLE = `<article id="article"><h1>Headline</h1><p>${'Real text. '.repeat(50)}</p></article>`
const COOKIE_TEXT = 'We use cookies to improve your experience.'

describe('page cleanup', () => {
  let browser: Browser
  let page: Page

  beforeAll(async () => {
    browser = await launchBrowser()
  })
  beforeEach(async () => {
    page = await browser.newPage()
  })
  afterAll(async () => {
    await browser.close()
  })

  const isVisible = async (selector: string) =>
    page.$eval(selector, element => element.getClientRects().length > 0)

  it('keeps a page whose html element has feature names in its class', async () => {
    await page.setContent(`<html class="cssgradients"><body>${ARTICLE}</body></html>`)
    await hideDistractions(page)
    expect(await isVisible('#article')).toBe(true)
  })

  it.each([
    ['fixed', `<button>Accept all</button>`],
    ['sticky', `<a href="#" role="button">Got it</a>`],
    ['fixed', `<input type="submit" value="I agree">`],
    ['fixed', `<button>Alle akzeptieren</button>`],
  ])('hides an unknown %s cookie banner with %s', async (position, button) => {
    await page.setContent(
      `${ARTICLE}<div id="x1" style="position:${position};bottom:0"><p>${COOKIE_TEXT}</p>${button}</div>`,
    )
    await hideConsentBanners(page)
    expect(await isVisible('#x1')).toBe(false)
    expect(await isVisible('#article')).toBe(true)
  })

  it('hides a banner inside a shadow root', async () => {
    await page.setContent(`${ARTICLE}<x-consent id="host"></x-consent>`)
    await page.$eval(
      '#host',
      (host, text) => {
        host.attachShadow({ mode: 'open' }).innerHTML =
          `<div style="position:fixed;bottom:0">${text}<button>Accept</button></div><p>Page</p>`
      },
      COOKIE_TEXT,
    )
    await hideConsentBanners(page)
    expect(await isVisible('#host >>> div')).toBe(false)
    expect(await isVisible('#host >>> p')).toBe(true)
  })

  it('hides the dark layer behind a banner', async () => {
    await page.setContent(
      `${ARTICLE}<div id="dim" style="position:fixed;inset:0;background:#0008"></div>
       <div style="position:fixed;bottom:0">${COOKIE_TEXT}<button>Accept</button></div>`,
    )
    await hideConsentBanners(page)
    expect(await isVisible('#dim')).toBe(false)
  })

  it.each([
    ['a header', `<a href="/cookies">Cookie recipes</a><button>Menu</button>`],
    ['a sidebar', `<a href="/legal">Cookie policy</a><button>Settings</button>`],
    ['an app shell', `${ARTICLE}<p>${COOKIE_TEXT}</p><button>Accept</button>`],
  ])('keeps %s that mentions cookies', async (_, content) => {
    await page.setContent(`${ARTICLE}<div id="keep" style="position:fixed;top:0">${content}</div>`)
    await hideConsentBanners(page)
    expect(await isVisible('#keep')).toBe(true)
  })

  it('keeps cookie text that is part of the page flow', async () => {
    await page.setContent(`<div id="keep"><p>${COOKIE_TEXT}</p><button>Accept</button></div>`)
    await hideConsentBanners(page)
    expect(await isVisible('#keep')).toBe(true)
  })
})
