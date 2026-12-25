/** A file in the cache directory, loaded with staticFile() */
export type StoryImage = {
  file: string
  /** Blurred copy for the background of the full-screen title card */
  backdropFile: string
  /** `page` scrolls; `picture` is a wide image that is shown whole */
  kind: 'page' | 'picture'
  /** Height in pixels when the image fills the width of the right panel */
  panelHeight: number
}

export type StoryPreview = {
  title: string
  source: string
  image: null | StoryImage
}

/** Times are in seconds from the start of the story. */
export type StoryScenes = {
  /** When the full-screen title card shrinks to the side; null when it stays full screen */
  shrinkAt: null | number
  /** When the comments panel covers the page; null when there are no quotes */
  commentsAt: null | number
  quotes: { author: string; text: string; at: number }[]
}

export type StoryCard = {
  title: string
  source: string
  points: null | number
  commentCount: null | number
  /** Position in the episode, starting at 1 */
  position: number
  storyCount: number
  image: null | StoryImage
}

export type IntroChapter = { type: 'intro'; storyPreviews: StoryPreview[] }
export type OutroChapter = { type: 'outro' }
export type StoryChapter = {
  type: 'story'
  card: StoryCard
  /** Background of the next title card, shown as this story closes; null for a plain background */
  nextBackdropFile: null | string
  scenes: StoryScenes
}

/** Start and end are in seconds on the episode timeline. */
export type VideoChapter = { start: number; end: number } & (
  | IntroChapter
  | OutroChapter
  | StoryChapter
)

export type VideoProps = {
  chapters: VideoChapter[]
}
