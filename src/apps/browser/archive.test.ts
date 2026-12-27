import { describe, expect, it } from 'vitest'
import { generateUniverse } from '../../world/generate'
import { HOME_URL, isGoogleUrl, isHomeUrl, isModernUrl, looksLikeAddress, normalizeAddress, normalizeModernAddress, queryFromUrl, searchArchive, searchUrl } from './archive'

describe('browser archive', () => {
  it('treats plain words as an in-browser search', () => {
    expect(normalizeAddress('habbo')).toBe(searchUrl('habbo'))
    expect(queryFromUrl(searchUrl('habbo'))).toBe('habbo')
    expect(normalizeAddress('')).toBe(HOME_URL)
    expect(normalizeAddress('about:home')).toBe('about:home')
    expect(isHomeUrl('about:home')).toBe(true)
    expect(isGoogleUrl('http://google.local')).toBe(true)
    expect(isGoogleUrl('http://buscaweb.local')).toBe(true)
  })

  it('keeps historical local pages and marks current sites as modern', () => {
    expect(normalizeAddress('lanhouse.local')).toBe('http://lanhouse.local')
    expect(isModernUrl('https://example.com')).toBe(true)
    expect(isModernUrl('http://arquivo.local/iphone-2007')).toBe(false)
    expect(looksLikeAddress('habbo')).toBe(false)
    expect(looksLikeAddress('example.com')).toBe(true)
    expect(normalizeModernAddress('example.com')).toBe('https://example.com')
    expect(normalizeModernAddress('orkut')).toBe('https://www.google.com/search?q=orkut')
    expect(normalizeModernAddress(undefined as unknown as string)).toBe(HOME_URL)
    expect(normalizeAddress(undefined as unknown as string)).toBe(HOME_URL)
  })

  it('finds older indexed pages for the virtual date', () => {
    const universe = generateUniverse('user-local', '2009-06-15')
    const hits = searchArchive(universe, '2009-06-15', 'habbo')
    expect(hits.some((item) => item.title.toLowerCase().includes('habbo'))).toBe(true)
    expect(searchArchive(universe, '2007-03-01', 'windows 7')).toHaveLength(0)
  })
})
