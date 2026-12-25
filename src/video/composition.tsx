// @ts-nocheck - Remotion uses Webpack which has different module resolution than Node ESM
import React from 'react'
import { AbsoluteFill, Sequence, useVideoConfig } from 'remotion'

import type { VideoChapter, VideoProps } from './types'

import { Branding } from './components/Branding'
import { Intro } from './components/Intro'
import { Story } from './components/Story'
import { BACKGROUND_COLOR } from './constants'

export const PodcastVideo: React.FC<VideoProps> = ({ chapters }) => {
  const { fps } = useVideoConfig()

  return (
    <AbsoluteFill style={{ backgroundColor: BACKGROUND_COLOR }}>
      {chapters.map((chapter, index) => {
        const from = Math.round(chapter.start * fps)
        const durationInFrames = Math.round(chapter.end * fps) - from
        return (
          <Sequence durationInFrames={durationInFrames} from={from} key={index}>
            <Chapter
              chapter={chapter}
              durationSeconds={durationInFrames / fps}
              next={chapters[index + 1]}
              previous={chapters[index - 1]}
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
}

const Chapter: React.FC<ChapterProps> = ({ chapter, durationSeconds, next, previous }) => {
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
      return <Branding durationSeconds={durationSeconds} />
    case 'story':
      return (
        <Story
          card={chapter.card}
          durationSeconds={durationSeconds}
          hasEntered={previous?.type === 'intro'}
          nextBackdropFile={chapter.nextBackdropFile}
          scenes={chapter.scenes}
        />
      )
  }
}
