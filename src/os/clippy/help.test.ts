import { describe, expect, it } from 'vitest'
import { searchClippyTopics } from './help'

describe('Clippy help', () => {
  it('finds mail account help from a natural question', () => {
    const hits = searchClippyTopics('como configurar uma conta de email')
    expect(hits[0]?.id).toBe('mail-account')
  })

  it('finds file search help', () => {
    const hits = searchClippyTopics('pesquisar arquivo')
    expect(hits.some((item) => item.id === 'search-files')).toBe(true)
  })
})
