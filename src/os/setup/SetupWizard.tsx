import { useEffect, useMemo, useState } from 'react'
import { persistApp, seedAfterSetup } from '../../data/persist'
import { AVATARS } from '../../data/seed/avatars'
import { createDefaultUser, DEFAULT_EXPERIENCE, DEFAULT_SETTINGS } from '../../data/seed/defaults'
import { isAllowedUpload } from '../../shared/sanitize'
import { t } from '../../shared/i18n'
import type { ClockMode, ExperienceSettings, OsFlavor, UserProfile } from '../../shared/types'
import { isRetro7Available } from '../historical/catalog'
import { useClock } from '../clock/store'
import { useSession } from '../session/store'

const YEARS = [2007, 2008, 2009, 2010, 2011, 2012]

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

export function SetupWizard() {
  const completeSetup = useSession((s) => s.completeSetup)
  const [step, setStep] = useState(1)
  const [os, setOs] = useState<OsFlavor>('retro-xp')
  const [year, setYear] = useState(2009)
  const [month, setMonth] = useState(6)
  const [day, setDay] = useState(15)
  const [clockMode, setClockMode] = useState<ClockMode>('realtime')
  const [user, setUser] = useState<UserProfile>(createDefaultUser())
  const [experience, setExperience] = useState<ExperienceSettings>(DEFAULT_EXPERIENCE)
  const language = experience.language
  const maxDay = useMemo(() => daysInMonth(year, month), [year, month])

  useEffect(() => {
    document.documentElement.dataset.os = os
  }, [os])
  const selectedDate = `${year}-${String(month).padStart(2, '0')}-${String(Math.min(day, maxDay)).padStart(2, '0')}`
  const retro7Blocked = os === 'retro-7' && !isRetro7Available(selectedDate)

  const finish = async () => {
    const session = useSession.getState()
    session.setUser({ ...user, username: user.username || user.nickname || 'usuario' })
    session.setSettings({
      ...DEFAULT_SETTINGS,
      os,
      language,
      themeId: os === 'retro-xp' ? 'xp-aurora' : 'seven-ceu',
      wallpaperId: 'dunas',
      windowColor: os === 'retro-xp' ? '#0054e3' : '#6ca6d4',
      windowStyle: 'xp',
      fontSize: 'normal',
    })
    session.setExperience(experience)
    useClock.getState().initFromSetup(year, month, Math.min(day, maxDay), clockMode, experience.timeSpeed)
    const historicalDate = `${year}-${String(month).padStart(2, '0')}-${String(Math.min(day, maxDay)).padStart(2, '0')}`
    await seedAfterSetup(historicalDate)
    completeSetup()
    await persistApp()
  }

  return (
    <div className={`setup-screen os-${os}`}>
      <div className={`setup-card ${os === 'retro-xp' ? 'window' : ''}`}>
        {os === 'retro-xp' ? (
          <div className="title-bar">
            <div className="title-bar-text">{t(language, 'setupTitle')}</div>
          </div>
        ) : (
          <h1>{t(language, 'setupTitle')}</h1>
        )}
        <div className={os === 'retro-xp' ? 'window-body' : undefined}>
        <p>Etapa {step} de 4</p>
        {step === 1 && (
          <div className="setup-grid">
            <h2>{t(language, 'chooseOs')}</h2>
            <button type="button" className={os === 'retro-xp' ? 'active' : ''} onClick={() => setOs('retro-xp')}>
              <strong>{t(language, 'retroXp')}</strong>
              <span>Barras em relevo, menu clássico e área de trabalho colorida.</span>
            </button>
            <button type="button" className={os === 'retro-7' ? 'active' : ''} onClick={() => setOs('retro-7')}>
              <strong>{t(language, 'retro7')}</strong>
              <span>Janelas translúcidas, barra escura e visual de vidro. Correspondente: Windows 7, a partir de 22/10/2009.</span>
            </button>
          </div>
        )}
        {step === 2 && (
          <div className="stack">
            <h2>{t(language, 'chooseEra')}</h2>
            <label>
              {t(language, 'year')}
              <select value={year} onChange={(e) => setYear(Number(e.target.value))}>
                {YEARS.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label>
              {t(language, 'month')}
              <select value={month} onChange={(e) => setMonth(Number(e.target.value))}>
                {Array.from({ length: 12 }, (_, i) => i + 1).map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t(language, 'day')}
              <select value={Math.min(day, maxDay)} onChange={(e) => setDay(Number(e.target.value))}>
                {Array.from({ length: maxDay }, (_, i) => i + 1).map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t(language, 'clockMode')}
              <select value={clockMode} onChange={(e) => setClockMode(e.target.value as ClockMode)}>
                <option value="fixed">{t(language, 'fixed')}</option>
                <option value="realtime">{t(language, 'realtime')}</option>
                <option value="accelerated">{t(language, 'accelerated')}</option>
              </select>
            </label>
            {retro7Blocked && <p>Retro 7 só pode ser usado a partir de 22/10/2009. Escolha outra data ou o Retro XP.</p>}
          </div>
        )}
        {step === 3 && (
          <div className="stack">
            <h2>{t(language, 'createUser')}</h2>
            <input placeholder={t(language, 'name')} value={user.name} onChange={(e) => setUser({ ...user, name: e.target.value })} />
            <input placeholder={t(language, 'username')} value={user.username} onChange={(e) => setUser({ ...user, username: e.target.value })} />
            <input placeholder={t(language, 'nickname')} value={user.nickname} onChange={(e) => setUser({ ...user, nickname: e.target.value })} />
            <input type="date" value={user.birthDate} onChange={(e) => setUser({ ...user, birthDate: e.target.value })} />
            <input placeholder={t(language, 'location')} value={user.location} onChange={(e) => setUser({ ...user, location: e.target.value })} />
            <div className="avatar-grid">
              {AVATARS.map((avatar) => (
                <button
                  key={avatar.id}
                  type="button"
                  className={user.avatar === avatar.src ? 'active' : ''}
                  onClick={() => setUser({ ...user, avatar: avatar.src })}
                >
                  <img src={avatar.src} alt={avatar.label} />
                </button>
              ))}
            </div>
            <input
              type="file"
              accept="image/*"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (!file || !isAllowedUpload(file)) return
                const reader = new FileReader()
                reader.onload = () => setUser({ ...user, avatar: String(reader.result) })
                reader.readAsDataURL(file)
              }}
            />
            <input placeholder={t(language, 'interests')} onChange={(e) => setUser({ ...user, interests: e.target.value.split(',').map((v) => v.trim()).filter(Boolean) })} />
            <input placeholder={t(language, 'musicPrefs')} onChange={(e) => setUser({ ...user, musicPrefs: e.target.value.split(',').map((v) => v.trim()).filter(Boolean) })} />
            <input placeholder={t(language, 'favoriteGames')} onChange={(e) => setUser({ ...user, favoriteGames: e.target.value.split(',').map((v) => v.trim()).filter(Boolean) })} />
            <input placeholder={t(language, 'personality')} value={user.personality} onChange={(e) => setUser({ ...user, personality: e.target.value })} />
          </div>
        )}
        {step === 4 && (
          <div className="stack">
            <h2>{t(language, 'experience')}</h2>
            <label>
              {t(language, 'virtualFriends')}
              <input type="number" min={4} max={80} value={experience.virtualFriends} onChange={(e) => setExperience({ ...experience, virtualFriends: Number(e.target.value) })} />
            </label>
            <label>
              {t(language, 'messageFrequency')}
              <select value={experience.messageFrequency} onChange={(e) => setExperience({ ...experience, messageFrequency: e.target.value as ExperienceSettings['messageFrequency'] })}>
                <option value="low">{t(language, 'low')}</option>
                <option value="medium">{t(language, 'medium')}</option>
                <option value="high">{t(language, 'high')}</option>
              </select>
            </label>
            <label>
              {t(language, 'networkActivity')}
              <select value={experience.networkActivity} onChange={(e) => setExperience({ ...experience, networkActivity: e.target.value as ExperienceSettings['networkActivity'] })}>
                <option value="low">{t(language, 'low')}</option>
                <option value="medium">{t(language, 'medium')}</option>
                <option value="high">{t(language, 'high')}</option>
              </select>
            </label>
            <label>
              {t(language, 'timeSpeed')}
              <input type="number" min={1} max={120} value={experience.timeSpeed} onChange={(e) => setExperience({ ...experience, timeSpeed: Number(e.target.value) })} />
            </label>
            <label>
              {t(language, 'internetSpeed')}
              <select value={experience.internetSpeed} onChange={(e) => setExperience({ ...experience, internetSpeed: e.target.value as ExperienceSettings['internetSpeed'] })}>
                <option value="dialup">{t(language, 'dialup')}</option>
                <option value="256">256 Kbps</option>
                <option value="512">512 Kbps</option>
                <option value="1m">1 Mbps</option>
                <option value="5m">5 Mbps</option>
                <option value="10m">10 Mbps</option>
                <option value="instant">{t(language, 'instant')}</option>
              </select>
            </label>
            <div className="field-row">
              <input id="setup-sounds" type="checkbox" checked={experience.sounds} onChange={(e) => setExperience({ ...experience, sounds: e.target.checked })} />
              <label htmlFor="setup-sounds">{t(language, 'sounds')}</label>
            </div>
            <label>
              {t(language, 'language')}
              <select value={experience.language} onChange={(e) => setExperience({ ...experience, language: e.target.value as 'pt' | 'en' | 'es' })}>
                <option value="pt">Português</option>
                <option value="en">English</option>
                <option value="es">Español</option>
              </select>
            </label>
            <label>
              {t(language, 'historicalFidelity')}
              <select value={experience.historicalFidelity} onChange={(e) => setExperience({ ...experience, historicalFidelity: e.target.value as ExperienceSettings['historicalFidelity'] })}>
                <option value="low">{t(language, 'low')}</option>
                <option value="medium">{t(language, 'medium')}</option>
                <option value="high">{t(language, 'high')}</option>
              </select>
            </label>
            <div className="field-row">
              <input
                id="setup-modern-web"
                type="checkbox"
                checked={experience.allowModernWeb}
                onChange={(e) => setExperience({ ...experience, allowModernWeb: e.target.checked })}
              />
              <label htmlFor="setup-modern-web">Autorizar sites atuais no navegador</label>
            </div>
            <div className="field-row">
              <input
                id="setup-browser-bar"
                type="checkbox"
                checked={experience.showBrowserBar}
                onChange={(e) => setExperience({ ...experience, showBrowserBar: e.target.checked })}
              />
              <label htmlFor="setup-browser-bar">Mostrar barra de modelos e data no navegador</label>
            </div>
          </div>
        )}
        <div className="setup-actions">
          {step > 1 && (
            <button type="button" onClick={() => setStep(step - 1)}>
              {t(language, 'back')}
            </button>
          )}
          {step < 4 && (
            <button type="button" onClick={() => setStep(step + 1)} disabled={step === 3 && !user.name}>
              {t(language, 'next')}
            </button>
          )}
          {step === 4 && (
            <button type="button" onClick={() => void finish()} disabled={retro7Blocked}>
              {t(language, 'finish')}
            </button>
          )}
        </div>
        </div>
      </div>
    </div>
  )
}
