import { useEffect, useState } from 'react'
import { launchApp } from '../../apps/launch'
import { loc } from '../../shared/i18n'
import type { Language } from '../../shared/types'
import { sounds } from '../../shared/audio'
import { readSecuritySnapshot, securityBalloonCopy, securityIssue, securityLevel, securityTrayIcon } from '../security/alerts'

interface SecurityBalloonProps {
  language: Language
  anchor: HTMLElement | null
  onClose: () => void
}

export function SecurityBalloon({ language, anchor, onClose }: SecurityBalloonProps) {
  const snapshot = readSecuritySnapshot()
  const issue = securityIssue(snapshot)
  const [tail, setTail] = useState(248)

  useEffect(() => {
    sounds.balloon()
  }, [])

  useEffect(() => {
    const place = () => {
      if (!anchor) return
      const rect = anchor.getBoundingClientRect()
      const balloonRight = 8
      const balloonWidth = 292
      const center = rect.left + rect.width / 2
      const left = window.innerWidth - balloonRight - balloonWidth
      setTail(Math.max(18, Math.min(balloonWidth - 28, center - left - 8)))
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [anchor])

  if (!issue) return null
  const copy = securityBalloonCopy(language, issue, snapshot.updatesMode)

  const open = () => {
    onClose()
    launchApp('security-center')
  }

  return (
    <div
      className="wsc-balloon"
      role="alert"
      onClick={open}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          open()
        }
      }}
      tabIndex={0}
    >
      <button
        type="button"
        className="wsc-balloon-close"
        aria-label={loc(language, 'Fechar', 'Close', 'Cerrar')}
        onClick={(event) => {
          event.stopPropagation()
          onClose()
        }}
      >
        ×
      </button>
      <img src={securityTrayIcon(securityLevel(snapshot))} width={32} height={32} alt="" />
      <div>
        <strong>{copy.title}</strong>
        <p>{copy.body}</p>
        <p className="wsc-balloon-hint">{copy.hint}</p>
      </div>
      <span className="wsc-balloon-tail" style={{ left: tail }} />
    </div>
  )
}
