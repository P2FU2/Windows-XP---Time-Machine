import { describe, expect, it } from 'vitest'
import { doneStatus, errorWindowTitle, locateHost, locatingStatus } from './ieStatus'

describe('estado clássico do navegador', () => {
  it('mostra o host como no carregamento do Internet Explorer', () => {
    expect(locateHost('http://www.microsoft.com/isapi/redir.dll')).toBe('www.microsoft.com')
    expect(locatingStatus('pt', 'http://www.microsoft.com/')).toBe('Localizando o site: www.microsoft.com')
    expect(doneStatus('pt')).toBe('Concluído')
    expect(errorWindowTitle('pt', 'Navegador')).toBe('Servidor não encontrado - Navegador')
  })
})
