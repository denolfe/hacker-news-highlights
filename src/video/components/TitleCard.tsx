// @ts-nocheck - Remotion uses Webpack which has different module resolution than Node ESM
import React from 'react'

import type { StoryCard } from '../types'

import { PODCAST_NAME } from '../../podcastName'
import {
  FULL_SCREEN_LEFT,
  FULL_SCREEN_SCALE,
  ORANGE,
  SIDE_CARD_PADDING,
  SIDE_CARD_WIDTH,
} from '../constants'
import { monoFont } from '../fonts'
import { mix } from '../motion'
import { Headline } from './Headline'

type TitleCardProps = {
  card: StoryCard
  /** Progress of the entrance of each row, by index */
  enter: (index: number) => number
  exit: number
  /** 0 = fills the screen, 1 = at the side */
  shrink: number
}

export const TitleCard: React.FC<TitleCardProps> = ({ card, enter, exit, shrink }) => (
  <>
    <div
      style={{
        position: 'absolute',
        left: SIDE_CARD_PADDING,
        top: SIDE_CARD_PADDING,
        fontFamily: monoFont,
        fontSize: 26,
        color: '#bbb',
        whiteSpace: 'nowrap',
        opacity: shrink * (1 - exit),
      }}
    >
      {PODCAST_NAME}
    </div>
    <Headline
      card={card}
      rowStyle={index => ({
        opacity: enter(index) * (1 - exit),
        transform: `translateY(${mix(24, 0, enter(index))}px)`,
      })}
      style={{
        left: mix(FULL_SCREEN_LEFT, SIDE_CARD_PADDING, shrink),
        top: '50%',
        transform: `scale(${mix(FULL_SCREEN_SCALE, 1, shrink)}) translateY(-50%)`,
        transformOrigin: 'left top',
      }}
    />
    <div
      style={{
        position: 'absolute',
        left: SIDE_CARD_PADDING,
        bottom: SIDE_CARD_PADDING,
        width: SIDE_CARD_WIDTH - 2 * SIDE_CARD_PADDING,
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
