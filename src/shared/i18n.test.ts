import { describe, expect, it } from 'vitest'
import { languageCode, loc, t } from './i18n'

describe('i18n', () => {
  it('translates shell labels in Portuguese, English, and Spanish', () => {
    expect(t('pt', 'start')).toBe('iniciar')
    expect(t('en', 'start')).toBe('start')
    expect(t('es', 'start')).toBe('inicio')
    expect(t('es', 'controlPanel')).toBe('Panel de control')
    expect(t('pt', 'securityCenter')).toBe('Central de Segurança do Windows')
    expect(t('en', 'securityCenter')).toBe('Windows Security Center')
    expect(t('es', 'securityCenter')).toBe('Centro de seguridad de Windows')
    expect(t('pt', 'welcomeClickUser')).toBe('Para começar, clique no seu nome de usuário')
    expect(t('en', 'turnOffComputer')).toBe('Turn off computer')
    expect(t('es', 'standBy')).toBe('Suspender')
    expect(t('pt', 'typePassword')).toBe('Digite sua senha')
  })

  it('picks the matching language string', () => {
    expect(loc('pt', 'Central', 'Center', 'Centro')).toBe('Central')
    expect(loc('en', 'Central', 'Center', 'Centro')).toBe('Center')
    expect(loc('es', 'Central', 'Center', 'Centro')).toBe('Centro')
    expect(languageCode('es')).toBe('ES')
  })
})
