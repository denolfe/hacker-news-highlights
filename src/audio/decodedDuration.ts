import { spawn } from 'node:child_process'

const SAMPLE_RATE = 44_100
const BYTES_PER_SAMPLE = 2

/**
 * Length of the audio in seconds, counted from decoded samples. The duration in MP3 headers
 * includes encoder padding, which adds up to an audible offset over a full episode.
 */
export function getDecodedDuration(filepath: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const args = ['-v', 'error', '-i', filepath, '-f', 's16le', '-ac', '1']
    const ffmpeg = spawn('ffmpeg', [...args, '-ar', String(SAMPLE_RATE), 'pipe:1'])
    let bytes = 0
    let errorOutput = ''
    ffmpeg.stdout.on('data', (chunk: Buffer) => {
      bytes += chunk.length
    })
    ffmpeg.stderr.on('data', (chunk: Buffer) => {
      errorOutput += chunk.toString()
    })
    ffmpeg.on('error', reject)
    ffmpeg.on('close', code => {
      if (code === 0 && bytes > 0) {
        resolve(bytes / BYTES_PER_SAMPLE / SAMPLE_RATE)
      } else {
        reject(new Error(`Could not decode ${filepath}: ${errorOutput}`))
      }
    })
  })
}
