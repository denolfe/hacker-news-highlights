// @ts-nocheck - Remotion uses Webpack which has different module resolution than Node ESM
import React from 'react'

import type { StoryCard } from '../types'

import { ORANGE, SIDE_CARD_PADDING, SIDE_CARD_WIDTH } from '../constants'
import { monoFont } from '../fonts'

const SOURCE_FONT_SIZE = 30
const SOURCE_LINE_HEIGHT = 1.2
const TITLE_LINE_HEIGHT = 1.14
const TITLE_MARGIN_TOP = 22

type HeadlineProps = {
  card: StoryCard
  /** Style of each row by index: source, title, numbers */
  rowStyle: (index: number) => React.CSSProperties
  /** Position and scale of the block */
  style: React.CSSProperties
}

/** Source, title and numbers of a story. Always laid out at the side card size, then scaled. */
export const Headline: React.FC<HeadlineProps> = ({ card, rowStyle, style }) => (
  <div style={{ position: 'absolute', width: SIDE_CARD_WIDTH - 2 * SIDE_CARD_PADDING, ...style }}>
    <div
      style={{
        fontFamily: monoFont,
        fontSize: SOURCE_FONT_SIZE,
        lineHeight: SOURCE_LINE_HEIGHT,
        color: ORANGE,
        overflowWrap: 'anywhere',
        ...rowStyle(0),
      }}
    >
      {card.source}
    </div>
    <div
      style={{
        fontSize: getTitleFontSize(card.title),
        lineHeight: TITLE_LINE_HEIGHT,
        fontWeight: 800,
        letterSpacing: '-0.02em',
        margin: `${TITLE_MARGIN_TOP}px 0 40px`,
        overflowWrap: 'anywhere',
        textWrap: 'balance',
        ...rowStyle(1),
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
          ...rowStyle(2),
        }}
      >
        <Stat icon={<UpvoteIcon />} value={card.points} />
        <Stat icon={<CommentIcon />} value={card.commentCount} />
      </div>
    ) : null}
  </div>
)

/** Hacker News titles have at most 80 characters; the smallest size leaves room for longer ones. */
export function getTitleFontSize(title: string): number {
  if (title.length <= 55) {
    return 58
  }
  if (title.length <= 85) {
    return 48
  }
  return 38
}

/** Distance from the top of an unscaled headline to the middle of its first title line. */
export function getFirstTitleLineOffset(title: string): number {
  return (
    SOURCE_FONT_SIZE * SOURCE_LINE_HEIGHT +
    TITLE_MARGIN_TOP +
    (getTitleFontSize(title) * TITLE_LINE_HEIGHT) / 2
  )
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
