// @ts-nocheck - Remotion uses Webpack which has different module resolution than Node ESM
import React from 'react'
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion'

import type { StoryPreview } from '../types'

import { PODCAST_NAME } from '../../podcastName'
import {
  BACKGROUND_COLOR,
  FULL_SCREEN_LEFT,
  ORANGE,
  PANEL_WIDTH,
  SIDE_CARD_WIDTH,
  STORY_END_DURATION,
} from '../constants'
import { interFont, monoFont } from '../fonts'
import { ENTER_EASING, mix, progress } from '../motion'
import { getPageCamera, getWideCamera, mixCameras, PageWall, WALL_PAGE_WIDTH } from './PageWall'

const MAX_PAGES = 10
/** A place on the wall that is still visible when the camera shows all pages */
const LAST_STORY_ROW = 2
const FADE_OUT_DURATION = 0.4
/** Later than the entrance of every page, so that the wall is complete from the start */
const WALL_COMPLETE_TIME = 10

type OutroProps = {
  durationSeconds: number
  /** True when the last story uncovers its page, which the camera then pulls back from */
  startsOnLastPage: boolean
  /** All stories, in the order they play */
  stories: StoryPreview[]
}

/** The page wall of the intro with a closing line. Starts below the last story, which uncovers it. */
export const Outro: React.FC<OutroProps> = ({ durationSeconds, startsOnLastPage, stories }) => {
  const { fps } = useVideoConfig()
  const time = useCurrentFrame() / fps

  const pullBack = startsOnLastPage ? progress({ at: 0.45, duration: 1.6, time }) : 1
  const darken = startsOnLastPage ? progress({ at: 0.9, duration: 1.1, time }) : 1
  const soften = startsOnLastPage ? progress({ at: 0.45, duration: 1.1, time }) : 1
  const enter = progress({ at: STORY_END_DURATION, duration: 0.5, easing: ENTER_EASING, time })
  const fadeOut = progress({
    at: durationSeconds - FADE_OUT_DURATION,
    duration: FADE_OUT_DURATION,
    time,
  })

  const focus = 1 - pullBack
  const wallStories = arrangeStories(stories)
  const lastRow = Math.min(LAST_STORY_ROW, wallStories.length - 1)

  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <AbsoluteFill
        style={{
          backgroundColor: BACKGROUND_COLOR,
          color: '#fff',
          fontFamily: interFont,
          opacity: 1 - fadeOut,
        }}
      >
        {wallStories.length > 0 ? (
          <PageWall
            camera={mixCameras(
              getPageCamera({
                focus,
                row: lastRow,
                screenX: SIDE_CARD_WIDTH + PANEL_WIDTH / 2,
                zoom: PANEL_WIDTH / WALL_PAGE_WIDTH,
              }),
              getWideCamera({ screenX: 1130, time }),
              pullBack,
            )}
            focus={focus}
            highlight={row => (row === lastRow ? 1 - darken : 0)}
            stories={wallStories}
            time={WALL_COMPLETE_TIME}
          />
        ) : null}
        <AbsoluteFill style={{ background: getSideGradient(soften) }} />
        <div
          style={{
            position: 'absolute',
            left: FULL_SCREEN_LEFT,
            top: 300,
            opacity: enter,
            transform: `translateY(${mix(24, 0, enter)}px)`,
          }}
        >
          <div style={{ fontFamily: monoFont, fontSize: 52, lineHeight: 1.2, color: ORANGE }}>
            Thank you for joining us
          </div>
          <div
            style={{
              width: 1100,
              marginTop: 24,
              fontWeight: 800,
              fontSize: 150,
              lineHeight: 1.08,
              letterSpacing: '-0.03em',
            }}
          >
            {PODCAST_NAME}
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  )
}

/** Turns the sharp edge of the side card into a soft one that also darkens the wall. */
function getSideGradient(soften: number): string {
  const solidEnd = mix(SIDE_CARD_WIDTH, 576, soften)
  const fadeEnd = mix(SIDE_CARD_WIDTH, 1267, soften)
  return `linear-gradient(90deg, ${BACKGROUND_COLOR} ${solidEnd}px, ${BACKGROUND_COLOR}00 ${fadeEnd}px)`
}

/** Moves the last story to its place on the wall. */
function arrangeStories(stories: StoryPreview[]): StoryPreview[] {
  const shown = stories.slice(-MAX_PAGES)
  const others = shown.slice(0, -1)
  return [...others.slice(0, LAST_STORY_ROW), ...shown.slice(-1), ...others.slice(LAST_STORY_ROW)]
}
