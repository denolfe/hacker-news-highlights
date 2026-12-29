import type { TtsService } from '@/types.js'

import { changeTempo } from '@/audio/changeTempo.js'
import { getElevenLabsClient, getOpenAI } from '@/clients.js'
import { log } from '@/utils/log.js'

/** v4 models speak slowly, and accept the `speed` voice setting without applying it */
const ELEVENLABS_TEMPO = 1.1

export const getTtsService: () => TtsService = () => {
  log.info(`Using voice service: ${process.env.VOICE_SERVICE || 'openai'}`)
  if (process.env.VOICE_SERVICE === 'elevenlabs') {
    const client = getElevenLabsClient()
    return {
      convert: async (text: string) => {
        const audioStream = await client.textToSpeech.convert(
          '56AoDkrOh6qfVPDXZ7Pt', // Cassidy
          {
            // v4 models hold a long pause at "...", which separates the stories in the intro
            text: text.replace(/(?:\.{3,}|…) +/g, ', '),
            modelId: 'eleven_v4_turbo',
            outputFormat: 'mp3_44100_192',
            // Below full clone strength, v4 models read this voice noticeably higher and brighter
            voiceSettings: { stability: 0.5, similarityBoost: 0.75, cloneStrength: 1 },
          },
        )
        return await changeTempo(await streamToBuffer(audioStream), ELEVENLABS_TEMPO)
      },
    }
  } else {
    const client = getOpenAI()
    return {
      convert: async (text: string) => {
        const mp3 = await client.audio.speech.create({
          model: 'tts-1-hd',
          voice: 'nova',
          input: text,
        })

        return Buffer.from(await mp3.arrayBuffer())
      },
    }
  }
}

async function streamToBuffer(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  while (true) {
    const { done, value } = await reader.read()
    if (done) {
      break
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks)
}
