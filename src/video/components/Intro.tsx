// @ts-nocheck - Remotion uses Webpack which has different module resolution than Node ESM
import React from 'react'
import { AbsoluteFill, interpolateColors, useCurrentFrame, useVideoConfig } from 'remotion'

import type { IntroChapter, StoryCard } from '../types'

import { PODCAST_NAME } from '../../podcastName'
import { BACKGROUND_COLOR, FULL_SCREEN_LEFT, FULL_SCREEN_SCALE, ORANGE } from '../constants'
import { interFont, monoFont } from '../fonts'
import { ENTER_EASING, mix, progress } from '../motion'
import { Backdrop } from './Backdrop'
import { getFirstTitleLineOffset, getTitleFontSize, Headline } from './Headline'
import { getPageCamera, getWideCamera, mixCameras, PageWall } from './PageWall'

const MAX_ROWS = 10
const LIST_LEFT = 90
const LIST_TOP = 200
const ROW_HEIGHT = 84
const ROW_TITLE_LEFT = 180
/** Ends before the highlighted page starts */
const ROW_TITLE_WIDTH = 850
const ROW_FONT_SIZE = 35
/** The glass is solid behind the text and fades out before the highlighted page */
const GLASS_FADE_START = 970
const GLASS_WIDTH = 1130
/** Horizontal center of the pages next to the list */
const WALL_CENTER = 1500
const LEAVE_DURATION = 0.95

type IntroProps = {
  /** Card of the story that follows, which the first headline turns into */
  nextCard?: StoryCard
} & Omit<IntroChapter, 'type'>

export const Intro: React.FC<IntroProps> = ({ dateLabel, nextCard, scenes, stories }) => {
  const { fps } = useVideoConfig()
  const time = useCurrentFrame() / fps
  const { highlights, leaveAt, listAt } = scenes

  const appear = (at: number, duration = 0.35) =>
    progress({ at, duration, easing: ENTER_EASING, time })
  const list = progress({ at: listAt, duration: 0.8, time })
  const highlight = (row: number) => {
    const index = highlights.findIndex(item => item.row === row)
    return index === -1
      ? 0
      : appear(highlights[index].at) * (1 - appear(highlights[index + 1]?.at ?? leaveAt))
  }
  const firstAt = highlights[0]?.at ?? leaveAt
  const focus = progress({ at: firstAt - 0.45, duration: 1, time })
  const camera = highlights.reduce(
    (from, { row, at }) => {
      const zoom = 1.22 + Math.max(0, time - at) * 0.008
      const to = getPageCamera({ focus, row, screenX: WALL_CENTER, zoom })
      return mixCameras(from, to, progress({ at: at - 0.45, duration: 1, time }))
    },
    getWideCamera({ screenX: mix(1130, WALL_CENTER - 20, list), time }),
  )

  return (
    <AbsoluteFill
      style={{ backgroundColor: BACKGROUND_COLOR, color: '#fff', fontFamily: interFont }}
    >
      <PageWall
        camera={camera}
        focus={focus}
        highlight={highlight}
        stories={stories.slice(0, MAX_ROWS)}
        time={time}
      />
      <AbsoluteFill
        style={{
          background: `linear-gradient(90deg, ${BACKGROUND_COLOR} 30%, ${BACKGROUND_COLOR}00 66%)`,
          opacity: 1 - list,
        }}
      />
      <Glass slideIn={list} />
      <div style={{ opacity: 1 - appear(leaveAt) }}>
        <PodcastName dateLabel={dateLabel} listAt={listAt} time={time} />
        {stories.slice(0, MAX_ROWS).map(({ title }, row) => (
          <Row
            enter={appear(listAt + 0.65 + row * 0.12, 0.45)}
            highlight={highlight(row)}
            // The moving headline replaces the first row
            isHidden={row === 0 && Boolean(nextCard) && time >= leaveAt}
            key={row}
            opacity={mix(1, 0.34, appear(firstAt, 0.4) * (1 - highlight(row)))}
            row={row}
            title={title}
          />
        ))}
      </div>
      {nextCard && time >= leaveAt ? <FirstHeadline card={nextCard} time={time - leaveAt} /> : null}
    </AbsoluteFill>
  )
}

const Glass: React.FC<{ slideIn: number }> = ({ slideIn }) => {
  const mask = `linear-gradient(90deg, #000 ${GLASS_FADE_START}px, ${getFadeStops()})`
  return (
    <div
      style={{
        position: 'absolute',
        width: GLASS_WIDTH,
        height: '100%',
        background: '#141414b8',
        backdropFilter: 'blur(36px) saturate(1.5)',
        maskImage: mask,
        WebkitMaskImage: mask,
        transform: `translateX(${mix(-GLASS_WIDTH - 100, 0, slideIn)}px)`,
      }}
    />
  )
}

/** Eases both ends of the fade, because a linear one shows a visible line where it starts. */
function getFadeStops(): string {
  return [0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1]
    .map(position => {
      const alpha = 1 - position * position * (3 - 2 * position)
      return `rgba(0, 0, 0, ${alpha}) ${mix(GLASS_FADE_START, GLASS_WIDTH, position)}px`
    })
    .join(', ')
}

