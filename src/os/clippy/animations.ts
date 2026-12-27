export type ClippyAnim = string

export interface ClippyBranch {
  frame: number
  chance: number
}

export interface ClippyFrame {
  duration: number
  audio: number | null
  branches: ClippyBranch[]
  exitTo: number
}

export interface ClippyAnimation {
  src: string
  frames: ClippyFrame[]
  returnAnimation: string
  transition: number
}

export interface ClippyLocale {
  lang: number
  name: string
  desc: string
  extra: string
}

export interface ClippyAgent {
  width: number
  height: number
  name: string
  description: string
  extra: string
  locales: ClippyLocale[]
  animations: Record<string, ClippyAnimation>
}

export const CLIPPY_WIDTH = 124
export const CLIPPY_HEIGHT = 93

export const CLIPPY_IDLE_BREAKS = [
  'Idle1_1',
  'IdleAtom',
  'IdleEyeBrowRaise',
  'IdleFingerTap',
  'IdleHeadScratch',
  'IdleRopePile',
  'IdleSideToSide',
  'IdleSnooze',
  'LookUp',
  'LookDown',
  'LookLeft',
  'LookRight',
  'LookUpLeft',
  'LookUpRight',
  'LookDownLeft',
  'LookDownRight',
]

export const CLIPPY_GESTURES = [
  'Wave',
  'Greeting',
  'Alert',
  'Explain',
  'Congratulate',
  'CheckingSomething',
  'GetAttention',
  'GetArtsy',
  'GetTechy',
  'GetWizardy',
  'Processing',
  'Save',
  'Print',
  'SendMail',
  'Writing',
  'EmptyTrash',
  'GestureUp',
  'GestureDown',
  'GestureLeft',
  'GestureRight',
]

export const CLIPPY_HOLDING = ['Hearing_1', 'Searching', 'Thinking', 'Writing', 'Processing', 'Explain']

let cached: ClippyAgent | null = null

export async function loadClippyAgent(): Promise<ClippyAgent> {
  if (cached) return cached
  const response = await fetch('/clippy/agent.json')
  if (!response.ok) throw new Error('Clippy')
  cached = (await response.json()) as ClippyAgent
  return cached
}

export function clippyLocale(agent: ClippyAgent, language: string): ClippyLocale {
  const lang = language === 'pt' ? 1046 : language === 'es' ? 1034 : 9
  return agent.locales.find((item) => item.lang === lang) ?? agent.locales.find((item) => item.lang === 9) ?? {
    lang,
    name: agent.name,
    desc: agent.description,
    extra: agent.extra,
  }
}

export function nextClippyFrame(animation: ClippyAnimation, index: number): number | null {
  const frame = animation.frames[index]
  if (!frame) return null
  let roll = Math.random() * 100
  for (const branch of frame.branches) {
    if (roll < branch.chance) return branch.frame
    roll -= branch.chance
  }
  const next = index + 1
  return next < animation.frames.length ? next : null
}
