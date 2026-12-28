// @ts-nocheck - Remotion uses Webpack which has different module resolution than Node ESM
import React from 'react'
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion'

import type { StoryChapter } from '../types'

import {
  BACKGROUND_COLOR,
  PANEL_WIDTH,
  SIDE_CARD_WIDTH,
  STORY_END_DURATION,
  VIEWPORT_WIDTH,
} from '../constants'
import { interFont } from '../fonts'
import { ENTER_EASING, mix, progress } from '../motion'
import { Backdrop } from './Backdrop'
import { Comments } from './Comments'
import { KeyPoints } from './KeyPoints'
import { Page } from './Page'
import { TitleCard } from './TitleCard'

const SHRINK_DURATION = 0.9
const PANEL_DURATION = 0.8

type StoryProps = {
  durationSeconds: number
  /** True when the scene before already shows the title card */
  hasEntered: boolean
  /** True when this story uncovers the outro below it, in place of the title card closing */
  isBeforeOutro: boolean
} & Omit<StoryChapter, 'type'>

/** True when the quotes can slide away at the end and show the page of the story. */
export function hasPageBehindQuotes({
  card,
  scenes,
}: Pick<StoryChapter, 'card' | 'scenes'>): boolean {
  return card.image !== null && scenes.commentsAt !== null
}

export const Story: React.FC<StoryProps> = ({
  card,
  durationSeconds,
  hasEntered,
  isBeforeOutro,
  nextBackdropFile,
  scenes,
}) => {
  const { fps } = useVideoConfig()
  const time = useCurrentFrame() / fps
  const { commentsAt, keyPoints, quotes, shrinkAt } = scenes
  const { image } = card
  const hasFirstPanel = image !== null || keyPoints.length > 0

  const endAt = durationSeconds - STORY_END_DURATION
  const isEnding = time >= endAt
  const end = (duration: number) => progress({ at: endAt, duration, time })
  // The card covers the screen again, to hide the change to the next story
  const close = isBeforeOutro ? 0 : end(STORY_END_DURATION - 0.1)
  const uncover = isBeforeOutro ? end(STORY_END_DURATION) : 0
  const slidesAway = hasPageBehindQuotes({ card, scenes })
  const backdropFile = isEnding && !isBeforeOutro ? nextBackdropFile : (image?.backdropFile ?? null)
  const shrink = shrinkAt === null ? 0 : progress({ at: shrinkAt, duration: SHRINK_DURATION, time })
  const open = shrink * (1 - close)
  // Without a panel before them, the comments are already in place behind the title card
  const comments =
    commentsAt === null
      ? 0
      : hasFirstPanel
        ? progress({ at: commentsAt, duration: PANEL_DURATION, time })
        : 1

  return (
    <AbsoluteFill
      style={{
        backgroundColor: isEnding && isBeforeOutro ? undefined : BACKGROUND_COLOR,
        color: '#fff',
        fontFamily: interFont,
        opacity: slidesAway ? 1 : 1 - uncover,
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: SIDE_CARD_WIDTH,
          top: 0,
          width: PANEL_WIDTH,
          height: '100%',
          overflow: 'hidden',
        }}
      >
        {hasFirstPanel && shrinkAt !== null && comments < 1 ? (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              transform: `translateX(${mix(220, 0, shrink) - comments * 300}px)`,
            }}
          >
            {image ? (
              <Page image={image} time={time - shrinkAt - SHRINK_DURATION} />
            ) : (
              <KeyPoints points={keyPoints} time={time} />
            )}
          </div>
        ) : null}
        {comments > 0 ? (
          <Comments
            quotes={quotes}
            slideIn={comments * (slidesAway ? 1 - uncover : 1)}
            time={time}
          />
        ) : null}
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: mix(VIEWPORT_WIDTH, SIDE_CARD_WIDTH, open),
          height: '100%',
          overflow: 'hidden',
          background: BACKGROUND_COLOR,
        }}
      >
        <Backdrop file={backdropFile} opacity={1 - open} />
        <TitleCard
          card={card}
          enter={index =>
            hasEntered
              ? 1
              : progress({ at: 0.1 + index * 0.12, duration: 0.5, easing: ENTER_EASING, time })
          }
          exit={end(STORY_END_DURATION / 2)}
          shrink={shrink}
        />
      </div>
    </AbsoluteFill>
  )
}
