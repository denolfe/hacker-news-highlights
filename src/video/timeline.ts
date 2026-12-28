export type TimelineSegment = { storyId: string; title: string; duration: number }

export type TimelineEntry = {
  storyId: string
  title: string
  start: number
  /** When the speech stops */
  speechEnd: number
  /** Start of the next entry, so each scene also covers the silence after it */
  end: number
}

/** Places segments on the episode timeline, in seconds, with silence between them. */
export function buildTimeline(params: {
  segments: TimelineSegment[]
  silenceDuration: number
}): TimelineEntry[] {
  const { segments, silenceDuration } = params
  let start = 0
  return segments.map(({ storyId, title, duration }, index) => {
    const speechEnd = start + duration
    const end = index === segments.length - 1 ? speechEnd : speechEnd + silenceDuration
    const entry = { storyId, title, start, speechEnd, end }
    start = end
    return entry
  })
}
