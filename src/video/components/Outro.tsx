// @ts-nocheck - Remotion uses Webpack which has different module resolution than Node ESM
import React from 'react'
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion'

import type { StoryPreview } from '../types'
import type { Camera } from './PageWall'

import { PODCAST_NAME } from '../../podcastName'
import {
  BACKGROUND_COLOR,
  FULL_SCREEN_LEFT,
  ORANGE,
  PANEL_WIDTH,
  SIDE_CARD_WIDTH,
  STORY_END_DURATION,
  VIEWPORT_HEIGHT,
} from '../constants'
import { interFont, monoFont } from '../fonts'
import { ENTER_EASING, mix, progress } from '../motion'
import {
  getPageCamera,
  getWideCamera,
  mixCameras,
  PageWall,
  WALL_PAGE_HEIGHT,
  WALL_PAGE_WIDTH,
} from './PageWall'

const MAX_PAGES = 10
/** A place on the wall that is still visible when the camera shows all pages */
const LAST_STORY_ROW = 2
const FADE_OUT_DURATION = 0.4
/** Later than the entrance of every page, so that the wall is complete from the start */
const WALL_COMPLETE_TIME = 10

type OutroProps = {
  durationSeconds: number
  /** True when the last story ends on the top of its page, which the camera then pulls back from */
  startsOnLastPage: boolean
  /** All stories, in the order they play */
  stories: StoryPreview[]
}

/** The page wall of the intro with a closing line. Continues from the page of the last story. */
export const Outro: React.FC<OutroProps> = ({ durationSeconds, startsOnLastPage, stories }) => {
  const { fps } = useVideoConfig()
  const time = useCurrentFrame() / fps

  // The last story covers the outro until this time
  const startAt = STORY_END_DURATION
  const leavePage = (delay: number, duration: number) =>
    startsOnLastPage ? progress({ at: startAt + delay, duration, time }) : 1
  const pullBack = leavePage(0, 1.6)
  const darken = leavePage(0.4, 1.1)
  // Waits until the gradient is dark enough to read the name over a white page
  const enter = progress({
    at: startAt + (startsOnLastPage ? 0.4 : 0),
    duration: 0.5,
    easing: ENTER_EASING,
    time,
  })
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
              getPanelCamera({ focus, row: lastRow }),
              getWideCamera({ screenX: 1130, time }),
              pullBack,
            )}
            focus={focus}
            highlight={row => (row === lastRow ? 1 - darken : 0)}
            stories={wallStories}
            time={WALL_COMPLETE_TIME}
          />
        ) : null}
        <AbsoluteFill style={{ background: getSideGradient(leavePage(0, 1.1)) }} />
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

/** Shows the top of a page in the right panel, exactly as a story shows it. */
function getPanelCamera(params: { focus: number; row: number }): Camera {
  const zoom = PANEL_WIDTH / WALL_PAGE_WIDTH
  const camera = getPageCamera({ ...params, screenX: SIDE_CARD_WIDTH + PANEL_WIDTH / 2, zoom })
  return { ...camera, y: camera.y + (VIEWPORT_HEIGHT / zoom - WALL_PAGE_HEIGHT) / 2 }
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
