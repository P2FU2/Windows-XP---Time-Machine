import { useRef, useState } from 'react'
import type { AppLaunchContext } from '../types'
import { persistApp } from '../../data/persist'
import { StartEmblem, TrayGlyph } from '../icons'
import { useSession } from '../../os/session/store'
import { useWindows } from '../../os/window-manager/store'
import type { SystemSettings, WindowStylePref } from '../../shared/types'
import { uiPair } from '../../shared/ui'


type TabId = 'taskbar' | 'start'

interface Draft {
  taskbarLocked: boolean
  taskbarAutoHide: boolean
  taskbarAlwaysOnTop: boolean
  taskbarGroupButtons: boolean
  taskbarShowQuickLaunch: boolean
  taskbarShowClock: boolean
  taskbarHideInactiveIcons: boolean
  windowStyle: WindowStylePref
}

function snapshotOf(settings: SystemSettings): Draft {
  return {
    taskbarLocked: settings.taskbarLocked ?? false,
    taskbarAutoHide: settings.taskbarAutoHide ?? false,
    taskbarAlwaysOnTop: settings.taskbarAlwaysOnTop ?? true,
    taskbarGroupButtons: settings.taskbarGroupButtons ?? true,
    taskbarShowQuickLaunch: settings.taskbarShowQuickLaunch ?? true,
    taskbarShowClock: settings.taskbarShowClock ?? true,
    taskbarHideInactiveIcons: settings.taskbarHideInactiveIcons ?? true,
    windowStyle: settings.windowStyle ?? 'xp',
  }
}

function CheckRow({
  id,
  checked,
  label,
  onChange,
}: {
  id: string
  checked: boolean
  label: string
  onChange: (value: boolean) => void
}) {
  return (
    <div className="field-row">
      <input id={id} type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <label htmlFor={id}>{label}</label>
    </div>
  )
}

