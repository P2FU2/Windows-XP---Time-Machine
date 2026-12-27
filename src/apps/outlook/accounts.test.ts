import { describe, expect, it } from 'vitest'
import { applyPreset, defaultLocalAccount, emptyAccount, loadNews, loadOptions, saveNews } from './accounts'

describe('Outlook accounts', () => {
  it('creates a local account for the current user', () => {
    const account = defaultLocalAccount('duda', 'Duda')
    expect(account.protocol).toBe('local')
    expect(account.email).toBe('duda@outlook.local')
  })

  it('fills Gmail servers from the preset', () => {
    const account = applyPreset(emptyAccount(), 'gmail')
    expect(account.incomingHost).toBe('imap.gmail.com')
    expect(account.outgoingHost).toBe('smtp.gmail.com')
    expect(account.incomingPort).toBe(993)
  })

  it('loads default options with an empty signature', () => {
    localStorage.removeItem('itm-oe-options')
    const options = loadOptions()
    expect(options.signature).toBe('')
    expect(options.startInInbox).toBe(false)
  })

  it('persists a news account on this computer', () => {
    saveNews({ name: 'Notícias locais', server: 'news.local' })
    expect(loadNews()).toEqual({ name: 'Notícias locais', server: 'news.local' })
    saveNews(null)
    expect(loadNews()).toBeNull()
  })
})
