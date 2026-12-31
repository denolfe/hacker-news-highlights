/**
 * Finds what covers the content of a page by asking the browser which elements are painted above
 * each line of text. This works for popups that no list of names knows.
 */
import type { JSHandle, Page } from 'puppeteer'

type HitTester = ReturnType<typeof createHitTester>

/** Lets the other functions see popups in closed shadow roots. Call it before the page loads. */
export async function openShadowRoots(page: Page): Promise<void> {
  await page.evaluateOnNewDocument(() => {
    // eslint-disable-next-line @typescript-eslint/unbound-method -- called with its element below
    const attachShadow = Element.prototype.attachShadow
    Element.prototype.attachShadow = function (init) {
      return attachShadow.call(this, { ...init, mode: 'open' })
    }
  })
}

/**
 * Hides popups: floating layers that lie on text or pictures inside the window.
 * @returns A description of each hidden layer, and if the page can scroll because of the change
 */
export async function hideCoveringLayers(
  page: Page,
): Promise<{ hidden: string[]; isUnlocked: boolean }> {
  return withHitTester({ page, run: tester => page.evaluate(hideLayersInPage, tester) })
}

/** Counts the lines of text that something covers, whatever kind of element it is. */
export async function findCoveredText(
  page: Page,
): Promise<{ hasModal: boolean; lineCount: number }> {
  return withHitTester({ page, run: tester => page.evaluate(findCoveredTextInPage, tester) })
}

/**
 * Prepares the layout for a capture that is higher than the window. Such a capture shows closed
 * panels that wait below the window. It also resizes the page, which restarts transitions.
 */
export async function settleLayout(page: Page): Promise<void> {
  await withHitTester({
    page,
    run: tester =>
      page.evaluate(({ roots }) => {
        for (const root of roots) {
          // Content security policies do not block this kind of style sheet
          const sheet = new CSSStyleSheet()
          sheet.replaceSync('*, *::before, *::after { transition: none !important }')
          root.adoptedStyleSheets.push(sheet)
          for (const element of root.querySelectorAll<HTMLElement>('*')) {
            const { height, top, width } = element.getBoundingClientRect()
            const isBelowWindow = width > 0 && height > 0 && top >= window.innerHeight
            if (isBelowWindow && getComputedStyle(element).position === 'fixed') {
              element.style.setProperty('display', 'none', 'important')
            }
          }
        }
      }, tester),
  })
}

async function withHitTester<T>(params: {
  page: Page
  run: (tester: JSHandle<HitTester>) => Promise<T>
}): Promise<T> {
  const { page, run } = params
  // tsx wraps named functions in this helper, which does not exist in the browser
  await page.evaluate('globalThis.__name ??= value => value')
  const tester = await page.evaluateHandle(createHitTester)
  try {
    return await run(tester)
  } finally {
    await tester.dispose()
  }
}

