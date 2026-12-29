import { spawn } from 'node:child_process'

/** Speeds up MP3 audio by the tempo factor. The pitch does not change. */
export function changeTempo(audio: Buffer, tempo: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    // ffmpeg cannot seek back in a pipe to fill in the Xing header, so the duration comes from the constant bitrate
    const output = ['-b:a', '192k', '-write_xing', '0', '-f', 'mp3', 'pipe:1']
    const args = ['-v', 'error', '-i', 'pipe:0', '-filter:a', `atempo=${tempo}`, ...output]
    const ffmpeg = spawn('ffmpeg', args)
    const chunks: Buffer[] = []
    let errorOutput = ''
    ffmpeg.stdout.on('data', (chunk: Buffer) => {
      chunks.push(chunk)
    })
    ffmpeg.stderr.on('data', (chunk: Buffer) => {
      errorOutput += chunk.toString()
    })
    ffmpeg.on('error', reject)
    ffmpeg.on('close', code => {
      if (code === 0 && chunks.length > 0) {
        resolve(Buffer.concat(chunks))
      } else {
        reject(new Error(`Could not change the audio tempo: ${errorOutput}`))
      }
    })
    // ffmpeg closes its input early when it rejects the audio. The exit code reports that failure
    ffmpeg.stdin.on('error', () => {})
    ffmpeg.stdin.end(audio)
  })
}
