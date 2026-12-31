import type { Browser } from 'puppeteer'

import { existsSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'

import { launchBrowser } from './index.js'

const getProfileDir = (browser: Browser) =>
  browser
    .process()
    ?.spawnargs.find(arg => arg.startsWith('--user-data-dir='))
    ?.split('=')[1] ?? ''

describe('launchBrowser', () => {
  let browsers: Browser[] = []

  afterEach(async () => {
    await Promise.all(browsers.map(browser => browser.close()))
    browsers = []
  })

  it('deletes only the profile of the browser that closes', async () => {
    const closing = await launchBrowser()
    browsers = [await launchBrowser()]
    await closing.close()
    await expect.poll(() => existsSync(getProfileDir(closing))).toBe(false)
    expect(existsSync(getProfileDir(browsers[0]))).toBe(true)
  })

  it('keeps the page unchanged when a script measures text in an inline frame', async () => {
    browsers = [await launchBrowser()]
    const page = await browsers[0].newPage()
    await page.setContent(`<body><p>Text</p><script>
      const frame = document.createElement('iframe')
      frame.srcdoc = '<p>Measure</p>'
      frame.onload = () => {
        frame.contentWindow.document.body.style.width = '4000px'
        document.documentElement.dataset.done = 'yes'
      }
      document.body.append(frame)
    </script></body>`)
    await page.waitForSelector('html[data-done]')
    expect(await page.$eval('body', body => body.style.width)).toBe('')
  })
})
