import { describe, expect, it } from 'vitest'
import { applySlotAttachment } from './slots'
import { gameIsReady, missingRequirement, selectRuntime } from './runtime'
import type { EmulationGame } from './types'

const slot: EmulationGame = {
  id: 'warcraft-3',
  title: 'Warcraft III',
  engine: 'wc3-wasm',
  system: 'wc3',
  content: '',
  license: 'user-upload',
  saves: true,
  input: ['keyboard'],
  runtime: 'wasm',
  requiresGameFiles: true,
  playable: false,
}

describe('game runtime manager', () => {
  it('selects the catalog runtime instead of the file extension', () => {
    expect(selectRuntime(slot)).toEqual({ runtime: 'wasm', engine: 'wc3-wasm', fallback: undefined })
  })

  it('keeps a catalog slot blocked until the user attaches files', () => {
    expect(gameIsReady(slot)).toBe(false)
    expect(missingRequirement(slot)).toMatch(/Anexe/)
    const ready = applySlotAttachment(slot, { blobId: 'emu-slot:warcraft-3', format: 'zip' })
    expect(ready.playable).toBe(true)
    expect(ready.blobId).toBe('emu-slot:warcraft-3')
    expect(gameIsReady(ready)).toBe(true)
  })
})
