import { describe, expect, it } from 'vitest'
import { reactOsUpstream } from './reactos-proxy.ts'

describe('reactos image proxy', () => {
  it('maps only the published disk chunks and saved state', () => {
    expect(reactOsUpstream('/emulation/os/reactos/0-1048576.img')).toBe('https://i.copy.sh/reactos-v3/0-1048576.img')
    expect(reactOsUpstream('/emulation/os/reactos-state.bin.zst')).toBe('https://i.copy.sh/reactos_state-v3.bin.zst')
  })

  it('rejects any other path', () => {
    expect(reactOsUpstream('/emulation/os/reactos/../secret.img')).toBeNull()
    expect(reactOsUpstream('/emulation/os/windows.img')).toBeNull()
    expect(reactOsUpstream('/itm-browse')).toBeNull()
  })
})