/** Start of the last word of the podcast name when it is on one line, at the full-screen size */
const LAST_WORD_LEFT = 975

type PodcastNameProps = { dateLabel: null | string; listAt: number; time: number }

/** Fills the screen in two lines, then moves up and becomes the header of the list. */
const PodcastName: React.FC<PodcastNameProps> = ({ dateLabel, listAt, time }) => {
  const lastSpace = PODCAST_NAME.lastIndexOf(' ')
  const move = progress({ at: listAt, duration: 0.9, time })
  // The last word moves sideways before it moves up, so that the words do not overlap
  const sideways = progress({ at: listAt - 0.1, duration: 0.5, time })
  const up = progress({ at: listAt + 0.2, duration: 0.6, time })
  const enter = (at: number) => progress({ at, duration: 0.5, easing: ENTER_EASING, time })
  const left = mix(FULL_SCREEN_LEFT, LIST_LEFT, move)

  return (
    <>
      <div
        style={{
          position: 'absolute',
          left,
          top: mix(300, 52, move),
          fontFamily: monoFont,
          fontSize: 52,
          lineHeight: 1.2,
          color: ORANGE,
          whiteSpace: 'nowrap',
          transform: `scale(${mix(1, 0.55, move)})`,
          transformOrigin: 'left top',
          opacity: enter(0.1),
        }}
      >
        {dateLabel}
      </div>
      <div
        style={{
          position: 'absolute',
          left,
          top: mix(392, 94, move) + mix(24, 0, enter(0.25)),
          fontWeight: 800,
          fontSize: 150,
          lineHeight: 1,
          letterSpacing: '-0.03em',
          whiteSpace: 'nowrap',
          transform: `scale(${mix(1, 0.36, move)})`,
          transformOrigin: 'left top',
          opacity: enter(0.25),
        }}
      >
        <span style={{ position: 'absolute' }}>{PODCAST_NAME.slice(0, lastSpace)}</span>
        <span
          style={{
            position: 'absolute',
            left: LAST_WORD_LEFT * sideways,
            top: mix(162, 0, up),
          }}
        >
          {PODCAST_NAME.slice(lastSpace + 1)}
        </span>
      </div>
    </>
  )
}

type RowProps = {
  enter: number
  highlight: number
  isHidden: boolean
  opacity: number
  row: number
  title: string
}

const Row: React.FC<RowProps> = ({ enter, highlight, isHidden, opacity, row, title }) => (
  <div
    style={{
      position: 'absolute',
      top: LIST_TOP + row * ROW_HEIGHT,
      width: '100%',
      height: ROW_HEIGHT,
      lineHeight: `${ROW_HEIGHT}px`,
      whiteSpace: 'nowrap',
      opacity: isHidden ? 0 : enter * opacity,
      transform: `translateY(${mix(40, 0, enter)}px)`,
    }}
  >
    <div
      style={{
        position: 'absolute',
        top: 9,
        bottom: 9,
        width: 14 * highlight,
        background: ORANGE,
      }}
    />
    <span
      style={{
        position: 'absolute',
        left: LIST_LEFT,
        width: 56,
        textAlign: 'right',
        fontFamily: monoFont,
        fontSize: 38,
        color: interpolateColors(highlight, [0, 1], ['#999999', ORANGE]),
      }}
    >
      {row + 1}
    </span>
    <span
      style={{
        position: 'absolute',
        left: ROW_TITLE_LEFT,
        width: ROW_TITLE_WIDTH,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        fontWeight: 800,
        fontSize: ROW_FONT_SIZE,
        letterSpacing: '-0.02em',
      }}
    >
      {title}
    </span>
  </div>
)

/** Moves the first headline from its row to its place on the title card. */
const FirstHeadline: React.FC<{ card: StoryCard; time: number }> = ({ card, time }) => {
  const move = progress({ at: 0, duration: LEAVE_DURATION, time })
  const rowScale = ROW_FONT_SIZE / getTitleFontSize(card.title)
  const rowTop = LIST_TOP + ROW_HEIGHT / 2 - rowScale * getFirstTitleLineOffset(card.title)

  return (
    <>
      <Backdrop file={card.image?.backdropFile ?? null} opacity={move} />
      <Headline
        card={card}
        rowStyle={index => ({
          opacity:
            index === 1
              ? 1
              : progress({
                  at: LEAVE_DURATION - 0.1 + index * 0.1,
                  duration: 0.45,
                  easing: ENTER_EASING,
                  time,
                }),
        })}
        style={{
          left: mix(ROW_TITLE_LEFT, FULL_SCREEN_LEFT, move),
          top: `calc(${rowTop * (1 - move)}px + ${50 * move}%)`,
          transform: `scale(${mix(rowScale, FULL_SCREEN_SCALE, move)}) translateY(${-50 * move}%)`,
          transformOrigin: 'left top',
        }}
      />
    </>
  )
}
