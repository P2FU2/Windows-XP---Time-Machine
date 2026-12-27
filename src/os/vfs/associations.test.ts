import { describe, expect, it } from 'vitest'
import { defaultAppFor, extensionOf, parseOpenWithApp } from './associations'

describe('file associations', () => {
  it('maps common extensions to installed apps', () => {
    expect(extensionOf('Leiame.TXT')).toBe('.txt')
    expect(defaultAppFor('foto.png', 'image/png')).toBe('viewer')
    expect(defaultAppFor('icone.bmp', 'image/bmp')).toBe('viewer')
    expect(defaultAppFor('atalho.ico', 'image/x-icon')).toBe('viewer')
    expect(defaultAppFor('manual.pdf', 'application/pdf')).toBe('viewer')
    expect(defaultAppFor('musica.mp3', 'audio/mpeg')).toBe('player')
    expect(defaultAppFor('pagina.html', 'text/html')).toBe('browser')
    expect(defaultAppFor('jogo.nes', 'application/octet-stream')).toBe('emu-library')
    expect(defaultAppFor('filme.swf', 'application/x-shockwave-flash')).toBe('flash-player')
    expect(defaultAppFor('pacote.zip', 'application/zip')).toBe('winrar')
    expect(defaultAppFor('setup.exe', 'application/octet-stream')).toBe('wine')
    expect(defaultAppFor('setup.msi', 'application/octet-stream')).toBe('wine')
    expect(defaultAppFor('carta.docx', 'application/octet-stream')).toBe('redator')
    expect(defaultAppFor('contas.xlsx', 'application/octet-stream')).toBe('planilha')
    expect(defaultAppFor('aula.pptx', 'application/octet-stream')).toBe('apresentacao')
  })

  it('accepts installed apps by name', () => {
    expect(parseOpenWithApp('Visualizador')).toBe('viewer')
    expect(parseOpenWithApp('navegador')).toBe('browser')
    expect(parseOpenWithApp('desconhecido')).toBeNull()
    expect(parseOpenWithApp('WinRAR')).toBe('winrar')
    expect(parseOpenWithApp('BearShare')).toBe('music')
  })
})
