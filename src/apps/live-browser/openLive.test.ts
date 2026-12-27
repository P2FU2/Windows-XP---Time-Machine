import { describe, expect, it } from 'vitest'
import { isLocalBrowseUrl, officialBrowseUrl } from './openLive'

describe('official browser urls', () => {
  it('keeps public http addresses and turns bare hosts into https', () => {
    expect(officialBrowseUrl('https://web.nfsmwo.com/')).toBe('https://web.nfsmwo.com/')
    expect(officialBrowseUrl('example.com')).toBe('https://example.com/')
  })

  it('turns a search phrase into a Google search address', () => {
    expect(officialBrowseUrl('need for speed')).toBe('https://www.google.com/search?q=need%20for%20speed')
  })

  it('refuses local simulation addresses and unsafe schemes', () => {
    expect(officialBrowseUrl('http://google.local')).toBeNull()
    expect(officialBrowseUrl('about:home')).toBeNull()
    expect(officialBrowseUrl('javascript:alert(1)')).toBeNull()
    expect(isLocalBrowseUrl('http://google.local')).toBe(true)
    expect(isLocalBrowseUrl('https://wiby.me/')).toBe(false)
  })
})