/** Runs in the browser. */
function hideLayersInPage(tester: HitTester): { hidden: string[]; isUnlocked: boolean } {
  const { elementsAt, getPaintedAlpha, getParent, isInside, isShown, roots, textLines } = tester
  const layerSelector = '[role="dialog"], [role="alertdialog"], dialog[open], :modal, :popover-open'
  const pageTextLength = document.body.innerText.length
  const hidden: string[] = []

  const holdsPage = (layer: HTMLElement) =>
    layer.innerText?.length > pageTextLength * 0.4 || layer.querySelector('article, main') !== null

  const hide = (layer: HTMLElement) => {
    const name = [layer.tagName.toLowerCase(), ...layer.classList].slice(0, 3).join('.')
    const text = (layer.innerText ?? '').replace(/[\s`]+/g, ' ').trim()
    hidden.push(`${name} "${text.slice(0, 60)}"`.replaceAll('`', ''))
    layer.style.setProperty('display', 'none', 'important')
  }

  const layers = new Map<Element, HTMLElement | null>()
  /** The outermost floating element around an element */
  const findLayer = (element: Element) => {
    const known = layers.get(element)
    if (known !== undefined) {
      return known
    }
    let layer: HTMLElement | null = null
    for (
      let current: Element | null = element;
      current && current !== document.body && current !== document.documentElement;
      current = getParent(current)
    ) {
      const isFloating =
        getComputedStyle(current).position === 'fixed' || current.matches(layerSelector)
      if (isFloating && current instanceof HTMLElement) {
        layer = current
      }
    }
    layers.set(element, layer)
    return layer
  }

  // An open modal makes the page behind it inert, so hit tests find no text until it closes
  for (const root of roots) {
    for (const modal of root.querySelectorAll<HTMLElement>(':modal')) {
      if (!holdsPage(modal)) {
        hide(modal)
        if (modal instanceof HTMLDialogElement) {
          modal.close()
        }
      }
    }
  }

  const covering = new Map<HTMLElement, { textHits: number }>()
  const recordLayersAbove = (params: {
    element: Element
    isText: boolean
    points: [number, number][]
  }) => {
    for (const [x, y] of params.points) {
      const stack = elementsAt(x, y)
      for (const above of stack.slice(0, Math.max(stack.indexOf(params.element), 0))) {
        const layer = findLayer(above)
        if (layer && !isInside(params.element, layer) && getPaintedAlpha(above) > 0.08) {
          const hits = covering.get(layer) ?? { textHits: 0 }
          hits.textHits += params.isText ? 1 : 0
          covering.set(layer, hits)
        }
      }
    }
  }

  for (const { element, points } of textLines()) {
    recordLayersAbove({ element, isText: true, points })
  }
  const steps = [0.1, 0.3, 0.5, 0.7, 0.9]
  for (const element of roots.flatMap(root => [
    ...root.querySelectorAll('img, video, canvas, iframe'),
  ])) {
    const { height, width, x, y } = element.getBoundingClientRect()
    if (width >= 100 && height >= 100 && !findLayer(element) && isShown(element)) {
      const points = steps.flatMap(column =>
        steps.map((row): [number, number] => [x + width * column, y + height * row]),
      )
      recordLayersAbove({ element, isText: false, points })
    }
  }
  tester.stop()

  for (const [layer, { textHits }] of covering) {
    const { height, width, y } = layer.getBoundingClientRect()
    const isHeader = y <= 15 && height <= 170 && width >= window.innerWidth * 0.6 && textHits < 6
    if (!isHeader && !holdsPage(layer)) {
      hide(layer)
    }
  }

  let isUnlocked = false
  for (const element of hidden.length > 0 ? [document.documentElement, document.body] : []) {
    const { overflowY, position } = getComputedStyle(element)
    if (position === 'fixed') {
      element.style.setProperty('position', 'static', 'important')
      isUnlocked = true
    }
    if (overflowY === 'hidden' || overflowY === 'clip') {
      element.style.setProperty('overflow', 'visible', 'important')
      if (element.scrollHeight > element.clientHeight + 50) {
        element.style.setProperty('height', 'auto', 'important')
      }
      isUnlocked = true
    }
  }
  return { hidden, isUnlocked }
}

/** Runs in the browser. */
function findCoveredTextInPage(tester: HitTester): { hasModal: boolean; lineCount: number } {
  const { elementsAt, getPaintedAlpha, isInside, roots, textLines } = tester
  const coveredLines = textLines().filter(({ element, points }) =>
    points.some(([x, y]) => {
      const stack = elementsAt(x, y)
      return stack
        .slice(0, Math.max(stack.indexOf(element), 0))
        .some(
          above =>
            !isInside(above, element) && !isInside(element, above) && getPaintedAlpha(above) > 0.08,
        )
    }),
  )
  tester.stop()
  return {
    hasModal: roots.some(root => root.querySelector(':modal') !== null),
    lineCount: coveredLines.length,
  }
}

/**
 * Runs in the browser. Makes every element visible to hit tests until `stop()`, because layers
 * can ignore the mouse and popups can make the page inert.
 */
function createHitTester() {
  const roots: (Document | ShadowRoot)[] = [document]
  // The list grows while it is read, to include nested shadow roots
  for (const root of roots) {
    for (const element of root.querySelectorAll('*')) {
      element.removeAttribute('inert')
      if (element.shadowRoot) {
        roots.push(element.shadowRoot)
      }
    }
  }
  const styles = roots.map(root => {
    const style = document.createElement('style')
    style.textContent = '*, *::before, *::after { pointer-events: auto !important }'
    ;(root instanceof Document ? root.documentElement : root).append(style)
    return style
  })
  const stop = () => styles.forEach(style => style.remove())

  /** The parent on the screen, which can be outside the shadow root of the element */
  const getParent = (element: Element): Element | null => {
    const root = element.getRootNode()
    return (
      element.assignedSlot ??
      element.parentElement ??
      (root instanceof ShadowRoot ? root.host : null)
    )
  }

  const isInside = (element: Element, ancestor: Element) => {
    for (let current: Element | null = element; current; current = getParent(current)) {
      if (current === ancestor) {
        return true
      }
    }
    return false
  }

  /** All elements at a point in the window, top first, with the content of shadow roots */
  const elementsAt = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) {
      return []
    }
    const seen = new Set<Element>()
    const collect = (root: Document | ShadowRoot): Element[] =>
      root.elementsFromPoint(x, y).flatMap(element => {
        if (seen.has(element)) {
          return []
        }
        seen.add(element)
        return [...(element.shadowRoot ? collect(element.shadowRoot) : []), element]
      })
    return collect(document)
  }

  const getOpacity = (element: Element) => {
    let opacity = 1
    for (let current: Element | null = element; current; current = getParent(current)) {
      opacity *= Number(getComputedStyle(current).opacity)
    }
    return opacity
  }

  const getColorAlpha = (color: string) => {
    const legacy = /^rgba\(.*,\s*([\d.]+)\)$/.exec(color)
    const modern = /\/\s*([\d.]+)\)$/.exec(color)
    return color === 'transparent' ? 0 : Number((legacy ?? modern)?.[1] ?? 1)
  }

  const alphas = new Map<Element, number>()
  /** How much an element hides what is behind it: 0 for nothing, 1 for everything */
  const getPaintedAlpha = (element: Element) => {
    const known = alphas.get(element)
    if (known !== undefined) {
      return known
    }
    let alpha = element.matches('img, video, canvas, iframe, embed, object') ? 1 : 0
    for (const pseudo of [null, '::before', '::after']) {
      const style = getComputedStyle(element, pseudo)
      if (pseudo && ['none', 'normal'].includes(style.content)) {
        continue
      }
      const hasEffect =
        style.backgroundImage !== 'none' || (style.backdropFilter || 'none') !== 'none'
      alpha = Math.max(
        alpha,
        getColorAlpha(style.backgroundColor) * (pseudo ? Number(style.opacity) : 1),
        hasEffect ? 0.5 : 0,
      )
    }
    alpha *= getOpacity(element)
    alphas.set(element, alpha)
    return alpha
  }

  const isShown = (element: Element) =>
    element.checkVisibility({ opacityProperty: true, visibilityProperty: true })

  /** Each visible line of text, with three points on it */
  const textLines = () => {
    const lines: { element: Element; points: [number, number][] }[] = []
    for (const root of roots) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const element = node.parentElement
        if (
          !element ||
          (node.textContent ?? '').trim().length < 3 ||
          element.closest('script, style, noscript, template, title') ||
          !isShown(element) ||
          getOpacity(element) < 0.1
        ) {
          continue
        }
        const range = document.createRange()
        range.selectNodeContents(node)
        for (const { height, width, x, y } of range.getClientRects()) {
          if (width >= 12 && height >= 6) {
            const points = [0.1, 0.5, 0.9].map((share): [number, number] => [
              x + width * share,
              y + height / 2,
            ])
            lines.push({ element, points })
          }
        }
      }
    }
    return lines
  }

  return { elementsAt, getPaintedAlpha, getParent, isInside, isShown, roots, stop, textLines }
}