export function TaskbarPropsApp({ windowId, payload }: AppLaunchContext) {
  const session = useSession()
  const language = session.settings.language
  const startTab = payload.tab === 'start' ? 'start' : 'taskbar'
  const [tab, setTab] = useState<TabId>(startTab)
  const original = useRef(snapshotOf(session.settings))
  const [draft, setDraft] = useState(() => snapshotOf(session.settings))
  const [customize, setCustomize] = useState<'notify' | 'start' | null>(null)
  const dirty = JSON.stringify(draft) !== JSON.stringify(original.current)

  const patch = (next: Partial<Draft>) => setDraft((current) => ({ ...current, ...next }))

  const apply = () => {
    session.patchSettings(draft)
    original.current = { ...draft }
    void persistApp()
  }

  const close = () => useWindows.getState().close(windowId)

  return (
    <div className="taskbar-props">
      <div className="display-tabs">
        <button type="button" className={tab === 'taskbar' ? 'active' : ''} onClick={() => setTab('taskbar')}>
          {uiPair(language, "Barra de tarefas", "Taskbar")}
        </button>
        <button type="button" className={tab === 'start' ? 'active' : ''} onClick={() => setTab('start')}>
          {uiPair(language, "Menu 'Iniciar'", "Start Menu")}
        </button>
      </div>
      <div className="display-page taskbar-page">
        {tab === 'taskbar' ? (
          <>
            <fieldset>
              <legend>{uiPair(language, "Aparência da barra de tarefas", "Taskbar appearance")}</legend>
              <div className="taskbar-preview" aria-hidden="true">
                <span className="taskbar-preview-start">
                  <StartEmblem />
                  {uiPair(language, "iniciar", "start")}
                </span>
                {draft.taskbarShowQuickLaunch && (
                  <span className="taskbar-preview-ql">
                    <img src="/icons/xp/browser.png" width={16} height={16} alt="" />
                    <img src="/icons/xp/outlook.png" width={16} height={16} alt="" />
                    <img src="/icons/xp/player.png" width={16} height={16} alt="" />
                  </span>
                )}
                <span className="taskbar-preview-task">
                  <img src="/icons/xp/browser.png" width={14} height={14} alt="" />
                  {uiPair(language, "Internet...", "Internet...")}
                </span>
                <span className="taskbar-preview-tray">{draft.taskbarShowClock ? '1:23' : ''}</span>
              </div>
              <CheckRow
                id="tb-lock"
                checked={draft.taskbarLocked}
                label={uiPair(language, "Bloquear a barra de tarefas", "Lock the taskbar")}
                onChange={(taskbarLocked) => patch({ taskbarLocked })}
              />
              <CheckRow
                id="tb-hide"
                checked={draft.taskbarAutoHide}
                label={uiPair(language, "Ocultar automaticamente a barra de tarefas", "Auto-hide the taskbar")}
                onChange={(taskbarAutoHide) => patch({ taskbarAutoHide })}
              />
              <CheckRow
                id="tb-top"
                checked={draft.taskbarAlwaysOnTop}
                label={uiPair(language, "Manter a barra de tarefas sobre as outras janelas", "Keep the taskbar on top of other windows")}
                onChange={(taskbarAlwaysOnTop) => patch({ taskbarAlwaysOnTop })}
              />
              <CheckRow
                id="tb-group"
                checked={draft.taskbarGroupButtons}
                label={uiPair(language, "Agrupar botões semelhantes da barra de tarefas", "Group similar taskbar buttons")}
                onChange={(taskbarGroupButtons) => patch({ taskbarGroupButtons })}
              />
              <CheckRow
                id="tb-ql"
                checked={draft.taskbarShowQuickLaunch}
                label={uiPair(language, "Mostrar barra 'Inicialização rápida'", "Show Quick Launch")}
                onChange={(taskbarShowQuickLaunch) => patch({ taskbarShowQuickLaunch })}
              />
            </fieldset>
            <fieldset>
              <legend>{uiPair(language, "Área de notificação", "Notification area")}</legend>
              <div className="taskbar-preview tray-preview" aria-hidden="true">
                <span className="taskbar-preview-tray wide">
                  {draft.taskbarHideInactiveIcons && <b>‹</b>}
                  <TrayGlyph kind="notify" />
                  <TrayGlyph kind="network" />
                  <TrayGlyph kind="volume" />
                  {draft.taskbarShowClock ? '1:23' : ''}
                </span>
              </div>
              <CheckRow
                id="tb-clock"
                checked={draft.taskbarShowClock}
                label={uiPair(language, "Mostrar o relógio", "Show the clock")}
                onChange={(taskbarShowClock) => patch({ taskbarShowClock })}
              />
              <p className="taskbar-note">
                {uiPair(language, "Mantenha a área de notificação organizada ocultando os ícones nos quais você não tem clicado recentemente.", "Keep the notification area tidy by hiding icons you have not clicked recently.")}
              </p>
              <div className="taskbar-customize-row">
                <CheckRow
                  id="tb-inactive"
                  checked={draft.taskbarHideInactiveIcons}
                  label={uiPair(language, "Ocultar ícones inativos", "Hide inactive icons")}
                  onChange={(taskbarHideInactiveIcons) => patch({ taskbarHideInactiveIcons })}
                />
                <button type="button" onClick={() => setCustomize('notify')}>
                  {uiPair(language, "Personalizar...", "Customize...")}
                </button>
              </div>
            </fieldset>
          </>
        ) : (
          <div className="taskbar-start-tab">
            <p>{uiPair(language, "Selecione o estilo do menu 'Iniciar' que deseja usar:", "Select the Start menu style you want to use:")}</p>
            <div className="field-row">
              <input
                id="start-xp"
                type="radio"
                name="start-style"
                checked={draft.windowStyle !== 'classic'}
                onChange={() => patch({ windowStyle: 'xp' })}
              />
              <label htmlFor="start-xp">{uiPair(language, "Menu 'Iniciar'", "Start menu")}</label>
            </div>
            <p className="taskbar-note indent">
              {uiPair(language, "Este estilo de menu oferece fácil acesso a pastas, programas favoritos e pesquisa.", "This menu style gives you easy access to folders, favorite programs, and search.")}
            </p>
            <button type="button" className="indent-btn" disabled={draft.windowStyle === 'classic'} onClick={() => setCustomize('start')}>
              {uiPair(language, "Personalizar...", "Customize...")}
            </button>
            <div className="field-row">
              <input
                id="start-classic"
                type="radio"
                name="start-style"
                checked={draft.windowStyle === 'classic'}
                onChange={() => patch({ windowStyle: 'classic' })}
              />
              <label htmlFor="start-classic">{uiPair(language, "Menu 'Iniciar' clássico", "Classic Start menu")}</label>
            </div>
            <p className="taskbar-note indent">
              {uiPair(language, "Este estilo de menu usa o visual e a funcionalidade das versões anteriores do Windows.", "This menu style uses the look and functionality of previous versions of Windows.")}
            </p>
            <button type="button" className="indent-btn" disabled={draft.windowStyle !== 'classic'} onClick={() => setCustomize('start')}>
              {uiPair(language, "Personalizar...", "Customize...")}
            </button>
          </div>
        )}
      </div>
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
            session.patchSettings(original.current)
            void persistApp()
            close()
          }}
        >
          {uiPair(language, "Cancelar", "Cancel")}
        </button>
        <button type="button" disabled={!dirty} onClick={apply}>
          {uiPair(language, "Aplicar", "Apply")}
        </button>
      </div>
      {customize === 'notify' && (
        <div className="display-customize taskbar-customize">
          <strong>{uiPair(language, "Personalizar notificações", "Customize Notifications")}</strong>
          <p>
            {uiPair(language, "Os ícones inativos ficam ocultos na área de notificação até você clicar na seta.", "Inactive icons stay hidden in the notification area until you click the arrow.")}
          </p>
          <CheckRow
            id="tb-inactive-custom"
            checked={draft.taskbarHideInactiveIcons}
            label={uiPair(language, "Ocultar ícones inativos", "Hide inactive icons")}
            onChange={(taskbarHideInactiveIcons) => patch({ taskbarHideInactiveIcons })}
          />
          <div className="display-actions">
            <button type="button" onClick={() => setCustomize(null)}>
              OK
            </button>
          </div>
        </div>
      )}
      {customize === 'start' && (
        <div className="display-customize taskbar-customize">
          <strong>{uiPair(language, "Personalizar menu 'Iniciar'", "Customize Start Menu")}</strong>
          <p>
            {draft.windowStyle === 'classic'
              ? uiPair(language, "O menu clássico mostra Programas, Documentos, Configurações, Pesquisar, Executar e Desligar.", "The classic menu shows Programs, Documents, Settings, Search, Run, and Shut Down.")
              : uiPair(language, "O menu Iniciar mostra os programas recentes, Meus documentos, Painel de controle e Todos os programas.", "The Start menu shows recent programs, My Documents, Control Panel, and All Programs.")}
          </p>
          <div className="display-actions">
            <button type="button" onClick={() => setCustomize(null)}>
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
