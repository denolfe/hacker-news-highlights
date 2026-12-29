import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { changeTempo } from './changeTempo.js'
import { getDecodedDuration } from './decodedDuration.js'
import { AUDIO_ASSETS_DIR } from './index.js'

const SPEECH_PATH = path.resolve(AUDIO_ASSETS_DIR, 'outro-with-github.mp3')

let dir: string

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'change-tempo-'))
})

afterEach(async () => {
  await fs.rm(dir, { recursive: true })
})

describe('changeTempo', () => {
  it('shortens the audio by the tempo factor', async () => {
    const output = path.join(dir, 'faster.mp3')

    await fs.writeFile(output, await changeTempo(await fs.readFile(SPEECH_PATH), 1.25))

    const ratio = (await getDecodedDuration(SPEECH_PATH)) / (await getDecodedDuration(output))
    expect(ratio).toBeCloseTo(1.25, 1)
  })

  it('rejects audio that cannot be decoded', async () => {
    await expect(changeTempo(Buffer.from('not audio'), 1.25)).rejects.toThrow('Could not change')
  })
})
