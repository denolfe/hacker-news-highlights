// @ts-nocheck - Remotion uses Webpack which has different module resolution than Node ESM
import React from 'react'
import { AbsoluteFill, Sequence, useVideoConfig } from 'remotion'

import type { StoryPreview, VideoChapter, VideoProps } from './types'

import { Intro } from './components/Intro'
import { Outro } from './components/Outro'
import { hasPageBehindQuotes, Story } from './components/Story'
import { BACKGROUND_COLOR, STORY_END_DURATION } from './constants'

export const PodcastVideo: React.FC<VideoProps> = ({ chapters }) => {
  const { fps } = useVideoConfig()
  const stories = chapters.flatMap(chapter =>
    chapter.type === 'story' ? [{ title: chapter.card.title, image: chapter.card.image }] : [],
  )

  return (
    <AbsoluteFill style={{ backgroundColor: BACKGROUND_COLOR }}>
      {chapters.map((chapter, index) => {
        const lead = chapter.type === 'outro' && index > 0 ? STORY_END_DURATION : 0
        const from = Math.round((chapter.start - lead) * fps)
        const durationInFrames = Math.round(chapter.end * fps) - from
        return (
          <Sequence
            durationInFrames={durationInFrames}
            from={from}
            key={index}
            // The last story is above the outro, which starts early, and fades to it
            style={{ zIndex: chapters.length - index }}
          >
            <Chapter
              chapter={chapter}
              durationSeconds={durationInFrames / fps}
              next={chapters[index + 1]}
              previous={chapters[index - 1]}
              stories={stories}
            />
          </Sequence>
        )
      })}
    </AbsoluteFill>
  )
}

type ChapterProps = {
  chapter: VideoChapter
  durationSeconds: number
  next?: VideoChapter
  previous?: VideoChapter
  stories: StoryPreview[]
}

const Chapter: React.FC<ChapterProps> = ({ chapter, durationSeconds, next, previous, stories }) => {
  switch (chapter.type) {
    case 'intro':
      return (
        <Intro
          dateLabel={chapter.dateLabel}
          nextCard={next?.type === 'story' ? next.card : undefined}
          scenes={chapter.scenes}
          stories={chapter.stories}
        />
      )
    case 'outro':
      return (
        <Outro
          durationSeconds={durationSeconds}
          startsOnLastPage={previous?.type === 'story' && hasPageBehindQuotes(previous)}
          stories={stories}
        />
      )
    case 'story':
      return (
        <Story
          card={chapter.card}
          durationSeconds={durationSeconds}
          hasEntered={previous?.type === 'intro'}
          isBeforeOutro={next?.type === 'outro'}
          nextBackdropFile={chapter.nextBackdropFile}
          scenes={chapter.scenes}
        />
      )
  }
}
