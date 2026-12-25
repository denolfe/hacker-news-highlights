// @ts-nocheck - Remotion uses Webpack which has different module resolution than Node ESM
import React from 'react'
import { Img, staticFile } from 'remotion'

import type { StoryCard } from '../types'

import { PODCAST_NAME } from '../../podcastName'
import { SIDE_CARD_WIDTH } from '../constants'
import { monoFont } from '../fonts'
import { mix } from '../motion'

const ORANGE = '#ff6600'
const PADDING = 64
const TEXT_WIDTH = SIDE_CARD_WIDTH - 2 * PADDING
/** The card is laid out at its small size and scaled up, so line breaks stay the same */
const FULL_SCREEN_SCALE = 1.95

type TitleCardProps = {
  card: StoryCard
  /** Progress of the entrance of each row, by index */
  enter: (index: number) => number
  exit: number
  /** 0 = fills the screen, 1 = at the side */
  shrink: number
}

export const TitleCard: React.FC<TitleCardProps> = ({ card, enter, exit, shrink }) => {
  const row = index => ({
    opacity: enter(index) * (1 - exit),
    transform: `translateY(${mix(24, 0, enter(index))}px)`,
  })

  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: PADDING,
          top: PADDING,
          display: 'flex',
          alignItems: 'center',
          gap: 20,
          fontFamily: monoFont,
          fontSize: 26,
          color: '#bbb',
          whiteSpace: 'nowrap',
          opacity: shrink * (1 - exit),
        }}
      >
        <Img src={staticFile('cover.png')} style={{ width: 64, height: 64 }} />
        {PODCAST_NAME}
      </div>
      <div
        style={{
          position: 'absolute',
          left: mix(140, PADDING, shrink),
          top: 0,
          width: TEXT_WIDTH,
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          transform: `scale(${mix(FULL_SCREEN_SCALE, 1, shrink)})`,
          transformOrigin: 'left center',
        }}
      >
        <div
          style={{
            fontFamily: monoFont,
            fontSize: 30,
            lineHeight: 1.2,
            color: '#ff8a3d',
            overflowWrap: 'anywhere',
            ...row(0),
          }}
        >
          {card.source}
        </div>
        <div
          style={{
            fontSize: getTitleFontSize(card.title),
            lineHeight: 1.14,
            fontWeight: 800,
            letterSpacing: '-0.02em',
            margin: '22px 0 40px',
            overflowWrap: 'anywhere',
            textWrap: 'balance',
            ...row(1),
          }}
        >
          {card.title}
        </div>
        {card.points !== null && card.commentCount !== null ? (
          <div
            style={{
              display: 'flex',
              gap: 40,
              fontWeight: 700,
              fontSize: 38,
              lineHeight: 1,
              ...row(2),
            }}
          >
            <Stat icon={<UpvoteIcon />} value={card.points} />
            <Stat icon={<CommentIcon />} value={card.commentCount} />
          </div>
        ) : null}
      </div>
      <div
        style={{
          position: 'absolute',
          left: PADDING,
          bottom: PADDING,
          width: TEXT_WIDTH,
          opacity: shrink * (1 - exit),
        }}
      >
        <div style={{ fontFamily: monoFont, fontSize: 26, color: '#999', marginBottom: 16 }}>
          {card.position} of {card.storyCount}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {Array.from({ length: card.storyCount }, (_, i) => (
            <div
              key={i}
              style={{
                flex: 1,
                height: 8,
                borderRadius: 9,
                background: i < card.position ? ORANGE : '#ffffff26',
              }}
            />
          ))}
        </div>
      </div>
    </>
  )
}

/** Hacker News titles have at most 80 characters; the smallest size leaves room for longer ones. */
function getTitleFontSize(title: string): number {
  if (title.length <= 55) {
    return 58
  }
  if (title.length <= 85) {
    return 48
  }
  return 38
}

const Stat: React.FC<{ icon: React.ReactNode; value: number }> = ({ icon, value }) => (
  <span style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
    {icon}
    {value.toLocaleString('en-US')}
  </span>
)

const UpvoteIcon: React.FC = () => (
  <svg height={32} viewBox="0 0 24 24" width={32}>
    <path d="M12 3 23 21H1z" fill={ORANGE} />
  </svg>
)

const CommentIcon: React.FC = () => (
  <svg height={32} viewBox="0 0 24 24" width={32}>
    <path
      d="M4 2h16a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-8l-6 5v-5H4a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3z"
      fill="#a9a9a9"
    />
  </svg>
)
