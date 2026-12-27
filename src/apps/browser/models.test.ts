import { describe, expect, it } from 'vitest'
import { availableBrowserModels, defaultBrowserModel, resolveBrowserModel } from './models'

describe('browser models', () => {
  it('keeps later browsers hidden until their release date', () => {
    expect(availableBrowserModels('retro-xp', '2007-01-01').map((item) => item.id)).toEqual([
      'mosaic',
      'netscape4',
      'ie5',
      'ie6',
      'ie7',
      'firefox2',
      'opera9',
    ])
    expect(availableBrowserModels('retro-xp', '2009-06-15').some((item) => item.id === 'ie8')).toBe(true)
    expect(availableBrowserModels('retro-xp', '2011-06-01').some((item) => item.id === 'ie9')).toBe(false)
    expect(availableBrowserModels('retro-7', '2011-06-01').some((item) => item.id === 'ie9')).toBe(true)
  })

  it('defaults to the browser of the virtual date and accepts an older model', () => {
    expect(defaultBrowserModel('retro-xp', '2009-06-15')).toBe('ie6')
    expect(resolveBrowserModel('ie6', 'retro-xp', '2009-06-15').historicalName).toBe('Internet Explorer 6')
    expect(resolveBrowserModel('ie9', 'retro-xp', '2011-06-01').id).toBe('ie6')
  })
})
