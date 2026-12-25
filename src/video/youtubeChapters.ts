export function generateYouTubeChapters(chapters: { start: number; title: string }[]): string {
  return chapters
    .map(chapter => {
      const minutes = Math.floor(chapter.start / 60)
      const seconds = Math.floor(chapter.start % 60)
      const timestamp = `${minutes}:${seconds.toString().padStart(2, '0')}`
      return `${timestamp} ${chapter.title}`
    })
    .join('\n')
}
