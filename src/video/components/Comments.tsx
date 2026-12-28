// @ts-nocheck - Remotion uses Webpack which has different module resolution than Node ESM
import React from 'react'
import { AbsoluteFill } from 'remotion'

import type { StoryScenes } from '../types'

import { PANEL_WIDTH, PAPER_COLOR } from '../constants'
import { mix } from '../motion'
import { Stack } from './Stack'

type CommentsProps = {
  /** True when the blurred page of the story is the background */
  isOverPage: boolean
  opacity: number
  quotes: StoryScenes['quotes']
  /** Progress of the paper background as it slides in; not used over a page */
  slideIn: number
  time: number
}

export const Comments: React.FC<CommentsProps> = ({
  isOverPage,
  opacity,
  quotes,
  slideIn,
  time,
}) => (
  <AbsoluteFill
    style={{
      opacity,
      transform: isOverPage ? undefined : `translateX(${mix(PANEL_WIDTH, 0, slideIn)}px)`,
    }}
  >
    <Stack
      background={isOverPage ? undefined : PAPER_COLOR}
      earlierOpacity={isOverPage ? 0.6 : undefined}
      items={quotes}
      renderItem={text => (
        <div
          style={{
            background: '#fff',
            borderRadius: 16,
            boxShadow: isOverPage ? '0 14px 50px #00000066' : '0 6px 28px #0000001a',
            padding: '36px 44px 38px',
          }}
        >
          <QuoteMark />
          <div
            style={{
              fontSize: 40,
              lineHeight: 1.35,
              fontWeight: 500,
              overflowWrap: 'anywhere',
              textWrap: 'pretty',
            }}
          >
            {text}
          </div>
        </div>
      )}
      time={time}
    />
  </AbsoluteFill>
)

/** The "quote" icon of Bootstrap Icons (MIT license) */
const QuoteMark: React.FC = () => (
  <svg height={40} style={{ display: 'block', marginBottom: 16 }} viewBox="3 3 10 9">
    <path
      d="M12 12a1 1 0 0 0 1-1V8.558a1 1 0 0 0-1-1h-1.388q0-.527.062-1.054.093-.558.31-.992t.559-.683q.34-.279.868-.279V3q-.868 0-1.52.372a3.3 3.3 0 0 0-1.085.992 4.9 4.9 0 0 0-.62 1.458A7.7 7.7 0 0 0 9 7.558V11a1 1 0 0 0 1 1zm-6 0a1 1 0 0 0 1-1V8.558a1 1 0 0 0-1-1H4.612q0-.527.062-1.054.094-.558.31-.992.217-.434.559-.683.34-.279.868-.279V3q-.868 0-1.52.372a3.3 3.3 0 0 0-1.085.992 4.9 4.9 0 0 0-.62 1.458A7.7 7.7 0 0 0 3 7.558V11a1 1 0 0 0 1 1z"
      fill="#ffc4a0"
    />
  </svg>
)
