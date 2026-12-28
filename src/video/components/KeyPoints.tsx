// @ts-nocheck - Remotion uses Webpack which has different module resolution than Node ESM
import React from 'react'

import type { StoryScenes } from '../types'

import { ORANGE, PAPER_COLOR } from '../constants'
import { Stack } from './Stack'

type KeyPointsProps = {
  points: StoryScenes['keyPoints']
  time: number
}

/** The summary, sentence by sentence, for a story without an image. */
export const KeyPoints: React.FC<KeyPointsProps> = ({ points, time }) => (
  <Stack
    background={PAPER_COLOR}
    items={points}
    renderItem={text => (
      <div
        style={{
          borderLeft: `6px solid ${ORANGE}`,
          paddingLeft: 36,
          fontSize: 44,
          lineHeight: 1.35,
          fontWeight: 500,
          overflowWrap: 'anywhere',
          textWrap: 'pretty',
        }}
      >
        {text}
      </div>
    )}
    time={time}
  />
)
