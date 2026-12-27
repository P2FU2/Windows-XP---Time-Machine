import { describe, expect, it } from 'vitest'
import { nextClippyFrame, type ClippyAnimation } from './animations'

const animation: ClippyAnimation = {
  src: '/clippy/idle1-1-sheet.png',
  returnAnimation: '',
  transition: 2,
  frames: [
    { duration: 100, audio: null, branches: [{ frame: 0, chance: 100 }], exitTo: -2 },
    { duration: 100, audio: null, branches: [], exitTo: -2 },
  ],
}

describe('Clippy frames', () => {
  it('follows a guaranteed branch', () => {
    expect(nextClippyFrame(animation, 0)).toBe(0)
  })

  it('ends after the last frame', () => {
    expect(nextClippyFrame(animation, 1)).toBeNull()
  })

  it('advances when there is no branch', () => {
    const sequential: ClippyAnimation = {
      ...animation,
      frames: [
        { duration: 100, audio: null, branches: [], exitTo: -2 },
        { duration: 100, audio: null, branches: [], exitTo: -1 },
      ],
    }
    expect(nextClippyFrame(sequential, 0)).toBe(1)
  })
})
