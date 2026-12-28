import type { Page } from 'puppeteer'

import { log } from '@/utils/log.js'

/** Hides popups and ads. */
export async function hideDistractions(page: Page): Promise<void> {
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

/**
 * Hides cookie banners that no CSS rule knows: small floating boxes that mention cookies or
 * privacy and have a button to accept or refuse. Also hides the dark layer behind them.
 */
export async function hideConsentBanners(page: Page): Promise<void> {
  const hiddenCount = await page.evaluate(
    ({ buttonPattern, maxLength, textPattern }) => {
      // No named functions here: tsx wraps them in a helper that does not exist in the browser
      const elements = [...document.querySelectorAll('*')]
      // The list grows while it is read, to include elements inside nested shadow roots
      for (const element of elements) {
        elements.push(...(element.shadowRoot?.querySelectorAll('*') ?? []))
      }
      const floating = elements.filter(
        element =>
          element instanceof HTMLElement &&
          ['fixed', 'sticky'].includes(window.getComputedStyle(element).position),
      )

      let count = 0
      for (const element of floating) {
        if (!(element instanceof HTMLElement) || element.querySelector('article, main, h1')) {
          continue
        }
        const text = element.innerText
        if (text.length > maxLength || !new RegExp(textPattern, 'i').test(text)) {
          continue
        }
        const buttons = [...element.querySelectorAll('button, [role="button"], a, input')]
        const hasConsentButton = buttons.some(button =>
          new RegExp(buttonPattern, 'i').test(
            button instanceof HTMLInputElement ? button.value : (button.textContent ?? ''),
          ),
        )
        if (hasConsentButton) {
          element.style.setProperty('display', 'none', 'important')
          count++
        }
      }

      for (const element of count > 0 ? floating : []) {
        const { height, width } = element.getBoundingClientRect()
        const coversScreen = width >= window.innerWidth && height >= window.innerHeight
        const isEmpty = !element.textContent?.trim() && !element.querySelector('img, video, canvas')
        if (element instanceof HTMLElement && coversScreen && isEmpty) {
          element.style.setProperty('display', 'none', 'important')
        }
      }
      return count
    },
    {
      buttonPattern: CONSENT_BUTTON_PATTERN,
      maxLength: MAX_BANNER_LENGTH,
      textPattern: CONSENT_TEXT_PATTERN,
    },
  )
  if (hiddenCount > 0) {
    log.info(`[SCREENSHOT] Hid ${hiddenCount} consent banner(s)`)
  }
}

const CONSENT_TEXT_PATTERN = 'cookie|consent|privacy|gdpr|datenschutz'
const CONSENT_BUTTON_PATTERN =
  '\\b(accept|agree|allow|reject|decline|deny|got it|i understand|akzeptieren|ablehnen|zustimmen|accepter|refuser|aceptar|rechazar|accetta|rifiuta|accepteren|weigeren)\\b|^\\s*ok(ay)?\\s*$'
/** Longer texts are page content, in characters */
const MAX_BANNER_LENGTH = 2000

/**
 * CSS to hide UI elements not covered by adblocker (consent popups, modals, ad containers).
 * Excludes the page itself, because sites put feature names such as `cssgradients` on `<html>`.
 */
const HIDE_ELEMENTS_CSS = `
  :is(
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
  [class*="cookie-popup"],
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
  [id^="bordeaux-"]
  ):not(html, body) {
    display: none !important;
  }
`
