import { useMemo, useRef, useState } from 'react'
import type { AppLaunchContext } from '../types'
import { THEMES, themeById } from '../../data/seed/themes'
import { WALLPAPERS, wallpaperStyle } from '../../data/seed/wallpapers'
import { persistApp } from '../../data/persist'
import { useSession } from '../../os/session/store'
import { useWindows } from '../../os/window-manager/store'
import type { FontSizePref, SystemSettings, WallpaperFit, WindowStylePref } from '../../shared/types'

type TabId = 'themes' | 'desktop' | 'screensaver' | 'appearance' | 'settings'

const TABS: { id: TabId; label: string }[] = [
  { id: 'themes', label: 'Temas' },
  { id: 'desktop', label: 'Área de trabalho' },
  { id: 'screensaver', label: 'Proteção de tela' },
  { id: 'appearance', label: 'Aparência' },
  { id: 'settings', label: 'Configurações' },
]

const SYSTEM_ICONS = [
  { id: 'desk-computer', label: 'Meu computador' },
  { id: 'desk-docs', label: 'Meus documentos' },
  { id: 'desk-network', label: 'Meus locais de rede' },
  { id: 'desk-recycle', label: 'Lixeira' },
]

const COLOR_SCHEMES = [
  { id: 'xp-aurora', label: 'Azul padrão' },
  { id: 'xp-oliva', label: 'Verde oliva' },
  { id: 'xp-prata', label: 'Prata' },
]

function snapshotOf(settings: SystemSettings) {
  return {
    wallpaperId: settings.wallpaperId,
    wallpaperCustom: settings.wallpaperCustom ?? '',
    wallpaperFit: settings.wallpaperFit ?? 'stretch',
    desktopColor: settings.desktopColor ?? '#3a6ea5',
    themeId: settings.themeId,
    windowColor: settings.windowColor,
    windowStyle: settings.windowStyle ?? 'xp',
    fontSize: settings.fontSize ?? 'normal',
    transparency: settings.transparency,
    screensaver: settings.screensaver,
    screensaverIdleMs: settings.screensaverIdleMs,
    virtualResolution: settings.virtualResolution,
    hiddenDesktopIds: settings.hiddenDesktopIds ?? [],
  }
}

function MiniWindow({
  title,
  active,
  themeId,
  classic,
}: {
  title: string
  active?: boolean
  themeId: string
  classic?: boolean
}) {
  const theme = themeById(themeId)
  const from = active === false ? theme.inactiveFrom : theme.titleFrom
  const to = active === false ? theme.inactiveTo : theme.titleTo
  const silver = !classic && theme.id === 'xp-prata'
  return (
    <div
      className={`display-miniwin ${active === false ? 'inactive' : ''} ${classic ? 'classic' : ''} ${silver ? 'silver' : ''}`}
      style={{ background: theme.face, borderColor: classic ? '#0a246a' : theme.windowColor }}
    >
      <div className="display-miniwin-title" style={{ background: classic ? from : `linear-gradient(${from}, ${to})` }}>
        <span>{title}</span>
        <i>×</i>
      </div>
      <div className="display-miniwin-body">
        <p>Texto da janela</p>
        <button type="button">OK</button>
      </div>
    </div>
  )
}

function MonitorPreview({
  dark,
  saver,
  style,
}: {
  dark?: boolean
  saver?: boolean
  style?: ReturnType<typeof wallpaperStyle>
}) {
  return (
    <div className="display-monitor" aria-hidden="true">
      <div className="display-crt">
        <div className={`display-screen ${dark ? 'dark' : ''} ${saver ? 'saver-on' : ''}`} style={dark ? undefined : style}>
          {saver && <img src="/icons/start-emblem.png" width={42} height={42} alt="" />}
        </div>
      </div>
      <div className="display-neck" />
      <div className="display-stand" />
    </div>
  )
}

