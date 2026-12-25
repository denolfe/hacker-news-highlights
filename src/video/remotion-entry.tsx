// @ts-nocheck - Remotion uses Webpack which has different module resolution than Node ESM
import React from 'react'
import { Composition, registerRoot } from 'remotion'

import type { VideoProps } from './types'

import { PodcastVideo } from './composition'
import { FPS, VIEWPORT_HEIGHT, VIEWPORT_WIDTH } from './constants'
import { PREVIEW_CHAPTERS } from './previewChapters'

export const RemotionRoot: React.FC = () => (
  <Composition
    calculateMetadata={({ props }: { props: VideoProps }) => ({
      durationInFrames: Math.max(1, Math.round((props.chapters.at(-1)?.end ?? 0) * FPS)),
    })}
    component={PodcastVideo}
    defaultProps={{ chapters: PREVIEW_CHAPTERS } satisfies VideoProps}
    durationInFrames={1}
    fps={FPS}
    height={VIEWPORT_HEIGHT}
    id="PodcastVideo"
    width={VIEWPORT_WIDTH}
  />
)

registerRoot(RemotionRoot)
