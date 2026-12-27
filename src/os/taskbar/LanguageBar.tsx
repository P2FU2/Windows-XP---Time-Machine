import { useEffect, useRef, useState } from 'react'
import { persistApp } from '../../data/persist'
import { languageCode, loc } from '../../shared/i18n'
import { ui } from '../../shared/ui'
import type { Language } from '../../shared/types'
import { useSession } from '../session/store'

const OPTIONS: { id: Language; pt: string }[] = [
  { id: 'pt', pt: 'Português (Brasil)' },
  { id: 'en', pt: 'Inglês (Estados Unidos)' },
  { id: 'es', pt: 'Español (España)' },
]

function LanguageBadge({ code }: { code: string }) {
  return <span className={`lang-badge lang-badge-${code.toLowerCase()}`}>{code}</span>
}

export function LanguageBar() {
  const language = useSession((s) => s.settings.language)
  const showLanguageBar = useSession((s) => s.settings.showLanguageBar)
  const patchSettings = useSession((s) => s.patchSettings)
  const patchExperience = useSession((s) => s.patchExperience)
  const [open, setOpen] = useState(false)
  const [floatOpen, setFloatOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const floatRoot = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open && !floatOpen) return
    const close = (event: PointerEvent) => {
      const target = event.target as Node
      if (!root.current?.contains(target) && !floatRoot.current?.contains(target)) {
        setOpen(false)
        setFloatOpen(false)
      }
    }
    window.addEventListener('pointerdown', close)
    return () => window.removeEventListener('pointerdown', close)
  }, [open, floatOpen])

  const choose = (next: Language) => {
    patchSettings({ language: next })
    patchExperience({ language: next })
    setOpen(false)
    setFloatOpen(false)
    void persistApp()
  }

  const toggleBar = () => {
    patchSettings({ showLanguageBar: !showLanguageBar })
    setOpen(false)
    void persistApp()
  }

  const menu = (
    <div className="lang-bar-menu" role="menu">
      {OPTIONS.map((option) => (
        <button
          key={option.id}
          type="button"
          role="menuitemradio"
          aria-checked={language === option.id}
          className={language === option.id ? 'active' : ''}
          onClick={() => choose(option.id)}
        >
          <span className="lang-check">{language === option.id ? '✓' : ''}</span>
          <LanguageBadge code={languageCode(option.id)} />
          <span>{ui(language, option.pt)}</span>
        </button>
      ))}
      <hr />
      <button type="button" role="menuitem" className="lang-bar-action" onClick={toggleBar}>
        {showLanguageBar ? ui(language, 'Ocultar barra de idiomas') : ui(language, 'Mostrar barra de idiomas')}
      </button>
    </div>
  )

  return (
    <>
      <div className="lang-bar" ref={root}>
        <button
          type="button"
          className="lang-bar-btn"
          title={loc(language, 'Barra de idiomas', 'Language bar', 'Barra de idioma')}
          aria-label={loc(language, 'Barra de idiomas', 'Language bar', 'Barra de idioma')}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {languageCode(language)}
        </button>
        {open && menu}
      </div>
      {showLanguageBar && (
        <div className="lang-float" ref={floatRoot}>
          <button
            type="button"
            className="lang-float-btn"
            title={loc(language, 'Barra de idiomas', 'Language bar', 'Barra de idioma')}
            onClick={() => setFloatOpen((value) => !value)}
          >
            <img src="/icons/xp/language-bar.png" width={16} height={16} alt="" />
            <LanguageBadge code={languageCode(language)} />
          </button>
          {floatOpen && <div className="lang-float-menu">{menu}</div>}
        </div>
      )}
    </>
  )
}
