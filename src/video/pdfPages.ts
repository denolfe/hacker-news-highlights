import { execFile } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { PDFParse } from 'pdf-parse'

import { isBlankImage } from './blankImage.js'
import { MAX_PAGE_HEIGHT, PAGE_WIDTH, PANEL_WIDTH } from './constants.js'

const execFileAsync = promisify(execFile)

/** Enough landscape slides to fill the maximum height */
const MAX_PAGES = 6
const MAX_HEIGHT = Math.round((MAX_PAGE_HEIGHT * PANEL_WIDTH) / PAGE_WIDTH)
/** Space between two pages, so that they do not look like one page */
const GAP = 18
const GAP_COLOR = '0x8a8a8a'
/** A cover with only a title has about 1.4% content */
const MIN_CONTENT_SHARE = 0.005

/** Some servers put a few bytes before the signature */
export function isPdf(file: Buffer): boolean {
  return file.subarray(0, 1024).includes('%PDF-')
}

/** Renders the first pages of a PDF below each other as one tall image. Blank pages are left out. */
export async function savePdfPages(params: { filepath: string; pdf: Buffer }): Promise<void> {
  const { filepath, pdf } = params
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'pdf-pages-'))
  try {
    const files = await renderPages({ directory, pdf })
    const areBlank = await Promise.all(files.map(file => isBlankImage(file, MIN_CONTENT_SHARE)))
    const filledPages = files.filter((_, i) => !areBlank[i])
    if (filledPages.length === 0) {
      throw new Error('The first pages of the PDF are blank')
    }
    await stackImages({ files: filledPages, filepath })
  } finally {
    await fs.rm(directory, { recursive: true, force: true })
  }
}

async function renderPages(params: { directory: string; pdf: Buffer }): Promise<string[]> {
  const { directory, pdf } = params
  const parser = new PDFParse({ data: pdf })
  try {
    const { pages } = await parser.getScreenshot({
      desiredWidth: PANEL_WIDTH,
      first: MAX_PAGES,
      imageDataUrl: false,
    })
    return await Promise.all(
      pages.map(async (page, i) => {
        const file = path.join(directory, `${i}.png`)
        await fs.writeFile(file, page.data)
        return file
      }),
    )
  } finally {
    await parser.destroy()
  }
}

async function stackImages(params: { files: string[]; filepath: string }): Promise<void> {
  const { files, filepath } = params
  const scaled = files.map((_, i) => {
    const gap = i === 0 ? '' : `,pad=iw:ih+${GAP}:0:${GAP}:${GAP_COLOR}`
    return `[${i}]scale=${PANEL_WIDTH}:-1,format=rgb24${gap}[page${i}]`
  })
  // vstack does not accept a single input
  const stack = files.length > 1 ? `vstack=inputs=${files.length},` : ''
  const labels = files.map((_, i) => `[page${i}]`).join('')
  const filter = [...scaled, `${labels}${stack}crop=iw:'min(ih,${MAX_HEIGHT})':0:0`].join(';')
  const inputs = files.flatMap(file => ['-i', file])
  await execFileAsync('ffmpeg', [
    ...['-y', '-v', 'error', ...inputs],
    ...['-filter_complex', filter, '-frames:v', '1', filepath],
  ])
}
