/** A file in the cache directory, loaded with staticFile() */
export type StoryImage = {
  file: string
  /** Blurred copy that fills the space around a `picture` on the page wall */
  backdropFile: string
  /** `page` scrolls; `picture` is a wide image that is shown whole */
  kind: 'page' | 'picture'
  /** Height in pixels when the image fills the width of the right panel */
  panelHeight: number
}

export type StoryPreview = {
  title: string
  image: null | StoryImage
}

/** Times are in seconds from the start of the intro. */
export type IntroScenes = {
  /** When the podcast name moves up and the list of stories appears */
  listAt: number
  /** The stories that the narrator mentions, by position in the list, in spoken order */
  highlights: { row: number; at: number }[]
  /** When the first headline moves to its title card */
  leaveAt: number
}

/** Times are in seconds from the start of the story. */
export type StoryScenes = {
  /** When the full-screen title card shrinks to the side; null when it stays full screen */
  shrinkAt: null | number
  /** When the page starts to scroll; null when there is no image */
  scrollAt: null | number
  /** Summary sentences to show in place of an image; empty when there is an image */
  keyPoints: { text: string; at: number }[]
  /** When the comments panel covers the page or key points; null when there are no quotes */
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

export type IntroChapter = {
  type: 'intro'
  /** For example "Thursday, December 24"; null when there is no episode date */
  dateLabel: null | string
  scenes: IntroScenes
  /** All stories, in the order they play */
  stories: StoryPreview[]
}
export type OutroChapter = { type: 'outro' }
export type StoryChapter = {
  type: 'story'
  card: StoryCard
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
