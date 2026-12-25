// @ts-nocheck - Remotion uses Webpack which has different module resolution than Node ESM
import React from 'react'
import { AbsoluteFill, Img, staticFile } from 'remotion'

import { BACKGROUND_COLOR, VIEWPORT_WIDTH } from '../constants'

type BackdropProps = {
  /** Blurred page image; null for a plain background */
  file: null | string
  opacity: number
}

/** Background of the full-screen title card. */
export const Backdrop: React.FC<BackdropProps> = ({ file, opacity }) => (
  <AbsoluteFill style={{ width: VIEWPORT_WIDTH, backgroundColor: BACKGROUND_COLOR, opacity }}>
    {file ? (
      <>
        <Img src={staticFile(file)} style={{ width: '100%', height: '100%' }} />
        <AbsoluteFill style={{ background: '#000000bf' }} />
      </>
    ) : null}
  </AbsoluteFill>
)
