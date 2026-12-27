import { useEffect, useMemo, useState } from 'react'
import { launchApp } from '../../apps/launch'
import { AppIcon, fileIconId, StartPlaceIcon } from '../../apps/icons'
import { getApp, installedApps } from '../../apps/registry'
import { HistoricalEngine } from '../historical/engine'
import { persistApp } from '../../data/persist'
import { loc, t } from '../../shared/i18n'
import { ROOT_IDS } from '../../shared/ids'
import type { AppId } from '../../shared/types'
import { useClock } from '../clock/store'
import { useSession } from '../session/store'
import { useVfs } from '../vfs/store'
import { sounds } from '../../shared/audio'
import { summonClippy } from '../clippy/store'
import { openVfsFile } from '../vfs/openFile'
import { useWineCatalog } from '../../wine/catalog'


const PINNED: AppId[] = ['browser', 'outlook']
const DEFAULT_FREQUENT: AppId[] = ['tour', 'file-transfer', 'player', 'messenger', 'prompt']

const GROUPS: { title: { pt: string; en: string; es: string }; ids: AppId[] }[] = [
  { title: { pt: 'Acessórios', en: 'Accessories', es: 'Accesorios' }, ids: ['notepad', 'paint', 'calculator', 'prompt', 'viewer', 'tour'] },
  { title: { pt: 'Jogos', en: 'Games', es: 'Juegos' }, ids: ['freecell', 'hearts', 'minesweeper', 'pinball', 'solitaire', 'spider', 'emu-library'] },
  { title: { pt: 'Internet', en: 'Internet', es: 'Internet' }, ids: ['browser', 'live-browser', 'outlook', 'messenger', 'icq', 'mirc'] },
  { title: { pt: 'Multimídia', en: 'Multimedia', es: 'Multimedia' }, ids: ['music', 'player', 'flash-player'] },
  { title: { pt: 'Escritório', en: 'Office', es: 'Oficina' }, ids: ['redator', 'planilha', 'apresentacao', 'caderno', 'tabelas'] },
  { title: { pt: 'Sistema', en: 'System', es: 'Sistema' }, ids: ['explorer', 'winrar', 'file-transfer', 'control-panel', 'recycle'] },
]

function startProgramName(id: AppId, fallback: string): string {
  if (id === 'paint') return 'Paint'
  if (id === 'prompt') return 'cmd'
  if (id === 'browser') return 'Internet Explorer'
  return fallback
}

