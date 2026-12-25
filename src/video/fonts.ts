import { loadFont as loadInter } from '@remotion/google-fonts/Inter'
import { loadFont as loadJetBrainsMono } from '@remotion/google-fonts/JetBrainsMono'

export const { fontFamily: interFont } = loadInter('normal', {
  subsets: ['latin'],
  weights: ['500', '700', '800'],
})
export const { fontFamily: monoFont } = loadJetBrainsMono('normal', {
  subsets: ['latin'],
  weights: ['400', '600'],
})
