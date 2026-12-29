import { afterEach, expect, it, vi } from 'vitest'

import { generatePodcastIntro } from './index.js'

vi.mock('ai', async importOriginal => ({
  ...(await importOriginal<typeof import('ai')>()),
  generateText: () => Promise.resolve({ text: 'Today, we dive into fonts...' }),
}))
vi.mock('@/utils/cache.js', () => ({
  getOrCompute: (_key: string, produce: () => Promise<string>) => produce(),
}))

afterEach(() => {
  vi.unstubAllEnvs()
})

it('writes the ElevenLabs intro without markup, which v4 models do not support', async () => {
  vi.stubEnv('VOICE_SERVICE', 'elevenlabs')

  const { text } = await generatePodcastIntro([])

  expect(text).toContain('Today, we dive into fonts...')
  expect(text).not.toMatch(/<[^>]+>/)
})
