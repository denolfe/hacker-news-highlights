// @ts-nocheck - Remotion uses Webpack which has different module resolution than Node ESM
import React from 'react'
import { AbsoluteFill, Img, staticFile } from 'remotion'

import type { StoryPreview } from '../types'

import { ENTER_EASING, mix, progress } from '../motion'

const COLUMNS = 5
export const WALL_PAGE_WIDTH = 600
export const WALL_PAGE_HEIGHT = 660
const GAP = 44
/** Grid position of each list row, so that the camera travels between the first stories */
const GRID_POSITIONS = [6, 2, 8, 0, 1, 3, 4, 5, 7, 9]
/** Column gap next to a highlighted page, so that the page to its left is behind the list */
const FOCUS_COLUMN_GAP = 150

/** Shows the point (x, y) of the wall at the given screen position */
export type Camera = { x: number; y: number; scale: number; rotation: number; screenX: number }

type PageWallProps = {
  camera: Camera
  /** How much each story is highlighted, by list row */
  highlight: (row: number) => number
  /** 0 = an even wall, 1 = one page stands apart and the others are darker */
  focus: number
  stories: StoryPreview[]
  time: number
}

/** All pages of the episode on a wall. Repeats stories when there are too few to fill it. */
export const PageWall: React.FC<PageWallProps> = ({ camera, focus, highlight, stories, time }) => (
  <div
    style={{
      position: 'absolute',
      left: camera.screenX,
      top: '50%',
      transform: `scale(${camera.scale}) rotate(${camera.rotation}deg)`,
    }}
  >
    <div style={{ position: 'absolute', transform: `translate(${-camera.x}px, ${-camera.y}px)` }}>
      {GRID_POSITIONS.map((position, i) => {
        const story = stories[i % stories.length]
        const lit = i < stories.length ? highlight(i) : 0
        const center = getPageCenter({ focus, row: i })
        const enter = progress({
          at: 0.05 + (position % COLUMNS) * 0.08,
          duration: 0.7,
          easing: ENTER_EASING,
          time,
        })
        return (
          <div
            key={position}
            style={{
              position: 'absolute',
              left: center.x - WALL_PAGE_WIDTH / 2,
              top: center.y - WALL_PAGE_HEIGHT / 2,
              width: WALL_PAGE_WIDTH,
              height: WALL_PAGE_HEIGHT,
              overflow: 'hidden',
              borderRadius: 12,
              background: '#2b2b2b',
              opacity: enter,
              transform: `translateY(${mix(140, 0, enter)}px)`,
            }}
          >
            <PagePreview story={story} />
            <AbsoluteFill
              style={{ background: '#111', opacity: mix(mix(0.45, 0.72, focus), 0, lit) }}
            />
          </div>
        )
      })}
    </div>
  </div>
)

const PagePreview: React.FC<{ story: StoryPreview }> = ({ story: { image, title } }) => {
  if (!image) {
    return (
      <div
        style={{
          padding: 50,
          fontWeight: 800,
          fontSize: 60,
          lineHeight: 1.14,
          letterSpacing: '-0.02em',
          overflowWrap: 'anywhere',
        }}
      >
        {title}
      </div>
    )
  }
  if (image.kind === 'picture') {
    return (
      <AbsoluteFill style={{ justifyContent: 'center' }}>
        <Img
          src={staticFile(image.backdropFile)}
          style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover' }}
        />
        <Img src={staticFile(image.file)} style={{ position: 'relative', width: '100%' }} />
      </AbsoluteFill>
    )
  }
  return <Img src={staticFile(image.file)} style={{ width: '100%' }} />
}

/** Slow sideways drift over the whole wall. */
export function getWideCamera(params: { screenX: number; time: number }): Camera {
  return {
    x: (COLUMNS * (WALL_PAGE_WIDTH + GAP)) / 2 - 30 + params.time * 26,
    y: WALL_PAGE_HEIGHT + GAP / 2,
    scale: 0.86,
    rotation: -7,
    screenX: params.screenX,
  }
}

/** Centers the page of a list row at the given screen position. */
export function getPageCamera(params: {
  focus: number
  row: number
  screenX: number
  zoom: number
}): Camera {
  const { focus, row, screenX, zoom } = params
  return { ...getPageCenter({ focus, row }), scale: zoom, rotation: 0, screenX }
}

export function mixCameras(from: Camera, to: Camera, amount: number): Camera {
  return {
    x: mix(from.x, to.x, amount),
    y: mix(from.y, to.y, amount),
    scale: mix(from.scale, to.scale, amount),
    rotation: mix(from.rotation, to.rotation, amount),
    screenX: mix(from.screenX, to.screenX, amount),
  }
}

function getPageCenter(params: { focus: number; row: number }): { x: number; y: number } {
  const position = GRID_POSITIONS[params.row]
  const columnGap = mix(GAP, FOCUS_COLUMN_GAP, params.focus)
  return {
    x: (position % COLUMNS) * (WALL_PAGE_WIDTH + columnGap) + WALL_PAGE_WIDTH / 2,
    y: Math.floor(position / COLUMNS) * (WALL_PAGE_HEIGHT + GAP) + WALL_PAGE_HEIGHT / 2,
  }
}
