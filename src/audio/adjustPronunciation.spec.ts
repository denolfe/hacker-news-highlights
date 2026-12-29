import { describe, test, expect } from 'vitest'
import { adjustPronunciation } from './adjustPronunciation.js'

describe('adjustPronunciation', () => {
  test('replaces hyphens in source line', () => {
    const input = 'Source: maxima-on-something.pages.dev'
    const expected = 'Source: maxima on something.pages.dev'
    expect(adjustPronunciation(input)).toBe(expected)
  })

  test('replaces nytimes.com with The New York Times', () => {
    const input = 'Source: nytimes.com'
    const expected = 'Source: The New York Times'
    expect(adjustPronunciation(input)).toBe(expected)
  })

  // Simple word replacements
  test.each([
    ['gui', 'gooey'],
    ['guis', 'gooeys'],
    ['tui', 'tooey'],
    ['tuis', 'tooeys'],
    ['gzip', 'jee-zip'],
    ['postgresql', 'postgress QL'],
    ['rowid', 'row ID'],
    ['sql', 'sequel'],
    ['sqlite', 'SQ-lite'],
    ['wasm', 'wahz-um'],
    ['memecoin', 'meme-coin'],
    ['vram', 'vee-ram'],
    ['codegen', 'code-gen'],
    ['bluesky', 'blue-sky'],
    ['gnu', 'guh-new'],
    ['ffmpeg', 'FFM-peg'],
    ['c#', 'C-Sharp'],
    ['f#', 'F-Sharp'],
    ['redis', 'red-iss'],
    ['systemd', 'system D'],
    ['nas', 'nazz'],
    ['freenas', 'freenazz'],
    ['nginx', 'engine-X'],
    ['ocaml', 'O-Camel'],
    ['wysiwyg', 'wizzy-wig'],
    ['ascii', 'askee'],
    ['monorepo', 'mono-ree-poh'],
    ['pypi', 'pie-pie'],
    ['pypy', 'pie-pie'],
  ])('replaces %s with %s', (input, expected) => {
    expect(adjustPronunciation(input)).toBe(expected)
    expect(adjustPronunciation(input.toUpperCase())).toBe(expected)
  })

  // Words containing '.' and followed by a comma
  test.each([
    ['Johnny.Decimal,', 'Johnny-Decimal,'],
    ['somedomain.com,', 'somedomain-dot-com,'],
    ['somedomain.org,', 'somedomain-dot-org,'],
    ['noperiod,', 'noperiod,'],
  ])(
    'words that contain "." and followed by comma should replace with hyphen: %s',
    (input, expected) => {
      expect(adjustPronunciation(input)).toBe(expected)
    },
  )

  // Special character removal
  test.each([
    ['•', ''],
    ['|', ''],
  ])(`removes special character: %s`, (input, expected) => {
    expect(adjustPronunciation(input)).toBe(expected)
  })

  test.each([
    ["U.S.'s", "U-S's"],
    ["U.S.A.'s", "U-S-A's"],
    ['U.S.,', 'U-S,'],
    ['U.S.A.,', 'U-S-A,'],
  ])(`replaces "." with "-": %s`, (input, expected) => {
    expect(adjustPronunciation(input)).toBe(expected)
  })

  test.each([
    ['Next.js', 'Next JS'],
    ['PDF.js', 'PDF JS'],
  ])('replaces .js suffix with pronouncable: %s', (input, expected) => {
    expect(adjustPronunciation(input)).toBe(expected)
  })

  test.each([['itter.sh', 'itter dot SH']])(
    'replace .sh suffix with pronouncable: %s',
    (input, expected) => {
      expect(adjustPronunciation(input)).toBe(expected)
    },
  )

  test.each([
    ['~14%', '~14 percent'],
    ['~100%', '~100 percent'],
  ])('converts tilde percent to pronouncable: %s', (input, expected) => {
    expect(adjustPronunciation(input)).toBe(expected)
  })

  test.each([
    ['OpenAI', 'Open AI'],
    ['FastVLM', 'Fast VLM'],
    ['row ID', 'row ID'], // no change
  ])('inserts space in words that end with an acronym: %s', (input, expected) => {
    expect(adjustPronunciation(input)).toBe(expected)
  })

  test.each([
    ['SWE', 'swee'],
    ['DeepSWE', 'Deep swee'],
    ['SWE-bench', 'swee-bench'],
    ['SWEbench', 'swee-bench'],
    ['ANSWER', 'ANSWER'], // no change
    ['Sweden', 'Sweden'], // no change
  ])('pronounces SWE acronym as "swee": %s', (input, expected) => {
    expect(adjustPronunciation(input)).toBe(expected)
  })

  test.each([
    ['Source: Kimi.', 'Source: kimmy.'],
    ['DeepSeek, GLM, and Kimi.', 'DeepSeek, GLM, and kimmy.'],
    ['Kimi’s larger models', 'kimmy’s larger models'],
    ['Kimi K3.1 Pro', 'kimmy K3-point-1 Pro'],
    ['Kimigayo', 'Kimigayo'], // no change
  ])('pronounces Kimi as "kimmy": %s', (input, expected) => {
    expect(adjustPronunciation(input)).toBe(expected)
  })

  test.each([
    ['Beating optimized CUDA with Rust', 'Beating optimized coo-duh with Rust'],
    ['the Cuda baseline', 'the coo-duh baseline'],
    ['CUDA’s compiler', 'coo-duh’s compiler'],
    ['CUDA-like', 'coo-duh-like'],
    ['CUDA 12.4', 'coo-duh 12-point-4'],
    ['faster than CUDASW++ 4.0', 'faster than coo-duh SW++ 4-point-0'],
    ['barracuda', 'barracuda'], // no change
    ['Barracuda Networks', 'Barracuda Networks'], // no change
  ])('pronounces CUDA as "coo-duh": %s', (input, expected) => {
    expect(adjustPronunciation(input)).toBe(expected)
  })

  test.each([
    ['Title: Paged Out Issue #10 [pdf].', 'Title: Paged Out Issue number 10 [pdf].'],
    ['the #1 story', 'the number 1 story'],
    ['PR (#123)', 'PR (number 123)'],
    ['Issue #10, released', 'Issue number 10, released'],
    ['C# 10', 'C-Sharp 10'], // language name, not a number sign
    ['#1e1e1e', '#1e1e1e'], // hex color, no change
    ['#000000', '#000000'], // hex color, no change
    ['example.com/page#10', 'example.com/page#10'], // URL fragment, no change
    ['#hashtag', '#hashtag'], // no change
  ])('reads "#" before a number as "number": %s', (input, expected) => {
    expect(adjustPronunciation(input)).toBe(expected)
  })

  test.each([
    ['gpt-5.2', 'gpt-5-point-2'], // case insensitive
    ['v1.2', 'v1-point-2'],
    ['Python 3.9', 'Python 3-point-9'],
    ['Node.js 20.5', 'Node JS 20-point-5'], // combines with .js pattern
    ['React 18.2', 'React 18-point-2'],
    ['Ruby 4.0.0', 'Ruby 4-point-0-point-0'],
    ['version 2.0', 'version 2-point-0'],
  ])('converts version numbers to use "-point-": %s', (input, expected) => {
    expect(adjustPronunciation(input)).toBe(expected)
  })

  test.each([
    ['Charging $2.5M for Records', 'Charging $2.5M for Records'],
    ['costs $10.50.', 'costs $10.50.'],
    ['costs $10.50, then', 'costs $10.50, then'],
    ['raised $1.4 billion', 'raised $1.4 billion'],
  ])('leaves currency amounts for TTS to normalize: %s', (input, expected) => {
    expect(adjustPronunciation(input)).toBe(expected)
  })

  test.each([
    ['DeepSeek v4 point 1 1214 Flash', 'DeepSeek v4 point 1, 1214 Flash'],
    ['DeepSeek v4.1 1214 Flash', 'DeepSeek v4-point-1, 1214 Flash'],
    ['Linux 7 point 4 added', 'Linux 7 point 4 added'],
    ['Linux 7 point 4 for 1000 users', 'Linux 7 point 4 for 1000 users'],
  ])('separates a version from the build number after it: %s', (input, expected) => {
    expect(adjustPronunciation(input)).toBe(expected)
  })

  test.each([
    ['at 100T/s.', 'at 100 tokens per second.'],
    ['at 100 T/s', 'at 100 tokens per second'],
    ['at 40t/s', 'at 40 tokens per second'],
    ['at 55 tok/s', 'at 55 tokens per second'],
    ['at 1.5T/s', 'at 1-point-5 tokens per second'],
  ])('expands token rates: %s', (input, expected) => {
    expect(adjustPronunciation(input)).toBe(expected)
  })

  test.each([
    ['<break time="0.5s" />', '<break time="0.5s" />'],
    ['<break time="1.5s" />', '<break time="1.5s" />'],
  ])('preserves SSML break tags verbatim: %s', (input, expected) => {
    expect(adjustPronunciation(input)).toBe(expected)
  })

  test('preserves break tag while still adjusting surrounding text', () => {
    const input = 'Python 3.9 is out. <break time="0.5s" /> Let us dive in.'
    const expected = 'Python 3-point-9 is out. <break time="0.5s" /> Let us dive in.'
    expect(adjustPronunciation(input)).toBe(expected)
  })
})
