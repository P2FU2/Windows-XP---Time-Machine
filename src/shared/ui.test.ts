import { describe, expect, it } from 'vitest'
import { localizedNodeName, localizedTitle, ui, uiPair } from './ui'

describe('ui', () => {
  it('traduz textos do sistema para inglês e espanhol', () => {
    expect(ui('pt', 'Meu computador')).toBe('Meu computador')
    expect(ui('en', 'Meu computador')).toBe('My Computer')
    expect(ui('es', 'Meu computador')).toBe('Mi PC')
    expect(ui('en', 'Arquivo')).toBe('File')
  })

  it('traduz o nome da Lixeira pelo identificador', () => {
    expect(localizedNodeName({ id: 'desk-recycle', name: 'Lixeira', kind: 'shortcut', appId: null }, 'en')).toBe('Recycle Bin')
    expect(localizedNodeName({ id: 'desk-recycle', name: 'Lixeira', kind: 'shortcut', appId: null }, 'es')).toBe('Papelera de reciclaje')
  })

  it('traduz o título da janela nos dois sentidos', () => {
    expect(localizedTitle('en', 'Bloco de notas')).toBe('Notepad')
    expect(localizedTitle('pt', 'Notepad')).toBe('Bloco de notas')
    expect(uiPair('es', 'Painel de controle', 'Control Panel')).toBe('Panel de control')
    expect(uiPair('es', 'Editar', 'Edit')).toBe('Editar')
  })
})
