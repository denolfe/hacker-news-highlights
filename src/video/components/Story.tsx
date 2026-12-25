// @ts-nocheck - Remotion uses Webpack which has different module resolution than Node ESM
import React from 'react'
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from 'remotion'

import type { StoryChapter } from '../types'

import { BACKGROUND_COLOR, PANEL_WIDTH, SIDE_CARD_WIDTH, VIEWPORT_WIDTH } from '../constants'
import { interFont } from '../fonts'
import { ENTER_EASING, mix, progress } from '../motion'
import { Comments } from './Comments'
import { Page } from './Page'
import { TitleCard } from './TitleCard'

const SHRINK_DURATION = 0.9
const PANEL_DURATION = 0.8
/** The card covers the screen again at the end, to hide the change to the next story */
const CLOSE_DURATION = 0.7

type StoryProps = {
  durationSeconds: number
} & Omit<StoryChapter, 'type'>

export const Story: React.FC<StoryProps> = ({
  card,
  durationSeconds,
  nextBackdropFile,
  scenes,
}) => {
  const { fps } = useVideoConfig()
  const time = useCurrentFrame() / fps
  const { commentsAt, quotes, shrinkAt } = scenes
  const { image } = card

  const closeAt = durationSeconds - CLOSE_DURATION
  const backdropFile = time < closeAt ? image?.backdropFile : nextBackdropFile
  const shrink = shrinkAt === null ? 0 : progress({ at: shrinkAt, duration: SHRINK_DURATION, time })
  const close = progress({ at: closeAt, duration: CLOSE_DURATION - 0.1, time })
  const open = shrink * (1 - close)
  // Without a page, the comments are already in place behind the title card
  const comments =
    commentsAt === null
      ? 0
      : image
        ? progress({ at: commentsAt, duration: PANEL_DURATION, time })
        : 1

  return (
    <AbsoluteFill
      style={{ backgroundColor: BACKGROUND_COLOR, color: '#fff', fontFamily: interFont }}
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
        {image && shrinkAt !== null && comments < 1 ? (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              transform: `translateX(${mix(220, 0, shrink) - comments * 300}px)`,
            }}
          >
            <Page image={image} time={time - shrinkAt - SHRINK_DURATION} />
          </div>
        ) : null}
        {comments > 0 ? <Comments quotes={quotes} slideIn={comments} time={time} /> : null}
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
        {backdropFile ? (
          <AbsoluteFill style={{ width: VIEWPORT_WIDTH, opacity: 1 - open }}>
            <Img src={staticFile(backdropFile)} style={{ width: '100%', height: '100%' }} />
            <AbsoluteFill style={{ background: '#000000bf' }} />
          </AbsoluteFill>
        ) : null}
        <TitleCard
          card={card}
          enter={index =>
            progress({ at: 0.1 + index * 0.12, duration: 0.5, easing: ENTER_EASING, time })
          }
          exit={progress({ at: closeAt, duration: CLOSE_DURATION / 2, time })}
          shrink={shrink}
        />
      </div>
    </AbsoluteFill>
  )
}