export function DisplayApp({ windowId, payload }: AppLaunchContext) {
  const session = useSession()
  const startTab = TABS.some((tab) => tab.id === payload.tab) ? (payload.tab as TabId) : 'desktop'
  const [tab, setTab] = useState<TabId>(startTab)
  const original = useRef(snapshotOf(session.settings))
  const [draft, setDraft] = useState(() => snapshotOf(session.settings))
  const [customize, setCustomize] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const preview = useMemo(
    () => wallpaperStyle(draft.wallpaperId, draft.wallpaperCustom, draft.wallpaperFit, draft.desktopColor),
    [draft],
  )
  const themes = THEMES.filter((theme) => theme.os === session.settings.os)
  const dirty = JSON.stringify(draft) !== JSON.stringify(original.current)
  const waitMinutes = Math.max(1, Math.round(draft.screensaverIdleMs / 60000))
  const list = [
    { id: 'none', name: '(Nenhum)' },
    ...WALLPAPERS.map((wall) => ({ id: wall.id, name: wall.name })),
    ...(draft.wallpaperCustom ? [{ id: 'custom', name: 'Imagem escolhida' }] : []),
  ]

  const apply = () => {
    session.patchSettings({
      wallpaperId: draft.wallpaperId,
      wallpaperCustom: draft.wallpaperCustom,
      wallpaperFit: draft.wallpaperFit,
      desktopColor: draft.desktopColor,
      themeId: draft.themeId,
      windowColor: draft.windowColor,
      windowStyle: draft.windowStyle,
      fontSize: draft.fontSize,
      transparency: draft.transparency,
      screensaver: draft.screensaver,
      screensaverIdleMs: draft.screensaverIdleMs,
      virtualResolution: draft.virtualResolution,
      hiddenDesktopIds: draft.hiddenDesktopIds,
    })
    original.current = { ...draft }
    void persistApp()
  }

  const close = () => useWindows.getState().close(windowId)

  const pickTheme = (themeId: string) => {
    const theme = themeById(themeId)
    setDraft((current) => ({
      ...current,
      themeId: theme.id,
      windowColor: theme.windowColor,
      wallpaperId: theme.wallpaperId,
      windowStyle: theme.id === 'xp-classico' ? 'classic' : current.windowStyle === 'classic' && theme.id !== 'xp-classico' ? 'xp' : current.windowStyle,
    }))
  }

  return (
    <div className="display-props">
      <div className="display-tabs">
        {TABS.map((item) => (
          <button key={item.id} type="button" className={tab === item.id ? 'active' : ''} onClick={() => setTab(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="display-page">
        {tab === 'themes' && (
          <div className="display-themes">
            <p>Um tema é um plano de fundo mais um conjunto de cores para personalizar o computador com um clique.</p>
            <label>
              Tema:
              <select value={draft.themeId} onChange={(event) => pickTheme(event.target.value)}>
                {themes.map((theme) => (
                  <option key={theme.id} value={theme.id}>
                    {theme.name}
                  </option>
                ))}
              </select>
            </label>
            <span>Amostra:</span>
            <div className="display-sample" style={preview}>
              <MiniWindow title="Janela ativa" themeId={draft.themeId} classic={draft.windowStyle === 'classic'} />
            </div>
          </div>
        )}
        {tab === 'desktop' && (
          <>
            <MonitorPreview style={preview} />
            <div className="display-desktop-row">
              <div className="display-wall-col">
                <span>Plano de fundo:</span>
                <div className="display-wall-list" role="listbox" aria-label="Plano de fundo">
                  {list.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={draft.wallpaperId === item.id}
                      className={draft.wallpaperId === item.id ? 'active' : ''}
                      onClick={() => setDraft((current) => ({ ...current, wallpaperId: item.id }))}
                    >
                      <img src="/icons/xp/jpg.png" width={16} height={16} alt="" />
                      {item.name}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => setCustomize(true)}>
                  Personalizar área de trabalho...
                </button>
              </div>
              <div className="display-wall-side">
                <button type="button" onClick={() => fileRef.current?.click()}>
                  Procurar...
                </button>
                <label>
                  Posição:
                  <select
                    value={draft.wallpaperFit}
                    onChange={(event) => setDraft((current) => ({ ...current, wallpaperFit: event.target.value as WallpaperFit }))}
                  >
                    <option value="center">Centralizar</option>
                    <option value="tile">Lado a lado</option>
                    <option value="stretch">Estender</option>
                  </select>
                </label>
                <label>
                  Cor:
                  <input
                    type="color"
                    value={draft.desktopColor}
                    onChange={(event) => setDraft((current) => ({ ...current, desktopColor: event.target.value }))}
                  />
                </label>
              </div>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (!file) return
                const reader = new FileReader()
                reader.onload = () => {
                  const data = typeof reader.result === 'string' ? reader.result : ''
                  if (!data) return
                  setDraft((current) => ({ ...current, wallpaperId: 'custom', wallpaperCustom: data }))
                }
                reader.readAsDataURL(file)
                event.target.value = ''
              }}
            />
          </>
        )}
        {tab === 'screensaver' && (
          <div className="display-saver">
            <MonitorPreview dark saver={draft.screensaver} />
            <fieldset>
              <legend>Proteção de tela</legend>
              <div className="display-saver-row">
                <select
                  value={draft.screensaver ? 'retro-xp' : 'none'}
                  onChange={(event) => setDraft((current) => ({ ...current, screensaver: event.target.value !== 'none' }))}
                >
                  <option value="none">(Nenhuma)</option>
                  <option value="retro-xp">Retro XP</option>
                </select>
                <button
                  type="button"
                  disabled={!draft.screensaver}
                  onClick={() => session.setScreensaverOn(true)}
                >
                  Visualizar
                </button>
              </div>
              <label className="display-wait">
                Aguardar:
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={waitMinutes}
                  disabled={!draft.screensaver}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      screensaverIdleMs: Math.max(1, Number(event.target.value) || 1) * 60000,
                    }))
                  }
                />
                minutos
              </label>
            </fieldset>
          </div>
        )}
        {tab === 'appearance' && (
          <div className="display-appear">
            <div className="display-appear-preview">
              <MiniWindow title="Janela inativa" active={false} themeId={draft.themeId} classic={draft.windowStyle === 'classic'} />
              <MiniWindow title="Janela ativa" themeId={draft.themeId} classic={draft.windowStyle === 'classic'} />
            </div>
            <label>
              Janelas e botões:
              <select
                value={draft.windowStyle}
                onChange={(event) => setDraft((current) => ({ ...current, windowStyle: event.target.value as WindowStylePref }))}
              >
                <option value="xp">Estilo Retro XP</option>
                <option value="classic">Estilo clássico</option>
              </select>
            </label>
            <label>
              Esquema de cores:
              <select
                value={COLOR_SCHEMES.some((item) => item.id === draft.themeId) ? draft.themeId : 'xp-aurora'}
                onChange={(event) => {
                  const theme = themeById(event.target.value)
                  setDraft((current) => ({ ...current, themeId: theme.id, windowColor: theme.windowColor }))
                }}
              >
                {COLOR_SCHEMES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Tamanho da fonte:
              <select
                value={draft.fontSize}
                onChange={(event) => setDraft((current) => ({ ...current, fontSize: event.target.value as FontSizePref }))}
              >
                <option value="normal">Normal</option>
                <option value="large">Fontes grandes</option>
                <option value="xlarge">Fontes extra grandes</option>
              </select>
            </label>
          </div>
        )}
        {tab === 'settings' && (
          <div className="stack">
            <MonitorPreview style={preview} />
            <label>
              Resolução da tela
              <select
                value={draft.virtualResolution}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, virtualResolution: event.target.value as SystemSettings['virtualResolution'] }))
                }
              >
                <option value="native">Nativa</option>
                <option value="800x600">800x600</option>
                <option value="1024x768">1024x768</option>
                <option value="1280x1024">1280x1024</option>
              </select>
            </label>
          </div>
        )}
      </div>
      {customize && (
        <div className="display-customize">
          <strong>Itens da área de trabalho</strong>
          {SYSTEM_ICONS.map((item) => (
            <div key={item.id} className="field-row">
              <input
                id={`desk-show-${item.id}`}
                type="checkbox"
                checked={!draft.hiddenDesktopIds.includes(item.id)}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    hiddenDesktopIds: event.target.checked
                      ? current.hiddenDesktopIds.filter((id) => id !== item.id)
                      : [...current.hiddenDesktopIds, item.id],
                  }))
                }
              />
              <label htmlFor={`desk-show-${item.id}`}>{item.label}</label>
            </div>
          ))}
          <button type="button" onClick={() => setCustomize(false)}>
            OK
          </button>
        </div>
      )}
      <div className="display-actions">
        <button
          type="button"
          onClick={() => {
            apply()
            close()
          }}
        >
          OK
        </button>
        <button
          type="button"
          onClick={() => {
            session.setSettings({ ...session.settings, ...original.current })
            void persistApp()
            close()
          }}
        >
          Cancelar
        </button>
        <button type="button" disabled={!dirty} onClick={apply}>
          Aplicar
        </button>
      </div>
    </div>
  )
}
