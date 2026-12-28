import { describe, expect, it, test } from 'vitest'

import { containsSlur, maskStrongWords } from './language.js'

describe('maskStrongWords', () => {
  test.each([
    ['Fucking great', 'F***ing great'],
    ['motherfucker', 'motherf***er'],
    ['SHIT', 'S***'],
    ['shitty', 's***ty'],
    ['Bullshitter', 'Bulls***ter'],
    ['asshole', 'a**hole'],
    ['bitching', 'b****ing'],
  ])('masks %s', (text, expected) => {
    expect(maskStrongWords(text)).toBe(expected)
  })

  test.each(['enshittification', 'damn', 'hell', 'crap', 'wtf', 'ass', 'assume', 'Scunthorpe'])(
    'keeps %s',
    text => {
      expect(maskStrongWords(text)).toBe(text)
    },
  )
})

describe('containsSlur', () => {
  it('matches whole words in any case', () => {
    expect(containsSlur('That is Retarded.')).toBe(true)
  })

  test.each(['fire retardant', 'raccoons', 'spice', 'despicable', 'Pakistan', 'snigger'])(
    'does not match %s',
    text => {
      expect(containsSlur(text)).toBe(false)
    },
  )
})
