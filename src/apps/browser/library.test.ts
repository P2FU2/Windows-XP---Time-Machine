import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_FAVORITES, useBrowserLibrary } from './library'
import { mergeSystemFavorites, SYSTEM_FOLDER_ID } from './systemFavorites'

describe('browser library', () => {
  beforeEach(() => {
    useBrowserLibrary.setState({
      ready: true,
      favorites: mergeSystemFavorites([...DEFAULT_FAVORITES]),
      history: [],
      homePage: 'about:home',
    })
  })

  it('adds a favorite once and shares it from the same store', () => {
    useBrowserLibrary.getState().addFavorite('Lan house', 'http://lanhouse.local')
    useBrowserLibrary.getState().addFavorite('Lan house de novo', 'http://lanhouse.local')
    expect(useBrowserLibrary.getState().favorites.filter((item) => item.url === 'http://lanhouse.local')).toHaveLength(1)
  })

  it('does not remove Favoritos do Sistema or duplicate it when a personal favorite is added', () => {
    useBrowserLibrary.getState().addFavorite('Lan house', 'http://lanhouse.local')
    useBrowserLibrary.getState().removeFavorite(SYSTEM_FOLDER_ID)
    const favorites = useBrowserLibrary.getState().favorites
    expect(favorites.filter((item) => item.id === SYSTEM_FOLDER_ID)).toHaveLength(1)
    expect(favorites.some((item) => item.url === 'http://lanhouse.local')).toBe(true)
    expect(favorites.some((item) => item.url === 'http://google.local')).toBe(true)
  })

  it('keeps the latest visit first in history', () => {
    useBrowserLibrary.getState().addHistory('Google', 'http://google.local', '2009-06-15')
    useBrowserLibrary.getState().addHistory('Lan house', 'http://lanhouse.local', '2009-06-15')
    useBrowserLibrary.getState().addHistory('Google', 'http://google.local', '2009-06-16')
    expect(useBrowserLibrary.getState().history.map((item) => item.url)).toEqual(['http://google.local', 'http://lanhouse.local'])
  })
})