export function XpStartMenu({
  onRun,
  onShutdown,
}: {
  onRun: () => void
  onShutdown: () => void
}) {
  const session = useSession()
  const clock = useClock()
  const nodes = useVfs((s) => s.nodes)
  const winePrograms = useWineCatalog((s) => s.programs)
  const pinDesktop = useVfs((s) => s.pinDesktop)
  const blobUrl = useVfs((s) => s.blobUrl)
  const [wineIcons, setWineIcons] = useState<Record<string, string>>({})
  const language = session.settings.language
  const L = (ptText: string, enText: string, esText: string) => loc(language, ptText, enText, esText)
  const [allOpen, setAllOpen] = useState(false)
  const [groupOpen, setGroupOpen] = useState<string | null>(null)
  const [placeFly, setPlaceFly] = useState<'recent' | null>(null)
  useEffect(() => {
    let cancelled = false
    void Promise.all(
      winePrograms.map(async (program) => {
        if (!program.iconBlobId) return [program.id, ''] as const
        const url = await blobUrl(program.iconBlobId)
        return [program.id, url ?? ''] as const
      }),
    ).then((entries) => {
      if (cancelled) return
      setWineIcons(Object.fromEntries(entries.filter((entry) => entry[1])))
    })
    return () => {
      cancelled = true
    }
  }, [blobUrl, winePrograms])
  const date = clock.currentDateString()
  const available = useMemo(
    () =>
      installedApps().filter((app) =>
        HistoricalEngine.isAvailable(app.id, date, session.experience.historicalFidelity),
      ),
    [date, session.experience.historicalFidelity],
  )
  const availableIds = new Set(available.map((app) => app.id))
  const frequent = DEFAULT_FREQUENT.filter((id) => availableIds.has(id) && !PINNED.includes(id)).slice(0, 6)
  const recentDocs = Object.values(nodes)
    .filter((node) => node.kind === 'file' && !node.deleted)
    .sort((a, b) => b.modifiedAt - a.modifiedAt)
    .slice(0, 8)

  const close = () => session.setStartMenuOpen(false)

  const openApp = (id: AppId) => {
    launchApp(id)
    close()
  }

  const openFolder = (folderId: string) => {
    launchApp('explorer', { folderId })
    close()
  }

  const openFile = (fileId: string, mime: string) => {
    const node = nodes[fileId]
    if (node) void openVfsFile(node, date)
    else if (mime.startsWith('image/')) launchApp('viewer', { fileId })
    else launchApp('notepad', { fileId })
    close()
  }

  const power = (next: 'login') => {
    sounds.logoff()
    void persistApp()
    session.setPower(next)
  }

  const pinnedLabel = (id: AppId) => {
    if (id === 'browser') return { title: 'Internet', subtitle: 'Internet Explorer' }
    return { title: L('E-mail', 'E-mail', 'Correo'), subtitle: 'Outlook Express' }
  }

  const frequentLabel = (id: AppId, fallback: string) => {
    if (id === 'tour') return L('Tour do Windows XP', 'Windows XP Tour', 'Tour de Windows XP')
    if (id === 'file-transfer') {
      return L(
        'Assistente para transferência de arquivos ...',
        'Files and Settings Transfer Wizard',
        'Asistente para transferencia de archivos ...',
      )
    }
    if (id === 'messenger') return 'MSN'
    if (id === 'prompt') return L('Prompt de comando', 'Command Prompt', 'Símbolo del sistema')
    return startProgramName(id, fallback)
  }

  return (
    <div className="start-menu xp">
      <div className="start-head">
        <button
          type="button"
          className="start-avatar"
          title={L('Alterar imagem da conta', 'Change account picture', 'Cambiar imagen de la cuenta')}
          aria-label={L('Alterar imagem da conta', 'Change account picture', 'Cambiar imagen de la cuenta')}
          onClick={() => {
            launchApp('user-accounts', { view: 'picture' })
            close()
          }}
        >
          <span className="start-avatar-frame">
            <img src={session.user.avatar} alt="" />
          </span>
        </button>
        <strong>{session.user.nickname || session.user.name}</strong>
      </div>
      <div className="start-left">
        {PINNED.filter((id) => availableIds.has(id)).map((id) => {
          const app = getApp(id)
          if (!app) return null
          const labels = pinnedLabel(id)
          return (
            <button
              key={id}
              type="button"
              className="start-pinned"
              onClick={() => openApp(id)}
              onContextMenu={(event) => {
                event.preventDefault()
                pinDesktop(id, startProgramName(id, t(language, app.nameKey)), clock.currentDateString())
              }}
            >
              <AppIcon id={id} size={32} />
              <span>
                <strong>{labels.title}</strong>
                <small>{labels.subtitle}</small>
              </span>
            </button>
          )
        })}
        <hr />
        {frequent.map((id) => {
          const app = getApp(id)
          if (!app) return null
          return (
            <button
              key={id}
              type="button"
              onClick={() => openApp(id)}
              onContextMenu={(event) => {
                event.preventDefault()
                pinDesktop(id, startProgramName(id, t(language, app.nameKey)), clock.currentDateString())
              }}
            >
              <AppIcon id={id} size={24} />
              {frequentLabel(id, t(language, app.nameKey))}
            </button>
          )
        })}
        <div className="start-all">
          <button
            type="button"
            onMouseEnter={() => {
              setAllOpen(true)
              setPlaceFly(null)
            }}
            onClick={() => setAllOpen(true)}
          >
            {L('Todos os programas', 'All Programs', 'Todos los programas')}
            <StartPlaceIcon id="all" size={18} />
          </button>
        </div>
      </div>
      <div className="start-right">
        <button type="button" className="place-strong" onClick={() => openFolder(ROOT_IDS.documents)}>
          <StartPlaceIcon id="documents" />
          {L('Meus documentos', 'My Documents', 'Mis documentos')}
        </button>
        <button
          type="button"
          className="place-strong"
          onMouseEnter={() => {
            setPlaceFly('recent')
            setAllOpen(false)
          }}
          onClick={() => setPlaceFly('recent')}
        >
          <StartPlaceIcon id="recent" />
          {L('Documentos recentes', 'My Recent Documents', 'Documentos recientes')}
          <span className="place-arrow">▶</span>
        </button>
        <button type="button" className="place-strong" onClick={() => openFolder(ROOT_IDS.pictures)}>
          <StartPlaceIcon id="pictures" />
          {L('Minhas imagens', 'My Pictures', 'Mis imágenes')}
        </button>
        <button type="button" className="place-strong" onClick={() => openFolder(ROOT_IDS.music)}>
          <StartPlaceIcon id="music" />
          {L('Minhas músicas', 'My Music', 'Mi música')}
        </button>
        <hr />
        <button type="button" className="place-strong" onClick={() => openFolder(ROOT_IDS.computer)}>
          <StartPlaceIcon id="computer" />
          {L('Meu computador', 'My Computer', 'Mi PC')}
        </button>
        <button type="button" onClick={() => openApp('control-panel')}>
          <StartPlaceIcon id="control" />
          {L('Painel de controle', 'Control Panel', 'Panel de control')}
        </button>
        <button
          type="button"
          onClick={() => {
            launchApp('control-panel', { section: 'apps' })
            close()
          }}
        >
          <StartPlaceIcon id="defaults" />
          {L('Definir acesso e padrões do programa', 'Set Program Access and Defaults', 'Configurar acceso y programas predeterminados')}
        </button>
        <button
          type="button"
          onClick={() => {
            launchApp('control-panel', { section: 'printers' })
            close()
          }}
        >
          <StartPlaceIcon id="printers" />
          {L('Impressoras e aparelhos de fax', 'Printers and Faxes', 'Impresoras y faxes')}
        </button>
        <hr />
        <button
          type="button"
          onClick={() => {
            summonClippy()
            close()
          }}
        >
          <StartPlaceIcon id="help" />
          {L('Ajuda e suporte', 'Help and Support', 'Ayuda y soporte técnico')}
        </button>
        <button type="button" onClick={() => launchApp('explorer', { folderId: ROOT_IDS.computer, search: '1' })}>
          <StartPlaceIcon id="search" />
          {L('Pesquisar', 'Search', 'Buscar')}
        </button>
        <button
          type="button"
          onClick={() => {
            onRun()
            close()
          }}
        >
          <StartPlaceIcon id="run" />
          {L('Executar...', 'Run...', 'Ejecutar...')}
        </button>
      </div>
      <div className="start-bottom">
        <button type="button" onClick={() => power('login')}>
          <StartPlaceIcon id="logoff" size={18} />
          {L('Fazer logoff', 'Log Off', 'Cerrar sesión')}
        </button>
        <button
          type="button"
          onClick={() => {
            onShutdown()
            close()
          }}
        >
          <StartPlaceIcon id="power" size={18} />
          {L('Desligar o computador', 'Turn Off Computer', 'Apagar el equipo')}
        </button>
      </div>
      {allOpen && (
        <div className="start-flyout" onMouseLeave={() => setGroupOpen(null)}>
          {PINNED.filter((id) => availableIds.has(id)).map((id) => {
            const app = getApp(id)
            if (!app) return null
            return (
              <button key={id} type="button" onClick={() => openApp(id)}>
                <AppIcon id={id} size={16} />
                {startProgramName(id, t(language, app.nameKey))}
              </button>
            )
          })}
          <hr />
          {GROUPS.map((group) => {
            const ids = group.ids.filter((id) => availableIds.has(id))
            if (ids.length === 0) return null
            return (
              <button
                key={group.title.pt}
                type="button"
                className={groupOpen === group.title.pt ? 'active' : ''}
                onMouseEnter={() => setGroupOpen(group.title.pt)}
                onClick={() => {
                  if (group.title.pt === 'Jogos') openFolder(ROOT_IDS.games)
                  else setGroupOpen(group.title.pt)
                }}
              >
                <StartPlaceIcon id="all" size={16} />
                {L(group.title.pt, group.title.en, group.title.es)}
                <span className="place-arrow">▶</span>
              </button>
            )
          })}
          {winePrograms.map((program) => (
            <button
              key={program.id}
              type="button"
              onClick={() => {
                launchApp('wine', { programId: program.id, title: program.name })
                close()
              }}
            >
              {wineIcons[program.id] ? (
                <img src={wineIcons[program.id]} width={16} height={16} alt="" />
              ) : (
                <AppIcon id="wine" size={16} />
              )}
              {program.name}
            </button>
          ))}
          <hr />
          <button
            type="button"
            onClick={() => {
              summonClippy()
              close()
            }}
          >
            <StartPlaceIcon id="help" size={16} />
            {L('Ajuda e suporte', 'Help and Support', 'Ayuda y soporte técnico')}
          </button>
        </div>
      )}
      {allOpen && groupOpen && (
        <div className="start-flyout nested">
          {(GROUPS.find((group) => group.title.pt === groupOpen)?.ids ?? [])
            .filter((id) => availableIds.has(id))
            .map((id) => {
              const app = getApp(id)
              if (!app) return null
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => openApp(id)}
                  onContextMenu={(event) => {
                    event.preventDefault()
                    pinDesktop(id, startProgramName(id, t(language, app.nameKey)), clock.currentDateString())
                  }}
                >
                  <AppIcon id={id} size={16} />
                  {startProgramName(id, t(language, app.nameKey))}
                </button>
              )
            })}
        </div>
      )}
      {placeFly === 'recent' && (
        <div className="start-flyout places">
          {recentDocs.length === 0 && <p>{L('(Vazio)', '(Empty)', '(Vacío)')}</p>}
          {recentDocs.map((node) => (
            <button key={node.id} type="button" onClick={() => openFile(node.id, node.mime)}>
              <AppIcon id={fileIconId(node)} size={16} />
              {node.name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
