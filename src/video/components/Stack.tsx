// @ts-nocheck - Remotion uses Webpack which has different module resolution than Node ESM
import React from 'react'
import { AbsoluteFill } from 'remotion'

import { ENTER_EASING, mix, progress } from '../motion'

const ENTER_DURATION = 0.6
const GAP = 32

type StackProps = {
  /** Omit to show what is behind the texts */
  background?: string
  /** Opacity of the texts before the newest one */
  earlierOpacity?: number
  items: { at: number; text: string }[]
  renderItem: (text: string) => React.ReactNode
  time: number
}

/**
 * Stacks texts as they are spoken, and dims the earlier ones. The stack is centered while it fits
 * and grows past the top edge when it does not, so the newest text is always fully visible.
 */
export const Stack: React.FC<StackProps> = ({
  background,
  earlierOpacity = 0.45,
  items,
  renderItem,
  time,
}) => (
  <AbsoluteFill style={{ background, color: '#1a1a1a', justifyContent: 'flex-end' }}>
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
      {items.map((item, index) => {
        const enter = progress({
          at: item.at,
          duration: ENTER_DURATION,
          easing: ENTER_EASING,
          time,
        })
        const next = items[index + 1]
        const dim = next ? progress({ at: next.at, duration: ENTER_DURATION, time }) : 0
        return (
          // A grid row below 1fr takes that share of its content height, so the stack grows smoothly
          <div key={item.at} style={{ display: 'grid', gridTemplateRows: `${enter}fr` }}>
            <div style={{ minHeight: 0, opacity: enter * mix(1, earlierOpacity, dim) }}>
              <div style={{ padding: `${GAP / 2}px 0` }}>{renderItem(item.text)}</div>
            </div>
          </div>
        )
      })}
    </div>
  </AbsoluteFill>
)
