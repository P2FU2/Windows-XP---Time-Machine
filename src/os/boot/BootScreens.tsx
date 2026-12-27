import { useEffect, useState } from 'react'
import { persistApp } from '../../data/persist'
import { sounds } from '../../shared/audio'
import { t } from '../../shared/i18n'
import { useClock } from '../clock/store'
import { osVersionLabel } from '../historical/catalog'
import { useSession } from '../session/store'

function BootEmblem() {
  return (
    <svg className="xp-boot-emblem" viewBox="0 0 120 92" aria-hidden="true">
      <rect x="18" y="8" width="84" height="58" rx="6" fill="#d9dee8" stroke="#6d7786" strokeWidth="2" />
      <rect x="26" y="16" width="68" height="42" rx="2" fill="#1d4f91" />
      <rect x="30" y="20" width="60" height="34" fill="#3d8ad4" />
      <path d="M34 46c10-16 22-16 32 0" fill="none" stroke="#d6ecff" strokeWidth="2" />
      <rect x="50" y="66" width="20" height="8" fill="#8b95a3" />
      <rect x="38" y="74" width="44" height="8" rx="2" fill="#6d7786" />
    </svg>
  )
}

export function BootScreen({ hold = false }: { hold?: boolean }) {
  const language = useSession((s) => s.settings.language)
  const os = useSession((s) => s.settings.os)
  const setPower = useSession((s) => s.setPower)
  const date = useClock((s) => s.currentDateString())
  const [progress, setProgress] = useState(8)

  useEffect(() => {
    if (hold) return
    sounds.startup()
    const timer = window.setInterval(() => {
      setProgress((value) => Math.min(100, value + 5))
    }, 220)
    return () => window.clearInterval(timer)
  }, [hold])

  useEffect(() => {
    if (hold || progress < 100) return
    setPower('login')
    void persistApp()
  }, [hold, progress, setPower])

  if (os === 'retro-xp') {
    return (
      <div className="boot-screen os-retro-xp xp-boot">
        <div className="xp-boot-brand">
          <BootEmblem />
          <div className="xp-boot-wordmark">
            <small>Internet Time Machine</small>
            <strong>
              Retro <span>XP</span>
            </strong>
            <em>{osVersionLabel('retro-xp', date).includes('SP3') ? 'Professional SP3' : 'Professional'}</em>
          </div>
        </div>
        <div className="xp-boot-bar" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <footer className="xp-boot-foot">
          <p>
            Copyright © 2007-2012
            <br />
            Internet Time Machine
          </p>
          <p className="xp-boot-corp">Retro XP</p>
        </footer>
      </div>
    )
  }

  return (
    <div className={`boot-screen os-${os}`}>
      <div className="boot-logo" />
      <h1>Retro 7</h1>
      <p>{t(language, 'booting')}</p>
      <div className="boot-bar">
        <span style={{ width: `${progress}%` }} />
      </div>
    </div>
  )
}

export function LockScreen({ sleeping = false }: { sleeping?: boolean }) {
  const session = useSession()
  return (
    <button type="button" className={`lock-screen os-${session.settings.os}`} onClick={() => { sounds.logon(); session.setPower('desktop') }}>
      <img src={session.user.avatar} alt="" />
      <h2>{session.user.nickname || session.user.name}</h2>
      <p>{sleeping ? t(session.settings.language, 'sleeping') : t(session.settings.language, 'clickToUnlock')}</p>
    </button>
  )
}

