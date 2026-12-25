// @ts-nocheck - Remotion uses Webpack which has different module resolution than Node ESM
import React from 'react'
import { AbsoluteFill, Img, staticFile, useVideoConfig } from 'remotion'

import type { StoryImage } from '../types'

import { PAGE_WIDTH, PANEL_WIDTH } from '../constants'
import { scrollDistance } from '../scroll'

const HOLD_SECONDS = 2
/** 55 browser pixels per second, a comfortable reading speed */
const SCROLL_SPEED = (55 * PANEL_WIDTH) / PAGE_WIDTH
const PICTURE_ZOOM_PER_SECOND = 0.0015

type PageProps = {
  image: StoryImage
  /** Seconds since the page is fully visible */
  time: number
}

export const Page: React.FC<PageProps> = ({ image, time }) => {
  const { height } = useVideoConfig()

  if (image.kind === 'picture') {
    return (
      <AbsoluteFill style={{ backgroundColor: '#0d0d0d', justifyContent: 'center' }}>
        <Img
          src={staticFile(image.file)}
          style={{
            width: '100%',
            transform: `scale(${1 + Math.max(0, time) * PICTURE_ZOOM_PER_SECOND})`,
          }}
        />
      </AbsoluteFill>
    )
  }

  const scroll = scrollDistance({
    maxDistance: image.panelHeight - height,
    speed: SCROLL_SPEED,
    time: time - HOLD_SECONDS,
  })
  return (
    <AbsoluteFill style={{ backgroundColor: '#fff' }}>
      <Img
        src={staticFile(image.file)}
        style={{ position: 'absolute', width: '100%', transform: `translateY(${-scroll}px)` }}
      />
    </AbsoluteFill>
  )
}
