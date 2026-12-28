const STRONG_WORDS: [pattern: RegExp, replacement: string][] = [
  // Does not match "enshittification", a common technical term on Hacker News
  [/(?<=\b|bull|horse|dip|ape|bat)(s)hit/gi, '$1***'],
  [/(f)uck/gi, '$1***'],
  [/\b(a)ss(?=holes?\b)/gi, '$1**'],
  [/\b(b)itch/gi, '$1****'],
  [/\b(c)unt/gi, '$1***'],
]

const SLURS =
  /\b(?:retard(?:s|ed)?|nigg(?:er|a)s?|fag(?:s|got|gots)?|trann(?:y|ies)|dykes?|kikes?|spics?|chinks?|gooks?|wetbacks?|coons?|pakis?|(?:rag|towel)heads?)\b/i

/** Masks strong words for display. Mild words such as "damn" stay as they are. */
export function maskStrongWords(text: string): string {
  return STRONG_WORDS.reduce(
    (masked, [pattern, replacement]) => masked.replace(pattern, replacement),
    text,
  )
}

export function containsSlur(text: string): boolean {
  return SLURS.test(text)
}