export function LoginScreen() {
  const session = useSession()
  const language = session.settings.language
  const [shutdownOpen, setShutdownOpen] = useState(false)
  const [selected, setSelected] = useState(false)
  const [password, setPassword] = useState('')
  const [hintOpen, setHintOpen] = useState(false)
  const displayName = session.user.username || session.user.nickname || session.user.name

  const enter = () => {
    sounds.logon()
    session.setPower('desktop')
    void persistApp()
  }

  if (session.settings.os !== 'retro-xp') {
    return (
      <div className={`lock-screen os-${session.settings.os}`}>
        <img src={session.user.avatar} alt="" />
        <h2>
          {t(language, 'welcome')}, {session.user.name}
        </h2>
        <button type="button" onClick={enter}>
          Entrar
        </button>
      </div>
    )
  }

  return (
    <div className="xp-welcome os-retro-xp">
      <div className="xp-welcome-top" />
      <div className="xp-welcome-main">
        <div className="xp-welcome-brand">
          <BootEmblem />
          <strong>Retro XP</strong>
          <p>{t(language, 'welcomeClickUser')}</p>
        </div>
        <div className="xp-welcome-split" aria-hidden="true" />
        {selected ? (
          <form
            className="xp-welcome-panel"
            onSubmit={(event) => {
              event.preventDefault()
              enter()
            }}
          >
            <span className="xp-welcome-avatar">
              <img src={session.user.avatar} alt="" />
            </span>
            <div className="xp-welcome-panel-body">
              <strong>{displayName}</strong>
              <label htmlFor="xp-welcome-password">{t(language, 'typePassword')}</label>
              <div className="xp-welcome-pass-row">
                <input
                  id="xp-welcome-password"
                  type="password"
                  value={password}
                  autoFocus
                  onChange={(event) => setPassword(event.target.value)}
                />
                <button type="submit" className="xp-welcome-go" aria-label={t(language, 'logOn')}>
                  <img src="/icons/xp/welcome-go.png" alt="" />
                </button>
                <button
                  type="button"
                  className="xp-welcome-help"
                  aria-label={t(language, 'passwordHelp')}
                  onClick={() => setHintOpen((open) => !open)}
                >
                  <img src="/icons/xp/welcome-help.png" alt="" />
                </button>
              </div>
              {hintOpen && <p className="xp-welcome-hint">{t(language, 'passwordHelp')}</p>}
            </div>
          </form>
        ) : (
          <button type="button" className="xp-welcome-user" onClick={() => setSelected(true)}>
            <span className="xp-welcome-avatar">
              <img src={session.user.avatar} alt="" />
            </span>
            <span>{displayName}</span>
          </button>
        )}
      </div>
      <div className="xp-welcome-bottom">
        <button type="button" className="xp-welcome-power" onClick={() => setShutdownOpen(true)}>
          <img src="/icons/xp/welcome-power.png" alt="" />
          {t(language, 'turnOffComputer')}
        </button>
        <p>{t(language, 'welcomeAccountsHint')}</p>
      </div>
      {shutdownOpen && (
        <div className="xp-welcome-off" role="dialog" aria-label={t(language, 'turnOffComputer')}>
          <div className="xp-welcome-off-title">{t(language, 'turnOffComputer')}</div>
          <div className="xp-welcome-off-actions">
            <button type="button" onClick={() => { setShutdownOpen(false); session.setPower('sleeping') }}>
              <img src="/icons/xp/welcome-standby.png" alt="" />
              {t(language, 'standBy')}
            </button>
            <button type="button" onClick={() => { setShutdownOpen(false); session.setPower('shutting-down') }}>
              <img src="/icons/xp/power.png" alt="" />
              {t(language, 'turnOff')}
            </button>
            <button type="button" onClick={() => { setShutdownOpen(false); session.setPower('restarting') }}>
              <img src="/icons/xp/welcome-restart.png" alt="" />
              {t(language, 'restart')}
            </button>
          </div>
          <button type="button" className="xp-welcome-off-cancel" onClick={() => setShutdownOpen(false)}>
            {t(language, 'cancel')}
          </button>
        </div>
      )}
    </div>
  )
}

export function PowerOffScreen() {
  const session = useSession()
  return (
    <div className={`boot-screen os-${session.settings.os}`}>
      <h1>{t(session.settings.language, 'poweredOff')}</h1>
      <button type="button" onClick={() => session.setPower(session.setupComplete ? 'booting' : 'off')}>
        {t(session.settings.language, 'powerOn')}
      </button>
    </div>
  )
}

export function ShutdownScreen({ restart = false }: { restart?: boolean }) {
  const setPower = useSession((s) => s.setPower)
  const os = useSession((s) => s.settings.os)
  useEffect(() => {
    sounds.shutdown()
    void persistApp()
    const timer = window.setTimeout(() => setPower(restart ? 'booting' : 'off'), 1400)
    return () => window.clearTimeout(timer)
  }, [restart, setPower])
  return (
    <div className={`boot-screen os-${os}`}>
      <h1>{restart ? 'Reiniciando...' : 'Desligando o Retro XP...'}</h1>
    </div>
  )
}

export function Screensaver() {
  const setScreensaverOn = useSession((s) => s.setScreensaverOn)
  const os = useSession((s) => s.settings.os)
  return (
    <button type="button" className="screensaver" onClick={() => setScreensaverOn(false)}>
      <span>{os === 'retro-xp' ? 'Internet Time Machine' : '★'}</span>
    </button>
  )
}
