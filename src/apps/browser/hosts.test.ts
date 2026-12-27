import { describe, expect, it } from 'vitest'
import { browseSrc, historicalAlias } from './hosts'

describe('historical hosts', () => {
  it('maps era sites to local archive pages', () => {
    expect(historicalAlias('https://www.google.com')).toBe('http://google.local')
    expect(historicalAlias('https://orkut.com.br')).toBeNull()
    expect(historicalAlias('https://habbo.com.br')).toBeNull()
    expect(historicalAlias('https://example.com')).toBeNull()
  })

  it('builds a local proxy address for archived and current pages', () => {
    expect(browseSrc('https://google.com', '2009-06-15', 'modern')).toContain('/itm-browse/p/modern/2009-06-15/https/google.com/')
    expect(browseSrc('https://google.com', '2009-06-15', 'archive')).toContain('/archive/2009-06-15/')
    expect(browseSrc('https://google.com', '2009-06-15', 'archive').startsWith('/itm-browse/')).toBe(true)
    expect(browseSrc('https://example.com', '2009-06-17', 'modern')).toMatch(/^http:\/\/(127\.0\.0\.1|localhost)[:/]/)
    expect(browseSrc('https://www.google.com/search?q=wikipedia', '2009-06-17', 'modern')).toContain('/itm-browse/p/modern/2009-06-17/https/www.google.com/search?q=wikipedia')
    expect(browseSrc('https://www.youtube.com/watch?v=dQw4w9WgXcQ', '2009-06-17', 'modern')).toContain('/itm-browse/p/modern/')
  })
})
