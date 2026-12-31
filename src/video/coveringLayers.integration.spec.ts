import type { Browser, Page } from '@/browser/index.js'

import { launchBrowser } from '@/browser/index.js'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  findCoveredText,
  hideCoveringLayers,
  openShadowRoots,
  settleLayout,
} from './coveringLayers.js'

const ARTICLE = `<div id="text">${'<p>Article text that the reader wants to see.</p>'.repeat(20)}</div>`
const BOX = 'top:50px;left:50px;width:400px;height:300px;background:#fff'

describe('covering layers', () => {
  let browser: Browser
  let page: Page

  beforeAll(async () => {
    browser = await launchBrowser()
  })
  beforeEach(async () => {
    page = await browser.newPage()
    await page.setViewport({ width: 820, height: 720 })
    await openShadowRoots(page)
    await page.goto('about:blank')
  })
  afterAll(async () => {
    await browser.close()
  })

  const isVisible = async (selector: string) =>
    page.$eval(selector, element => element.getClientRects().length > 0)

  describe('hideCoveringLayers', () => {
    it.each([
      ['a fixed box', `<div id="x" style="position:fixed;${BOX}">Subscribe</div>`],
      [
        'a box inside a fixed container',
        `<div id="x" style="position:fixed;inset:0"><div style="position:absolute;${BOX}">Subscribe</div></div>`,
      ],
      [
        'an absolute dialog',
        `<div id="x" role="dialog" style="position:absolute;${BOX}">Subscribe</div>`,
      ],
      [
        'a layer that ignores the mouse',
        `<div id="x" style="position:fixed;inset:0;background:#0008;pointer-events:none"></div>`,
      ],
      ['a frame', `<iframe id="x" srcdoc="Subscribe" style="position:fixed;${BOX}"></iframe>`],
      ['a modal', `<dialog id="x">Subscribe</dialog><script>x.showModal()</script>`],
      [
        'a popover',
        `<div id="x" popover style="width:700px">Subscribe</div><script>x.showPopover()</script>`,
      ],
    ])('hides %s', async (_, popup) => {
      await page.setContent(`${ARTICLE}${popup}`)
      const { hidden } = await hideCoveringLayers(page)
      expect(await isVisible('#x')).toBe(false)
      expect(await isVisible('#text')).toBe(true)
      expect(hidden).toHaveLength(1)
    })

    it('hides a box in a closed shadow root', async () => {
      await page.setContent(`${ARTICLE}<div id="host"></div><script>
        host.attachShadow({ mode: 'closed' }).innerHTML =
          '<div id="x" style="position:fixed;${BOX}">Subscribe</div>'
      </script>`)
      await hideCoveringLayers(page)
      expect(await isVisible('#host >>> #x')).toBe(false)
    })

    it('hides a box over a page that the site made inert', async () => {
      await page.setContent(
        `<div inert>${ARTICLE}</div><div id="x" style="position:fixed;${BOX}">Subscribe</div>`,
      )
      await hideCoveringLayers(page)
      expect(await isVisible('#x')).toBe(false)
    })

    it('hides a box over a picture', async () => {
      await page.setContent(`<canvas width="700" height="600" style="background:#08f"></canvas>${ARTICLE}
        <div id="x" style="position:fixed;${BOX}">Subscribe</div>`)
      await hideCoveringLayers(page)
      expect(await isVisible('#x')).toBe(false)
    })

    it('lets the page scroll after it hides a popup', async () => {
      await page.setContent(`<style>html, body { height: 100%; overflow: hidden }</style>
        ${ARTICLE.repeat(5)}<div style="position:fixed;${BOX}">Subscribe</div>`)
      expect(await hideCoveringLayers(page)).toMatchObject({ isUnlocked: true })
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(2000)
    })

    it('describes the layer on one line without backticks', async () => {
      await page.setContent(
        `${ARTICLE}<div class="promo big" style="position:fixed;${BOX}"><p>Join \`us\`</p><p>Now</p></div>`,
      )
      expect((await hideCoveringLayers(page)).hidden).toEqual([`div.promo.big "Join us Now"`])
    })

    it.each([
      [
        'a header at the top',
        `<header id="x" style="position:fixed;top:0;left:0;right:0;height:40px;background:#eee">Site</header>`,
      ],
      [
        'a menu beside the text',
        `<nav id="x" style="position:fixed;top:0;right:0;width:200px;height:300px;background:#eee">Menu</nav>
         <style>#text { width: 500px }</style>`,
      ],
      [
        'a transparent layer',
        `<div id="x" style="position:fixed;inset:0;background:rgb(0 0 0 / 0.05)"></div>`,
      ],
    ])('keeps %s', async (_, layer) => {
      await page.setContent(`${ARTICLE}${layer}`)
      expect(await hideCoveringLayers(page)).toEqual({ hidden: [], isUnlocked: false })
      expect(await isVisible('#x')).toBe(true)
    })

    it('keeps a dialog that holds the page', async () => {
      await page.setContent(`<p>Some text behind the page</p>
        <div id="x" role="dialog" style="position:fixed;inset:0;background:#fff">${ARTICLE}</div>`)
      await hideCoveringLayers(page)
      expect(await isVisible('#text')).toBe(true)
    })
  })

  describe('findCoveredText', () => {
    it('finds nothing on a clean page', async () => {
      await page.setContent(ARTICLE)
      expect(await findCoveredText(page)).toEqual({ hasModal: false, lineCount: 0 })
    })

    it('counts the lines under a box that is not a known kind of layer', async () => {
      await page.setContent(`${ARTICLE}<div style="position:absolute;${BOX}">Subscribe</div>`)
      expect((await findCoveredText(page)).lineCount).toBeGreaterThanOrEqual(5)
    })

    it('finds a modal that is still open', async () => {
      await page.setContent(`<dialog id="x">${ARTICLE}</dialog><script>x.showModal()</script>`)
      expect(await findCoveredText(page)).toMatchObject({ hasModal: true })
    })
  })

  describe('settleLayout', () => {
    it('hides a layer that waits below the window, and keeps the others', async () => {
      await page.setContent(`${ARTICLE}
        <div id="below" style="position:fixed;top:100%;height:400px;width:100%">Player</div>
        <div id="inside" style="position:fixed;bottom:0">Bar</div>`)
      await settleLayout(page)
      expect(await isVisible('#below')).toBe(false)
      expect(await isVisible('#inside')).toBe(true)
    })

    it('turns off transitions on a page that blocks added styles', async () => {
      await page.setContent(`<meta http-equiv="Content-Security-Policy" content="style-src 'none'">
        ${ARTICLE}`)
      await page.$eval('#text', element => {
        if (element instanceof HTMLElement) {
          element.style.transition = 'margin 10s'
        }
      })
      await settleLayout(page)
      expect(await page.$eval('#text', text => getComputedStyle(text).transitionProperty)).toBe(
        'none',
      )
    })
  })
})
