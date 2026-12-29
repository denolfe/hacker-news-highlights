/**
 * TTS has issues with specific terms and patterns. This function replaces them with phonetic alternatives.
 */
export function adjustPronunciation(text: string): string {
  // Preserve SSML break tags verbatim. The rules below would corrupt their
  // decimal time values (e.g. `0.5s` -> `0-point-5s`), which ElevenLabs then
  // silently drops. Split keeps the captured tags in the array at odd indices.
  return text
    .split(/(<break\b[^>]*?\/?>)/i)
    .map((segment, i) => (i % 2 === 0 ? applyPronunciationRules(segment) : segment))
    .join('')
}

function applyPronunciationRules(text: string): string {
  return (
    text
      .replace(/(?<=Source: )\S+\b/g, source => {
        return (
          source
            // Prevent pronouncing dashes in URLs
            .replace(/-/g, ' ')

            // news.ycombinator.com -> Hacker News
            .replace(/\bnews\.ycombinator\.com/gi, 'hacker news')

            // Sites with paywalls do not return a siteName/byline.
            .replace(/\bnytimes\.com\b/gi, 'The New York Times')
            .replace(/\bwsj\.com\b/gi, 'The Wall Street Journal')
        )
      })

      // Add any pronunciation replacements here
      .replace(/\bgui(s)?\b/gi, (_, s) => 'gooey' + (s ? 's' : ''))
      .replace(/\btui(s)?\b/gi, (_, s) => 'tooey' + (s ? 's' : ''))
      .replace(/\bgzip\b/gi, 'jee-zip')
      .replace(/\bpostgresql\b/gi, 'postgressQL')
      .replace(/\bregex\b/gi, 'rehj-X')
      .replace(/\browid\b/gi, 'row ID')
      .replace(/\bsql\b/gi, 'sequel')
      .replace(/\bsqlite\b/gi, 'SQ-lite')
      .replace(/\bwasm\b/gi, 'wahz-um')
      .replace(/\bmemecoin\b/gi, 'meme-coin')
      .replace(/\bvram\b/gi, 'vee-ram')
      .replace(/\bcodegen\b/gi, 'code-gen')
      .replace(/\bbluesky\b/gi, 'blue-sky')
      .replace(/\bgnu\b/gi, 'guh-new')
      .replace(/\bffmpeg\b/gi, 'FFM-peg')
      .replace(/\bC#/gi, 'C-Sharp')
      .replace(/\bF#/gi, 'F-Sharp')
      .replace(/\bredis\b/gi, 'red-iss')
      .replace(/\bsystemd\b/gi, 'system D')
      .replace(/\bnas\b/gi, 'nazz')
      .replace(/\bfreenas\b/gi, 'freenazz')
      .replace(/\bnginx\b/gi, 'engine-X')
      .replace(/\bocaml\b/gi, 'O-Camel')
      .replace(/\bwysiwyg\b/gi, 'wizzy-wig')
      .replace(/\bascii\b/gi, 'askee')
      .replace(/\bmonorepo\b/gi, 'mono-ree-poh')
      .replace(/\bmacos\b/gi, 'mack-OS') // "mac OS" still gets pronounced incorrectly
      .replace(/\bimgur\b/gi, 'imager')
      .replace(/\bmixpanel\b/gi, 'mix-panel')
      .replace(/\bjpeg\b/gi, 'J-peg')
      .replace(/\bpypi\b/gi, 'pie-pie')
      .replace(/\bpypy\b/gi, 'pie-pie')
      .replace(/\bsha\b/gi, 'shah')
      .replace(/\bmeta\b/gi, 'med-uh')
      .replace(/\bkimi\b/gi, 'kimmy') // TTS intermittently says "keemee", mostly at the end of a sentence
      .replace(/\bcuda\b/gi, 'coo-duh')
      .replace(/\bCUDA(?=[A-Z])/g, 'coo-duh ') // Fused product names, e.g. CUDASW++
      .replace(/~(\d+)%/g, '~$1 percent')

      // Number sign (e.g., "Issue #10" -> "Issue number 10"), which TTS reads as "hash".
      // Skips URL fragments, HTML entities, and hex colors
      .replace(/(?<![\w/&])#(?=[1-9]\d*\b)/g, 'number ')

      // SWE (software engineering), often fused into names like DeepSWE or SWEbench.
      // Case-sensitive so words like "answer" and "Sweden" are untouched.
      .replace(/(?<![A-Z])([a-z])?SWE(?![A-Z])([a-z])?/g, (_, before, after) => {
        return (before ? before + ' ' : '') + 'swee' + (after ? '-' + after : '')
      })

      // Grok
      .replace(/\bgrok\b/gi, 'grock')
      .replace(/\bgrok(\d)\b/gi, 'grock $1')

      // Common tlds domains - replace ',' with '-dot-'
      .replace(
        // eslint-disable-next-line regexp/no-unused-capturing-group
        /\b\w*\.(com|org|net|io|dev|app|gg|tech|online|store|shop|blog|website|page|space|site|design|art|info|xyz|club|live|news|today|world|zone|center|company|global|group|international|life|systems|works|codes|email|media|solutions|studio|academy|agency|business|careers|digital|education|events|exchange|expert|guru|institute|marketing|partners|services|support|tools|training|ventures)(?=,)/g,
        match => match.replaceAll('.', '-dot-'),
      )

      // Words ending in '.js' to pronunce acronym JS, common for frameworks and libraries
      .replace(/\b(\w+)\.js\b/gi, (_, p1) => {
        return p1 + ' JS'
      })

      // Words ending in '.sh' to be pronounced "dot SH", common for frameworks and libraries
      .replace(/\b(\w+)\.sh\b/gi, (_, p1) => {
        return p1 + ' dot SH'
      })

      // Replace abbreviations followed by apostrophe or comma with hyphen ie. U.S.'s -> U-S's or U.S., -> U-S,
      .replace(/\b([A-Z](?:\.[A-Z])+)\.('s|,)/g, (_, p1, p2) => {
        return p1.replace(/\./g, '-') + p2
      })

      // Insert a space in words that end with an acronym. Ex. "OpenAI" -> "Open AI", "macOS" -> "mac OS"
      .replace(/\b([a-z]+(?:[A-Z][a-z]+)?|[A-Z][a-z]+)([A-Z]{2,})\b/g, (_, p1, p2) => {
        return p1 + ' ' + p2
      })

      // Token generation rates (e.g., "100T/s" -> "100 tokens per second")
      .replace(/(\d)\s?(?:t|tok)\/s\b/gi, '$1 tokens per second')

      // Convert version numbers (e.g., "GPT-5.2" -> "GPT-5-point-2", "4.0.0" -> "4-point-0-point-0")
      // Skips currency amounts ("$2.5M", "$10.50") since TTS normalizes those itself
      .replace(/(?<!\$)\b[a-z0-9-]+(?:\.\d+)+/gi, match => {
        // Replace all dots with "-point-"
        return match.replace(/\./g, '-point-')
      })

      // Build number after a version (e.g., "v4 point 1 1214" -> "v4 point 1, 1214"), which TTS runs together
      .replace(/(\bpoint[ -]\d+) (?=\d{4}\b)/g, '$1, ')

      // For words with a '.' followed by a comma, ElevenLabs pronounces the word 'comma'.
      // Replace all '.' with '-' to prevent this
      .replace(/(?<!\$)\b\w[\w|.]+(?=,)\b/g, match => match.replaceAll('.', '-'))

      // Remove any special characters that will never be pronounced properly such as "•" or "|"
      .replace(/[•|]/g, '')
  )
}
