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
import { slowToStop } from '../scroll'
import { Backdrop } from './Backdrop'
import { Comments } from './Comments'
import { KeyPoints } from './KeyPoints'
import { Page } from './Page'
import { TitleCard } from './TitleCard'

const SHRINK_DURATION = 0.9
const PANEL_DURATION = 0.8
/** Blur and darkness of the page behind the quotes */
const PAGE_BLUR = 16
const PAGE_DARKNESS = 0.5

type StoryProps = {
  durationSeconds: number
  /** True when the scene before already shows the title card */
  hasEntered: boolean
  /** True when this story ends on its page, in place of the title card closing */
  isBeforeOutro: boolean
} & Omit<StoryChapter, 'type'>

/** True when the last story can end on the top of its page, for the outro to continue from. */
export function endsOnPageTop({ card, scenes }: Pick<StoryChapter, 'card' | 'scenes'>): boolean {
  return card.image?.kind === 'page' && scenes.shrinkAt !== null && scenes.commentsAt !== null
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
  const showsPageTop = isBeforeOutro && endsOnPageTop({ card, scenes })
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
        backgroundColor: BACKGROUND_COLOR,
        color: '#fff',
        fontFamily: interFont,
        opacity: showsPageTop ? 1 : 1 - uncover,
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
        {image && shrinkAt !== null ? (
          <>
            <AbsoluteFill
              style={{
                filter: comments > 0 ? `blur(${PAGE_BLUR * comments}px)` : undefined,
                // The scale keeps the transparent edges of the blur outside the panel
                transform: `translateX(${mix(220, 0, shrink)}px) scale(${mix(1, 1.05, comments)})`,
              }}
            >
              <Page image={image} time={getPageTime({ durationSeconds, scenes, time })} />
            </AbsoluteFill>
            <AbsoluteFill style={{ background: '#0b0b0b', opacity: PAGE_DARKNESS * comments }} />
            {showsPageTop && isEnding ? (
              <AbsoluteFill style={{ opacity: uncover }}>
                <Page image={image} time={0} />
              </AbsoluteFill>
            ) : null}
          </>
        ) : null}
        {!image && keyPoints.length > 0 && comments < 1 ? (
          <AbsoluteFill
            style={{ transform: `translateX(${mix(220, 0, shrink) - comments * 300}px)` }}
          >
            <KeyPoints points={keyPoints} time={time} />
          </AbsoluteFill>
        ) : null}
        {comments > 0 ? (
          <Comments
            isOverPage={image !== null}
            opacity={showsPageTop ? 1 - end(STORY_END_DURATION / 2) : 1}
            quotes={quotes}
            slideIn={comments}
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

/** Seconds since the page is fully visible. Stops when the quotes arrive or the story ends. */
function getPageTime(params: {
  durationSeconds: number
  scenes: StoryChapter['scenes']
  time: number
}): number {
  const { durationSeconds, scenes, time } = params
  const visibleAt = (scenes.shrinkAt ?? 0) + SHRINK_DURATION
  const stopAt = scenes.commentsAt ?? durationSeconds - STORY_END_DURATION
  return slowToStop({
    at: stopAt - visibleAt,
    duration: STORY_END_DURATION,
    time: time - visibleAt,
  })
}
