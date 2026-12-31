# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Daily podcast generator that summarizes top 10 Hacker News posts using AI and text-to-speech. Audio is generated via OpenAI TTS or ElevenLabs and published to Transistor.fm podcast host. Optionally generates YouTube-ready video with story screenshots and chapter timestamps.

## Terminology

- Story - A Hacker News post (article, link, or discussion)
- Episode - A podcast episode covering the top stories
- Intro - Short AI-generated introduction for the episode mentioning the top 3 headlines
- Summary - AI-generated summary of a story's content and top comments

## Development Commands

Node and pnpm versions are pinned in `mise.toml` (local and CI). Run `mise install` before `pnpm install`. Dependency build-script approvals live in `pnpm-workspace.yaml` (`allowBuilds`).

```bash
# Run the podcast generator
pnpm start

# Run tests
pnpm test              # Run all tests once
pnpm test:watch        # Run tests in watch mode
pnpm test:screenshots  # Manual screenshot capture verification

# Type checking and linting
pnpm build             # TypeScript type check (no output)
pnpm lint              # ESLint check
pnpm lint:fix          # ESLint with auto-fix
pnpm format            # Format with Prettier

# Cache management (cache/ directory stores intermediate data)
pnpm clean:all         # Remove all cached data and output
pnpm clean:cache       # Remove all cache files
pnpm clean:stories     # Remove cached story data
pnpm clean:summaries   # Remove cached summaries and intros
pnpm clean:audio       # Remove cached MP3 files
pnpm clean:screenshots # Remove cached screenshot images
pnpm clean:output      # Remove output files
pnpm clean:video       # Remove video output files
```

## CLI Arguments

The main script accepts several flags via minimist. **Do not use `--` separator** — pass flags directly to `pnpm start`:

```bash
# Generate podcast with custom story count
pnpm start --count 5

# Preview stories without generating podcast
pnpm start --preview

# Skip audio generation
pnpm start --no-audio

# Publish to podcast host (otherwise only publishes in CI)
pnpm start --publish

# Summarize a specific HN story by ID
pnpm start --storyId 12345

# Parse and summarize arbitrary URL
pnpm start --summarizeLink https://example.com

# Generate audio from arbitrary text
pnpm start --textToAudio "Some text to speak"

# Generate video alongside audio
pnpm start --video

# Video generation shorthand
pnpm start:video

# Render the video of an episode that CI already published. No new summaries or speech, no publish
gh run download <run-id> -n output-and-cache -D <dir>
pnpm start --videoFrom <dir>

# Test intro generation with specific story IDs (requires exactly 3)
pnpm start --testIntro 123,456,789

# Test screenshot capture for a single URL
pnpm start --testScreenshot https://example.com

# Benchmark video pipeline with predefined URLs
pnpm benchmark                    # Uses showcase (default)
pnpm benchmark:stress-test        # Uses challenging URLs
pnpm start --benchmark=data/custom.json  # Custom file
```

### Benchmark Data Files

- **`data/showcase-episode.json`** - Curated URLs with visually appealing screenshots (YouTube, GitHub, major tech blogs)
- **`data/benchmark-stress-test.json`** - Challenging URLs that test edge cases (paywalls, bot detection, varied layouts)

## Architecture

### Data Flow

1. **Fetch** (`src/hn/index.ts`) - Fetches top stories from HN Algolia API, filters previously covered stories, parses content via Readability
2. **Summarize** (`src/ai/index.ts`) - Generates summaries using OpenAI gpt-5.6-luna (low reasoning effort) with structured prompts for story content + comments
3. **Adjust Pronunciation** (`src/audio/adjustPronunciation.ts`) - Pattern-based text transformations for TTS mispronunciations
4. **Generate Audio** (`src/audio/index.ts`) - Converts text to speech via OpenAI or ElevenLabs, concatenates segments with ffmpeg
5. **Generate Video** (`src/video/index.ts`) - Optional: Captures screenshots of story URLs, renders video with Remotion, muxes audio with ffmpeg
6. **Publish** (`src/podcast.ts`) - Uploads to Transistor.fm API with show notes

### Key Modules

