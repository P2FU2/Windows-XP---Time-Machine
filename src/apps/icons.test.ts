import { describe, expect, it } from 'vitest'
import { fileIconId } from './icons'

describe('file icons', () => {
  it('uses document icons for office files and keeps app shortcuts on the app icon', () => {
    expect(fileIconId({ mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', name: 'carta.docx', appId: null })).toBe('file-redator')
    expect(fileIconId({ mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', name: 'contas.xlsx', appId: null })).toBe('file-planilha')
    expect(fileIconId({ mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', name: 'aula.pptx', appId: null })).toBe('file-apresentacao')
    expect(fileIconId({ mime: 'application/x-caderno', name: 'notas.cad', appId: null })).toBe('file-caderno')
    expect(fileIconId({ mime: '', name: 'Planilha', appId: 'planilha' })).toBe('planilha')
    expect(fileIconId({ mime: '', name: 'mIRC', appId: 'mirc' })).toBe('mirc')
  })
})
