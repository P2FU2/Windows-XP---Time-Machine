import { describe, expect, it } from 'vitest'
import { DEFAULT_FAVORITES } from './library'
import {
  SYSTEM_FAVORITES,
  SYSTEM_FOLDER_ID,
  SYSTEM_SITE_COUNT,
  folderFavorites,
  mergeSystemFavorites,
  personalLinkFavorites,
} from './systemFavorites'

describe('system favorites', () => {
  it('keeps the 64 requested sites plus The Earth and Oldweb.today in alphabetical order', () => {
    const sites = folderFavorites(SYSTEM_FAVORITES, SYSTEM_FOLDER_ID).filter((item) => item.kind !== 'folder')
    expect(SYSTEM_SITE_COUNT).toBe(66)
    expect(sites).toHaveLength(66)
    expect(sites.map((item) => item.title)).toEqual([...sites.map((item) => item.title)].sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' })))
    expect(sites.some((item) => item.url === 'https://www.albinoblacksheep.com/')).toBe(true)
    expect(sites.some((item) => item.url === 'https://the.earth.li/')).toBe(true)
    expect(sites.some((item) => item.url === 'https://oldweb.today/')).toBe(true)
    expect(sites.some((item) => item.url === 'https://www.zophar.net/')).toBe(true)
  })

  it('adds the system folder without dropping personal favorites or duplicating on reload', () => {
    const personal = [
      ...DEFAULT_FAVORITES,
      { id: 'fav-user', title: 'Lan house', url: 'http://lanhouse.local' },
    ]
    const once = mergeSystemFavorites(personal)
    const twice = mergeSystemFavorites(once)
    expect(personalLinkFavorites(once).map((item) => item.url)).toEqual(['http://google.local', 'http://geocities.com/', 'http://lanhouse.local'])
    expect(once.filter((item) => item.id === SYSTEM_FOLDER_ID)).toHaveLength(1)
    expect(twice.filter((item) => item.id === SYSTEM_FOLDER_ID)).toHaveLength(1)
    expect(twice.filter((item) => item.url === 'https://wiby.me/')).toHaveLength(1)
    expect(once.some((item) => item.title === 'Jogos' && item.kind === 'folder')).toBe(true)
    expect(once.some((item) => item.title === 'Catálogos' && item.kind === 'folder')).toBe(true)
  })
})