- **`src/index.ts`** - Entry point, orchestrates the full pipeline
- **`src/hn/`** - HN API integration, content parsing (Readability + JSDOM), PDF text extraction
- **`src/ai/`** - OpenAI integration for summarization, intro generation, episode title generation
- **`src/audio/`** - TTS integration (OpenAI/ElevenLabs), pronunciation adjustments, audio concatenation
- **`src/browser/`** - Shared Puppeteer browser config with stealth/adblocker plugins for content fetching and screenshots
- **`src/video/`** - Video generation with Remotion, Puppeteer screenshots, YouTube chapter timestamps
- **`src/video/domain-handlers/`** - Domain-specific screenshot handlers (YouTube thumbnails, GitHub repo cards, Twitter embeds)
- **`src/show-notes.ts`** - Generates `show-notes.txt` (episode description with links) and `transcript.txt` for output
- **`src/episode.ts`** - Saves and loads the episode data that the video needs, so a finished episode can be rendered later
- **`src/services.ts`** - TTS service factory (OpenAI vs ElevenLabs based on `VOICE_SERVICE` env)
- **`src/podcast.ts`** - Transistor.fm API client for episode upload/publish
- **`src/utils/cache.ts`** - File-based caching for summaries, audio segments, covered stories

### Caching Strategy

All intermediate data is cached to `cache/` directory to avoid redundant API calls:
- Story summaries: `cache/summary-{storyId}`
- Podcast intro: `cache/intro-{hash}`
- Episode title: `cache/title-{hash}`
- Audio segments: `cache/intro-{hash}.mp3`, `cache/story-{storyId}.mp3`
- Screenshots: `cache/screenshot-{storyId}.png` and `cache/screenshot-backdrop-{storyId}.png` (for video generation)
- Quotes for the video: `cache/quotes-{storyId}` (unmasked)
- Episode data for the video: `cache/episode.json` (segment order and story data, schema in `src/episode.ts`)
- Covered stories: `cache/covered-stories` (JSON array, also cached in GitHub Actions)

In CI, `cache/covered-stories` is restored/saved via GitHub Actions cache to prevent duplicate episodes.

### Path Aliases

TypeScript path alias `@/*` maps to `src/*` (configured in tsconfig.json, resolved via vite-tsconfig-paths in tests).

### Testing

Uses Vitest with path alias support. Test files use `.spec.ts` extension.

```bash
pnpm test src/audio/adjustPronunciation.spec.ts  # Run single test file
pnpm test:content                                 # Run integration tests (60s timeout)
pnpm tsx scripts/audit-story-fetch.ts             # Audit block page detection on all committed test sites
```

Integration tests (`*.integration.spec.ts`) run separately via `vitest.integration.config.ts` with longer timeouts for network requests.

## Environment Variables

Required:
- `OPENAI_API_KEY` - Required for AI summarization (always) and TTS (when using OpenAI)

Optional:
- `ELEVEN_LABS_API_KEY` - Required if `VOICE_SERVICE=elevenlabs`
- `TRANSISTOR_API_KEY` - Required to publish episodes (only in CI or with `--publish` flag)
- `VOICE_SERVICE` - `elevenlabs` or `openai` (defaults to openai)

See `.env.example` for template.

## ElevenLabs Voice

Settings are in `src/services.ts`. The `eleven_v4_turbo` model has limits that the API does not report as errors:

- It ignores the `speed` voice setting, so `src/audio/changeTempo.ts` speeds up the audio with ffmpeg
- It ignores `<break>` tags. Pauses come from punctuation and paragraphs
- The outros (`src/audio/outro*.mp3`) are recordings. After a voice change, record them again with `--textToAudio`

## Pronunciation Adjustments

TTS mispronunciations are fixed via pattern matching in `src/audio/adjustPronunciation.ts`. When adding new adjustments:

1. Add case-insensitive regex replacement to `adjustPronunciation()` function
2. Add test case to `src/audio/adjustPronunciation.spec.ts`
3. Common patterns include: acronyms, version numbers, domains, tech terms, currency/measurements

Pattern categories handled:
- Tech terms (SQL, GUI, regex, WASM, etc.)
- Version numbers (convert `.` to `-point-`)
- Domains ending in comma (replace `.` with `-dot-`)
- Acronyms before punctuation (U.S.'s → U-S's)
- Currency/measurements (converted to words in AI prompt, not adjustPronunciation)

