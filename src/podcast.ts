import { EPISODE_TITLE_SEPARATOR, getEpisodeDatePrefix } from '@/utils/episodeDate.js'
import { log } from '@/utils/log.js'
import fs from 'fs/promises'

const showId = '60573'
const baseUrl = 'https://api.transistor.fm/v1'

export async function uploadPodcast(args: {
  audioFilePath: string
  title: string
  showNotes: string
  /** Release episode at this time via Transistor scheduled publish; omit to publish immediately */
  publishAt?: Date
}) {
  log.info('Uploading podcast...')
  const { audioFilePath, title, showNotes, publishAt } = args

  const headers = getTransistorHeaders()

  // Repeated right before upload to catch a concurrent run that published
  // after this run's pre-flight check.
  await assertNoEpisodeForToday()

  const filename = audioFilePath.split('/').pop()

  // Authorize upload
  log.info(`Authorizing upload for ${filename}...`)
  const authorizeRes = (await fetch(`${baseUrl}/episodes/authorize_upload?filename=${filename}`, {
    method: 'GET',
    headers,
  }).then(res => {
    log.info(`Authorize upload response: ${res.status}`)
    return res.json()
  })) as AuthorizeUploadResponse | undefined

  if (!authorizeRes?.data?.attributes) {
    log.info({ authorizeRes })
    throw new Error('Failed to authorize upload')
  }

  if (!authorizeRes.data.attributes.upload_url || !authorizeRes.data.attributes.audio_url) {
    log.info({ authorizeRes })
    throw new Error('Failed to authorize upload - missing URLs')
  }

  const {
    data: {
      attributes: { audio_url, upload_url },
    },
  } = authorizeRes

  // Upload file
  const fileData = await fs.readFile(audioFilePath)
  const uploadRes = await fetch(upload_url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'audio/mpeg',
    },
    body: new Uint8Array(fileData),
  })

  log.info({ uploadResOk: uploadRes.ok, uploadResStatus: uploadRes.status })

  if (!uploadRes.ok) {
    throw new Error(`Failed to upload file, status: ${uploadRes.status}, ${uploadRes.statusText}`)
  }

  log.info(`File uploaded successfully.`)

  // Create episode
  const episode: Episode = {
    show_id: showId,
    title,
    description: showNotes
      // Make all URLs clickable
      .replace(/(https?:\/\/\S+)/g, '<a href="$1">$1</a>')
      // Replace newlines with <br>
      .replace(/\n/g, '<br>'),
    audio_url,
    increment_number: true,
  }

  log.info(`Creating episode...`, episode)

  const podcastResponse = (await fetch(`${baseUrl}/episodes`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      episode,
    }),
  }).then(res => {
    log.info(`Create episode response: ${res.status}`)
    return res.json()
  })) as { data?: { id?: string } }

  const episodeId = podcastResponse?.data?.id

  if (!episodeId) {
    throw new Error('Failed to create episode')
  }
  log.info(`Created episode with ID: ${episodeId}`)

  const episodeUpdate = resolveEpisodeRelease(publishAt)

  if (episodeUpdate.status === 'scheduled') {
    log.info(`Scheduling episode for ${episodeUpdate.published_at}...`)
  } else if (episodeUpdate.published_at) {
    log.info(`Target ${episodeUpdate.published_at} already passed, publishing immediately`)
  } else {
    log.info('Publishing episode...')
  }

  const publishRes = await fetch(`${baseUrl}/episodes/${episodeId}/publish`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({
      id: episodeId,
      episode: episodeUpdate,
    }),
  })

  // Read as text so a non-JSON error body still reaches the logs
  const publishBody = await publishRes.text().catch(() => '')
  const publishJson = safeJsonParse(publishBody) as
    | { data?: { attributes?: { status?: string } } }
    | undefined
  const returnedStatus = publishJson?.data?.attributes?.status

  const isPublishSuccess =
    publishRes.ok && (returnedStatus === episodeUpdate.status || returnedStatus === 'published')

  if (!isPublishSuccess) {
    throw new Error(
      `Failed to publish episode ${episodeId}: HTTP ${publishRes.status}, returned status: ${returnedStatus}, body: ${publishBody || '<empty>'}`,
    )
  }

  log.info(`Episode ${episodeId} ${returnedStatus}`)
}

