import { changeTempo } from '@/audio/changeTempo.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getTtsService } from './services.js'

const { convert } = vi.hoisted(() => ({ convert: vi.fn() }))

vi.mock('@/clients.js', () => ({
  getElevenLabsClient: () => ({ textToSpeech: { convert } }),
  getOpenAI: vi.fn(),
}))
vi.mock('@/audio/changeTempo.js', () => ({ changeTempo: vi.fn() }))

beforeEach(() => {
  vi.stubEnv('VOICE_SERVICE', 'elevenlabs')
  convert.mockResolvedValue(new Blob(['generated speech']).stream())
  vi.mocked(changeTempo).mockResolvedValue(Buffer.from('faster speech'))
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe('getTtsService with ElevenLabs', () => {
  it('requests v4 Turbo speech that stays close to the recorded voice', async () => {
    await getTtsService().convert('Title: M4 Max on Linux.')

    expect(convert).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        text: 'Title: M4 Max on Linux.',
        modelId: 'eleven_v4_turbo',
        voiceSettings: expect.objectContaining({ cloneStrength: 1 }),
      }),
    )
  })

  it('returns the generated speech at a faster tempo', async () => {
    const audio = await getTtsService().convert('Title: M4 Max on Linux.')

    expect(changeTempo).toHaveBeenCalledWith(Buffer.from('generated speech'), 1.1)
    expect(audio.toString()).toBe('faster speech')
  })
})