## CI/CD

GitHub Actions workflow `generate-podcast.yml` runs daily. The only automatic trigger is a Raspberry Pi systemd timer that calls `workflow_dispatch` at 5:00am ET (90 minutes before release); the workflow has no `schedule` trigger because GitHub cron delivery is delayed by many hours or skipped (setup: `docs/raspberry-pi-trigger.md`, unit files and install script: `deploy/pi/`). A `concurrency` group queues overlapping runs, and a run exits 0 before fetching stories when today's episode already exists. Pi dispatches (`scheduled_release` input) set `SCHEDULED_RELEASE=true`, which makes the episode upload use Transistor scheduled publish targeting 6:30am Eastern (DST-aware, computed in `src/utils/publishTime.ts`). Other manual runs (workflow_dispatch or `--publish`) publish immediately. Workflow:
1. Restores `cache/covered-stories` from GitHub Actions cache
2. Runs `pnpm start` with env vars from secrets
3. Publishes episode automatically (CI env var triggers publish)
4. Updates covered-stories cache for next run
5. Renders the video if `scheduled_release` or `video` is true. If the render fails, the run fails, but steps 3 and 4 are already done
6. Uploads artifacts: `output-and-cache` (kept 7 days), `transcripts` (90 days), and `video` (14 days). CI does not upload the video to YouTube or Transistor

### Manual Workflow Dispatch

The workflow can be triggered manually with these options:
- **debug** - Enable debug mode
- **voice_service** - Choose `openai` or `elevenlabs` (default: elevenlabs)
- **skip_publish** - Skip publishing to podcast host (default: false; manual runs on `main` publish unless checked, other branches never publish)
- **video** - Render the episode video (default: false; always rendered when `scheduled_release` is true)
- **scheduled_release** - Release via Transistor scheduled publish at 6:30am ET (default: false; the Pi trigger sets true)

## Video Generation

Video output (`--video` flag) generates an MP4 alongside the podcast audio:

- **Intro**: The pages of all stories fill a wall behind the podcast name. Then the list of headlines appears, and the camera moves to the page of each story that the narrator mentions
- **Story scenes**: A full-screen title card shrinks to the side after 2 seconds, the page next to it scrolls when the narrator starts on the article, then the page stops and blurs behind Hacker News quotes
- **Screenshots**: Puppeteer captures the top of each story page as one tall image. A story without a usable page gets a fallback (see Stories without a page)
- **Outro**: The quotes of the last story fade to the top of its page, and the camera pulls back from it to the wall of all pages
- **Quotes**: One OpenAI request per story picks a comment passage for each comment sentence of the narration (about 0.15 cents per story)
- **Composition**: Remotion renders the scenes at 30 fps
- **Audio**: ffmpeg muxes the podcast audio into the final video
- **Output**: `output/output.mp4` and `output/youtube-chapters.txt`

### Setup

Puppeteer Chrome browser is installed automatically via `postinstall` script when running `pnpm install`.

### Video Architecture

```
src/video/
├── episodeVideo.ts    # Entry point - turns a finished episode into chapters and renders them
├── benchmarkVideo.ts  # Silent video from a list of URLs
├── index.ts           # renderVideo() - Remotion render and audio track
├── timeline.ts        # Chapter times from decoded audio lengths
├── narration.ts       # Splits the spoken text into sentences and finds its sections
├── speechTiming.ts    # Start time of each sentence, from pauses in the audio
├── introScenes.ts     # When each scene of the intro starts
├── storyScenes.ts     # When each scene of a story starts
├── quotes/            # Quote candidates, choice, checks, and word mask
├── screenshots.ts     # Chooses and captures the image of each story, with caching
├── storyPage.ts       # Remakes a page from the headline and text of a story
├── pdfPages.ts        # Renders the first pages of a PDF as one tall image
├── pageCleanup.ts     # Hides ads and known popups and consent banners before a capture
├── coveringLayers.ts  # Finds and hides any popup that covers the text of a page
├── blankImage.ts      # Finds captures that show an empty or mostly empty page
├── scroll.ts          # Page scroll position over time
├── domain-handlers/   # Images for YouTube, GitHub, and X instead of a page
├── composition.tsx    # Main Remotion composition
├── remotion-entry.tsx # Remotion registerRoot entry
├── previewChapters.ts # Sample data for `pnpm preview:video`
├── types.ts           # VideoChapter, VideoProps, scene and image types
└── components/
    ├── Story.tsx      # Story scenes: TitleCard.tsx, Page.tsx, KeyPoints.tsx, Comments.tsx
    ├── Stack.tsx      # Texts that appear one by one, for key points and comments
    ├── Intro.tsx      # Podcast name, list of headlines, move to the first story
    ├── PageWall.tsx   # Wall of story pages and its camera, for the intro
    ├── Headline.tsx   # Source, title and numbers of a story
    └── Outro.tsx      # Page wall with a closing line, uncovered by the last story
```

