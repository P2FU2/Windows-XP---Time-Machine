import type { EmulationEngineId, EmulationGame, EmulationRuntime } from './types'
import { familyForEngine, runtimeForEngine } from './types'

export interface RuntimeAdapterInfo {
  engine: EmulationEngineId
  runtime: EmulationRuntime
  hostedPath: string
  pause: boolean
  localSave: boolean
}

const ADAPTERS: Record<EmulationEngineId, RuntimeAdapterInfo> = {
  jsdos: { engine: 'jsdos', runtime: 'emulation', hostedPath: '/emulation/engines/jsdos/emulators.js', pause: true, localSave: true },
  emulatorjs: { engine: 'emulatorjs', runtime: 'emulation', hostedPath: '/emulation/engines/emulatorjs/loader.js', pause: true, localSave: true },
  ruffle: { engine: 'ruffle', runtime: 'emulation', hostedPath: '/emulation/engines/ruffle/ruffle.js', pause: true, localSave: false },
  v86: { engine: 'v86', runtime: 'emulation', hostedPath: '/emulation/engines/v86/libv86.js', pause: true, localSave: true },
  wasm: { engine: 'wasm', runtime: 'wasm', hostedPath: '/emulation/content/wasm/', pause: false, localSave: true },
  iframe: { engine: 'iframe', runtime: 'web', hostedPath: '/emulation/content/iframe/', pause: false, localSave: false },
  stream: { engine: 'stream', runtime: 'stream', hostedPath: '/emulation/content/iframe/stream.html', pause: false, localSave: false },
  'wc3-wasm': { engine: 'wc3-wasm', runtime: 'wasm', hostedPath: '/emulation/engines/wc3-wasm/openwarcraft3.wasm', pause: false, localSave: true },
  webxash: { engine: 'webxash', runtime: 'wasm', hostedPath: '/emulation/engines/webxash/xash.wasm', pause: false, localSave: true },
  diabloweb: { engine: 'diabloweb', runtime: 'wasm', hostedPath: '/emulation/engines/diabloweb/index.html', pause: false, localSave: true },
  openlara: { engine: 'openlara', runtime: 'wasm', hostedPath: '/emulation/engines/openlara/index.html', pause: false, localSave: true },
  'most-wanted': { engine: 'most-wanted', runtime: 'wasm', hostedPath: '/emulation/engines/most-wanted/index.html', pause: false, localSave: true },
}

export function adapterFor(engine: EmulationEngineId): RuntimeAdapterInfo {
  return ADAPTERS[engine]
}

export function selectRuntime(game: EmulationGame): { runtime: EmulationRuntime; engine: EmulationEngineId; fallback?: EmulationRuntime } {
  const runtime = game.runtime || runtimeForEngine(game.engine)
  return {
    runtime,
    engine: game.engine,
    fallback: game.fallbackRuntime,
  }
}

export function gameIsReady(game: EmulationGame): boolean {
  if (game.playable === false && !game.attached) return false
  if (game.requiresGameFiles && !game.blobId && !game.content) return false
  if (game.requiresAuthorizedUrl && !game.sourceUrl && !/^https?:/i.test(game.content)) return false
  return game.playable !== false
}

export function missingRequirement(game: EmulationGame): string | null {
  if (game.requiresGameFiles && !game.blobId && !game.content) {
    return 'Anexe os arquivos da sua cópia deste jogo.'
  }
  if (game.requiresAuthorizedUrl && !game.sourceUrl && !/^https?:/i.test(game.content)) {
    return 'Cadastre uma URL autorizada para este serviço.'
  }
  if (game.playable === false) return game.limitations || 'Este título ainda não pode ser executado.'
  return null
}

export function familyOf(game: EmulationGame) {
  return game.family || familyForEngine(game.engine)
}