/**
 * One episode per Eastern calendar day. Any episode already carrying today's
 * date key means an earlier run got this far, so throw before doing any work
 * that would create a duplicate.
 */
export async function assertNoEpisodeForToday(): Promise<void> {
  const existing = await findEpisodeForToday()

  if (existing) {
    throw new Error(
      `Episode already exists for ${getEpisodeDatePrefix()}: id ${existing.id}, status ${existing.attributes?.status}. Refusing to create a duplicate.`,
    )
  }
}

/** Episode for the current Eastern calendar day, in any status, if one exists. */
export async function findEpisodeForToday(): Promise<EpisodeListEntry | undefined> {
  return findEpisodeForDate({ datePrefix: getEpisodeDatePrefix(), headers: getTransistorHeaders() })
}

/**
 * Release instruction for a target time, or immediate release when there is none.
 *
 * Transistor rejects `scheduled` with a published_at in the past (HTTP 400),
 * which a run that ends after the target time causes. Publishing with a past published_at is
 * supported, so a missed target releases now while keeping the intended
 * timestamp for a consistent release time in the feed.
 */
export function resolveEpisodeRelease(publishAt?: Date, now: Date = new Date()): EpisodeRelease {
  if (!publishAt) {
    return { status: 'published' }
  }

  const isTargetInFuture = publishAt.getTime() > now.getTime()

  return {
    status: isTargetInFuture ? 'scheduled' : 'published',
    published_at: publishAt.toISOString(),
  }
}

function getTransistorHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'x-api-key': process.env.TRANSISTOR_API_KEY ?? '',
  }
}

function safeJsonParse(body: string): unknown {
  try {
    return JSON.parse(body)
  } catch {
    return undefined
  }
}

/** Newest episode whose title carries `datePrefix`, in any status, if one exists. */
async function findEpisodeForDate(args: {
  datePrefix: string
  headers: Record<string, string>
}): Promise<EpisodeListEntry | undefined> {
  const { datePrefix, headers } = args
  const url = `${baseUrl}/episodes?show_id=${showId}&order=desc&pagination%5Bper%5D=10`

  const res = await fetch(url, { method: 'GET', headers })

  if (!res.ok) {
    throw new Error(`Failed to list episodes: HTTP ${res.status}`)
  }

  const json = (await res.json().catch(() => undefined)) as
    | { data?: EpisodeListEntry[] }
    | undefined

  return json?.data?.find(entry =>
    entry.attributes?.title?.startsWith(`${datePrefix}${EPISODE_TITLE_SEPARATOR}`),
  )
}

type EpisodeRelease = {
  status: 'published' | 'scheduled'
  published_at?: string
}

type EpisodeListEntry = {
  id?: string
  attributes?: {
    title?: string
    status?: string
  }
}

type Episode = {
  /** ID or Slug of the Show to add an episode to */
  show_id: string
  /** URL to an episode's new audio file */
  audio_url?: string
  /** Full text of the episode transcript */
  transcript_text?: string
  /** Episode author */
  author?: string
  /**
   * Longer episode description which may contain HTML and unformatted tags for chapters, people, supporters, etc
   *
   * WARNING: Must use HTML-formatted text for this field. Does not respect newlines.
   * */
  description?: string
  /** Episode contains explicit content */
  explicit?: boolean
  /** Episode artwork image URL */
  image_url?: string
  /** Comma-separated list of keywords */
  keywords?: string
  /** Episode number */
  number?: number
  /** Season number */
  season?: number
  /** Episode summary short description */
  summary?: string
  /** Full, trailer, or bonus episode */
  type?: 'bonus' | 'full' | 'trailer'
  /** Episode title */
  title: string
  /** Alternate episode URL overriding the share_url */
  alternate_url?: string
  /** YouTube video URL to be embedded on episode sharing pages and website pages */
  video_url?: string
  /** Private podcast email notifications override (defaults to Show setting) */
  email_notifications?: boolean
  /** Automatically set the number to the next episode number of the current season */
  increment_number: boolean
}

type AuthorizeUploadResponse = {
  data?: {
    id: string
    type: string
    attributes: {
      upload_url: string
      content_type: string
      expires_in: number
      audio_url: string
    }
  }
}