### Screenshot Capture

Uses puppeteer-extra with plugins for reliable screenshots:
- **Stealth plugin**: Bypasses Cloudflare and basic bot detection
- **Adblocker plugin**: Removes ads and trackers
- **CSS injection**: Hides consent popups (OneTrust, CookieYes, Usercentrics, etc.)
- **Consent banner search**: Hides floating boxes that mention cookies or privacy and have an accept or refuse button
- **JS evaluation**: Collapses empty ad placeholders, hides shadow DOM elements
- **Covering layers**: Hides floating layers that are painted above text or pictures, found with `elementsFromPoint()`. No list of names is needed. Popups in closed shadow roots are found too

The order of the steps in `removePopups()` (`screenshots.ts`) matters:

1. Make the window as high as the image, because some popups (Substack) open only when it grows
2. Hide covering layers, then count the lines of text that are still covered
3. Set the window back to 720 px, because sections that fill the window would stretch
4. Hide closed panels that wait below the window, and turn off transitions, because the capture resizes the page

The stealth evasion `iframe.contentWindow` is off (`src/browser/index.ts`). It returned the main window for inline frames, so font measuring scripts made whole pages 4000 px wide.

A page capture fails when:
- Page body text < 200 characters
- The captured image is blank, or one empty stretch is more than 60% of its height
- Something still covers 5 or more lines of text, or a modal is still open
- The page is blocked or an HTTP error (`loadUsablePage()` in `src/browser/fetchContent.ts`, shared with content fetching)

The episode report of each CI run lists the hidden layers and the rejected pages with the reason.

Test URLs and fixes documented in `scripts/test-screenshots.json`. Run `pnpm test:screenshots` to verify.

### Stories without a page

`planCaptures()` in `screenshots.ts` lists the images to try for each story:

- **PDF**: The first pages, stacked into one tall image that scrolls (`pdfPages.ts`). Blank pages are left out. A PDF link without `.pdf` is found when its page capture fails
- **Text post, or a failed page capture**: A page remade from the headline and text (`storyPage.ts`). The article text comes from the HTML in `cache/story-{storyId}`
- **No text (blocked site) or under 400 characters**: No image. The summary sentences appear in its place as they are spoken (`KeyPoints.tsx`). They use the summary as written, not the pronunciation spelling. A remade page never contains the summary, because it would look like the words of the site

### Quotes

- Quotes are exact text. The model returns sentence numbers, and code copies the sentences. An invalid answer gets one more request that explains the problem.
- Copied article text, links, slurs, and sentences over 280 characters are never offered to the model.
- Strong words are masked for display only (`quotes/language.ts`). Mild words stay.

### Video Timing

- Sentence times come from pauses in the finished audio, matched to sentence lengths. This works with both voice services and needs no timestamps from them.
- The intro prompt asks for "..." between its three stories. `introScenes.ts` splits the text there, and spaces the stories evenly when the separators are missing.
- The video has its own timeline, made from decoded audio lengths. Podcast chapter times come from MP3 headers and drift about 0.4 seconds over an episode.
- With `--publish --video`, a video failure after publish only logs a warning, and the command exits 0. CI renders with `--videoFrom` in a separate step, which exits with an error when the video fails.

### Remotion Notes

- Write animation times in seconds, not frames
- All Remotion packages must have the same exact version
- Remotion uses Webpack (not Node ESM) - components in `src/video/` use `@ts-nocheck` and imports without `.js` extensions
- Screenshots served via `publicDir` pointing to cache directory, loaded with `staticFile()`
