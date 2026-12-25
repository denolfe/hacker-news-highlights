// @ts-nocheck - Remotion uses Webpack which has different module resolution than Node ESM
import React from 'react'
import { Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion'

import { BACKGROUND_COLOR } from '../constants'

type BrandingProps = {
  durationSeconds: number
}

const FADE_SECONDS = 1 / 3

export const Branding: React.FC<BrandingProps> = ({ durationSeconds }) => {
  const { fps, width, height } = useVideoConfig()
  const time = useCurrentFrame() / fps

  const fadeOut = interpolate(time, [durationSeconds - FADE_SECONDS, durationSeconds], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })

  const fadeIn = interpolate(time, [0, FADE_SECONDS], [0, 1], { extrapolateRight: 'clamp' })
  const opacity = Math.min(fadeIn, fadeOut)

  const coverSize = 700

  return (
    <div
      style={{
        width,
        height,
        backgroundColor: BACKGROUND_COLOR,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Img
        src={staticFile('cover.png')}
        style={{
          width: coverSize,
          height: coverSize,
          objectFit: 'contain',
          opacity,
        }}
      />
    </div>
  )
}
