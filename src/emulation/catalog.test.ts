import { describe, expect, it } from 'vitest'
import { isEngineId, resolveContentUrl, validateCatalog } from './catalog'
import { engineForFile, isAllowedCoverImport, isAllowedGameImport } from './imports'
import { ENGINE_IDS } from './types'

describe('emulation catalog', () => {
  it('accepts the seven execution engines', () => {
    expect(ENGINE_IDS).toEqual(['jsdos', 'emulatorjs', 'ruffle', 'v86', 'wasm', 'iframe', 'stream', 'wc3-wasm', 'webxash', 'diabloweb', 'openlara', 'most-wanted'])
    expect(isEngineId('jsdos')).toBe(true)
    expect(isEngineId('wc3-wasm')).toBe(true)
    expect(isEngineId('dosbox')).toBe(false)
  })

  it('rejects a catalog entry without an engine or content path', () => {
    expect(() =>
      validateCatalog({
        version: 1,
        title: 'x',
        engines: [],
        games: [{ id: 'bad', title: 'Bad', engine: 'jsdos' }],
      }),
    ).toThrow(/inválido/)
  })

  it('accepts catalog slots that wait for the user files or an authorized URL', () => {
    const catalog = validateCatalog({
      version: 3,
      title: 'x',
      storage: { mode: 'local', baseUrl: '/emulation/content' },
      engines: [],
      games: [{ id: 'warcraft-3', title: 'Warcraft III', engine: 'wc3-wasm', content: '', requiresGameFiles: true, year: 2002 }],
    })
    expect(catalog.games[0]?.playable).toBe(false)
    expect(catalog.games[0]?.runtime).toBe('wasm')
  })

  it('maps user files to the matching engine', () => {
    expect(engineForFile('KEEN.ZIP')?.engine).toBe('jsdos')
    expect(engineForFile('homebrew.nes')?.core).toBe('nes')
    expect(engineForFile('movie.swf')?.engine).toBe('ruffle')
    expect(engineForFile('disk.img')?.engine).toBe('v86')
    expect(engineForFile('homebrew.nes')?.platform).toBe('NES')
    expect(engineForFile('disc.mdx')?.playable).toBe(true)
    expect(engineForFile('disc.iso')?.engine).toBe('v86')
    expect(engineForFile('notes.txt')).toBeNull()
  })

  it('resolves relative catalog paths against local or remote storage', () => {
    expect(resolveContentUrl('/emulation/content', 'dos/hello.jsdos')).toBe('/emulation/content/dos/hello.jsdos')
    expect(resolveContentUrl('https://cdn.example/games', 'nes/homebrew.nes')).toBe('https://cdn.example/games/nes/homebrew.nes')
    const catalog = validateCatalog({
      version: 2,
      title: 'x',
      storage: { mode: 'local', baseUrl: '/emulation/content' },
      engines: [],
      games: [{ id: 'dos-hello', title: 'Coleta DOS', engine: 'jsdos', content: 'dos/hello.jsdos', year: 1981 }],
    })
    expect(catalog.games[0]?.content).toBe('/emulation/content/dos/hello.jsdos')
    expect(catalog.games[0]?.cover).toBeUndefined()
    expect(catalog.games[0]?.playable).toBe(true)
    expect(catalog.games[0]?.launchMode).toBe('embed')
    expect(catalog.games[0]?.limitations).toMatch(/original/)
  })

  it('limits imported games by extension and size', () => {
    const ok = new File([new Uint8Array([1, 2, 3])], 'demo.nes')
    const zip = new File([new Uint8Array([1, 2, 3])], 'jogo.zip')
    const bad = new File([new Uint8Array([1])], 'virus.exe.txt')
    expect(isAllowedGameImport(ok)).toBe(true)
    expect(isAllowedGameImport(zip)).toBe(true)
    expect(isAllowedGameImport(bad)).toBe(false)
    expect(isAllowedCoverImport(new File([new Uint8Array([1])], 'capa.png'))).toBe(true)
    expect(isAllowedCoverImport(new File([new Uint8Array([1])], 'capa.exe'))).toBe(false)
  })
})
