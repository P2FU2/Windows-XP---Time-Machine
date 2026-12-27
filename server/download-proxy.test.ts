import { describe, expect, it } from 'vitest'
import { fileNameFromDownload, isBlockedDownloadType } from './download-proxy.ts'

describe('download proxy helpers', () => {
  it('reads the file name from the address or headers', () => {
    expect(fileNameFromDownload(new URL('https://cdn.example.com/jogo.zip'), '', 'application/zip')).toBe('jogo.zip')
    expect(fileNameFromDownload(new URL('https://cdn.example.com/get'), 'attachment; filename="manual.pdf"', 'application/pdf')).toBe('manual.pdf')
  })

  it('treats HTML as a page rather than a forced file type', () => {
    expect(isBlockedDownloadType('text/html; charset=utf-8')).toBe(true)
    expect(isBlockedDownloadType('application/zip')).toBe(false)
  })
})
