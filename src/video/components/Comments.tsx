// @ts-nocheck - Remotion uses Webpack which has different module resolution than Node ESM
import React from 'react'
import { AbsoluteFill } from 'remotion'

import type { StoryScenes } from '../types'

import { PANEL_WIDTH } from '../constants'
import { ENTER_EASING, mix, progress } from '../motion'

const ENTER_DURATION = 0.6
const GAP = 32

type CommentsProps = {
  quotes: StoryScenes['quotes']
  slideIn: number
  time: number
}

/**
 * Stacks the quotes. The stack is centered while it fits and grows past the top edge when it
 * does not, so the newest quote is always fully visible.
 */
export const Comments: React.FC<CommentsProps> = ({ quotes, slideIn, time }) => (
  <AbsoluteFill
    style={{
      background: '#f6f6ef',
      color: '#1a1a1a',
      justifyContent: 'flex-end',
      transform: `translateX(${mix(PANEL_WIDTH, 0, slideIn)}px)`,
    }}
  >
    <div
      style={{
        minHeight: '100%',
        flexShrink: 0,
        boxSizing: 'border-box',
        padding: `${64 - GAP / 2}px 72px`,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
      }}
    >
      {quotes.map((quote, index) => {
        const enter = progress({
          at: quote.at,
          duration: ENTER_DURATION,
          easing: ENTER_EASING,
          time,
        })
        const next = quotes[index + 1]
        const dim = next ? progress({ at: next.at, duration: ENTER_DURATION, time }) : 0
        return (
          // A grid row below 1fr takes that share of its content height, so the stack grows smoothly
          <div key={quote.at} style={{ display: 'grid', gridTemplateRows: `${enter}fr` }}>
            <div style={{ minHeight: 0, opacity: enter * mix(1, 0.45, dim) }}>
              <div
                style={{
                  background: '#fff',
                  borderRadius: 16,
                  boxShadow: '0 6px 28px #0000001a',
                  margin: `${GAP / 2}px 0`,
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
                  {quote.text}
                </div>
              </div>
            </div>
          </div>
        )
      })}
    </div>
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
