import { describe, expect, it, beforeEach } from 'vitest'
import { clearCookieJar, cookieHeaderFor, documentCookies, setDocumentCookie, storeSetCookie } from './cookie-jar.ts'

describe('browse cookie jar', () => {
  beforeEach(() => clearCookieJar())

  it('stores Set-Cookie and sends it back to the same host', () => {
    const url = new URL('https://login.example.com/entrar')
    storeSetCookie(url, ['sid=abc; Path=/; HttpOnly', 'theme=xp; Path=/'])
    expect(cookieHeaderFor(new URL('https://login.example.com/conta'))).toContain('sid=abc')
    expect(documentCookies(url)).toBe('theme=xp')
    expect(documentCookies(url)).not.toContain('sid=abc')
  })

  it('accepts document.cookie writes from the page', () => {
    const url = new URL('https://jogos.example.com/')
    setDocumentCookie(url, 'player=duda; Path=/')
    expect(cookieHeaderFor(url)).toContain('player=duda')
  })

  it('sends Domain cookies to sibling hosts', () => {
    storeSetCookie(new URL('https://www.example.com/'), ['sid=abc; Domain=.example.com; Path=/'])
    expect(cookieHeaderFor(new URL('https://accounts.example.com/entrar'))).toContain('sid=abc')
    expect(documentCookies(new URL('https://example.com/'))).toContain('sid=abc')
  })
})
