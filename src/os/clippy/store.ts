import { create } from 'zustand'
import type { ClippyAnim } from './animations'
import { CLIPPY_TIPS, searchClippyTopics, type ClippyTopic } from './help'

export interface ClippyOptions {
  useAssistant: boolean
  respondF1: boolean
  showTips: boolean
  tipOfDay: boolean
  moveWhenInWay: boolean
  guessTopics: boolean
}

export type ClippyBalloon = 'ask' | 'results' | 'topic' | 'tip' | 'letter' | 'greet'

interface ClippyState {
  visible: boolean
  leaving: boolean
  hiddenNotice: boolean
  balloon: ClippyBalloon | null
  balloonMinimized: boolean
  query: string
  results: ClippyTopic[]
  topic: ClippyTopic | null
  tip: string
  lightbulb: boolean
  anim: ClippyAnim
  playNonce: number
  optionsOpen: boolean
  options: ClippyOptions
  x: number
  y: number
  seenOutlook: boolean
  summon: (reason?: ClippyBalloon) => void
  hide: () => void
  finishLeave: () => void
  dismissNotice: () => void
  setAnim: (anim: ClippyAnim) => void
  openAsk: () => void
  closeBalloon: () => void
  minimizeBalloon: () => void
  restoreBalloon: () => void
  setQuery: (query: string) => void
  search: () => void
  openTopic: (topic: ClippyTopic) => void
  showTip: (tip?: string) => void
  setOptionsOpen: (open: boolean) => void
  patchOptions: (patch: Partial<ClippyOptions>) => void
  move: (x: number, y: number) => void
  markOutlook: () => void
}

const OPTIONS_KEY = 'itm-clippy-options'
const POS_KEY = 'itm-clippy-pos'

const DEFAULT_OPTIONS: ClippyOptions = {
  useAssistant: true,
  respondF1: true,
  showTips: true,
  tipOfDay: true,
  moveWhenInWay: false,
  guessTopics: true,
}

function loadOptions(): ClippyOptions {
  try {
    const raw = localStorage.getItem(OPTIONS_KEY)
    return raw ? { ...DEFAULT_OPTIONS, ...(JSON.parse(raw) as Partial<ClippyOptions>), moveWhenInWay: false } : DEFAULT_OPTIONS
  } catch {
    return DEFAULT_OPTIONS
  }
}

function loadPos(): { x: number; y: number } {
  try {
    const raw = localStorage.getItem(POS_KEY)
    if (!raw) return { x: 980, y: 520 }
    return JSON.parse(raw) as { x: number; y: number }
  } catch {
    return { x: 980, y: 520 }
  }
}

export const useClippy = create<ClippyState>((set, get) => ({
  visible: false,
  leaving: false,
  hiddenNotice: false,
  balloon: null,
  balloonMinimized: false,
  query: '',
  results: [],
  topic: null,
  tip: CLIPPY_TIPS[0],
  lightbulb: false,
  anim: 'Show',
  playNonce: 0,
  optionsOpen: false,
  options: loadOptions(),
  seenOutlook: false,
  ...loadPos(),
  summon: (reason = 'ask') => {
    const options = get().options
    if (!options.useAssistant) {
      set({ options: { ...options, useAssistant: true } })
      localStorage.setItem(OPTIONS_KEY, JSON.stringify({ ...options, useAssistant: true }))
    }
    set({
      visible: true,
      leaving: false,
      hiddenNotice: false,
      balloon: reason,
      balloonMinimized: false,
      anim: get().visible ? (reason === 'letter' ? 'Writing' : reason === 'tip' ? 'Alert' : 'GetAttention') : 'Show',
      playNonce: get().playNonce + 1,
      lightbulb: false,
      optionsOpen: false,
    })
  },
  hide: () => {
    if (!get().visible) {
      set({ hiddenNotice: true, optionsOpen: false })
      return
    }
    set({ balloon: null, balloonMinimized: false, leaving: true, anim: 'GoodBye', playNonce: get().playNonce + 1, optionsOpen: false, lightbulb: false })
  },
  finishLeave: () => set({ visible: false, leaving: false, balloon: null, balloonMinimized: false, anim: 'RestPose', hiddenNotice: true }),
  dismissNotice: () => set({ hiddenNotice: false }),
  setAnim: (anim) => set({ anim, playNonce: get().playNonce + 1 }),
  openAsk: () => set({ balloon: 'ask', balloonMinimized: false, anim: 'Hearing_1', playNonce: get().playNonce + 1, lightbulb: false }),
  closeBalloon: () => set({ balloon: null, balloonMinimized: false, topic: null, anim: 'RestPose', playNonce: get().playNonce + 1 }),
  minimizeBalloon: () => set({ balloonMinimized: true }),
  restoreBalloon: () => set({ balloonMinimized: false }),
  setQuery: (query) => set({ query }),
  search: () => {
    const results = searchClippyTopics(get().query)
    set({ results, balloon: 'results', balloonMinimized: false, anim: 'Searching', playNonce: get().playNonce + 1, topic: null })
  },
  openTopic: (topic) => set({ topic, balloon: 'topic', balloonMinimized: false, anim: topic.action === 'notepad' ? 'Writing' : topic.action === 'outlook' ? 'SendMail' : 'Explain', playNonce: get().playNonce + 1 }),
  showTip: (tip) => {
    const next = tip ?? CLIPPY_TIPS[Math.floor(Math.random() * CLIPPY_TIPS.length)]
    set({ tip: next, balloon: 'tip', balloonMinimized: false, lightbulb: false, anim: 'Alert', playNonce: get().playNonce + 1, visible: true, leaving: false, hiddenNotice: false })
  },
  setOptionsOpen: (optionsOpen) => set({ optionsOpen }),
  patchOptions: (patch) => {
    const options = { ...get().options, ...patch, moveWhenInWay: false }
    localStorage.setItem(OPTIONS_KEY, JSON.stringify(options))
    set({ options })
    if (!options.useAssistant) set({ visible: false, balloon: null, optionsOpen: false, hiddenNotice: true })
  },
  move: (x, y) => {
    localStorage.setItem(POS_KEY, JSON.stringify({ x, y }))
    set({ x, y })
  },
  markOutlook: () => set({ seenOutlook: true }),
}))

export function summonClippy(): void {
  useClippy.getState().summon('ask')
}

export function hideClippy(): void {
  useClippy.getState().hide()
}
