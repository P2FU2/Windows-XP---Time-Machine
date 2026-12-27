import { useEffect, useMemo, useRef, useState } from 'react'
import { launchApp } from '../launch'
import { loadBuiltinCatalog, loadLibrary } from '../../emulation/catalog'
import { inspectGameFile } from '../../emulation/inspect'
import {
  clearSystemDisk,
  importUserGame,
  isAllowedCoverImport,
  isAllowedGameImport,
  loadSystemDisk,
  prepareUserLibrary,
  registerUserUrl,
  removeUserGame,
  storeSystemDisk,
  updateUserCover,
  updateUserGame,
} from '../../emulation/imports'
import { loadLicenseRegistry } from '../../emulation/licenses'
import { gameIsReady, missingRequirement } from '../../emulation/runtime'
import { exportAllSaves, exportGameSave } from '../../emulation/saves'
import { attachCatalogFiles, attachCatalogUrl, clearCatalogSlot } from '../../emulation/slots'
import { storageEstimate } from '../../emulation/storage'
import type { EmulationEngineInfo, EmulationFamily, EmulationGame, EmulationLicenseRecord } from '../../emulation/types'
import { HistoricalBanner } from '../HistoricalBanner'
import type { AppLaunchContext } from '../types'
import { useVfs } from '../../os/vfs/store'
import { MenuBar } from '../../os/menus/MenuBar'
import { useWindows } from '../../os/window-manager/store'
import { AppIcon, ExplorerToolIcon } from '../icons'

type FilterId = 'all' | 'ready' | 'mine' | EmulationFamily | `engine:${string}`
type ViewMode = 'icons' | 'list' | 'details'

const FAMILIES: { id: FilterId; label: string }[] = [
  { id: 'all', label: 'Todos os jogos' },
  { id: 'ready', label: 'Prontos para jogar' },
  { id: 'web', label: 'Web' },
  { id: 'wasm', label: 'WASM' },
  { id: 'emulation', label: 'Emulação' },
  { id: 'stream', label: 'Streaming' },
  { id: 'mine', label: 'Meus jogos' },
]

function filterLabel(filter: FilterId, engines: EmulationEngineInfo[]): string {
  if (filter.startsWith('engine:')) {
    const id = filter.slice(7)
    return engines.find((engine) => engine.id === id)?.name || id
  }
  return FAMILIES.find((item) => item.id === filter)?.label || 'Biblioteca de jogos'
}

export function LibraryApp({ payload, windowId }: Partial<AppLaunchContext> = {}) {
  const [games, setGames] = useState<EmulationGame[]>([])
  const [engines, setEngines] = useState<EmulationEngineInfo[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [filter, setFilter] = useState<FilterId>('all')
  const [view, setView] = useState<ViewMode>('icons')
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [licenses, setLicenses] = useState<EmulationLicenseRecord[]>([])
  const [showLicenses, setShowLicenses] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [importTitle, setImportTitle] = useState('')
  const [importYear, setImportYear] = useState('')
  const [importPlatform, setImportPlatform] = useState('')
  const [importCover, setImportCover] = useState<File | null>(null)
  const [importNote, setImportNote] = useState('')
  const [showUrlForm, setShowUrlForm] = useState(false)
  const [urlTitle, setUrlTitle] = useState('')
  const [urlValue, setUrlValue] = useState('')
  const [urlYear, setUrlYear] = useState('')
  const [urlPlatform, setUrlPlatform] = useState('Web')
  const [urlMode, setUrlMode] = useState<'embed' | 'external'>('embed')
  const [urlFamily, setUrlFamily] = useState<EmulationFamily>('web')
  const [urlCover, setUrlCover] = useState<File | null>(null)
  const [urlAuthorized, setUrlAuthorized] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editYear, setEditYear] = useState('')
  const [editPlatform, setEditPlatform] = useState('')
  const [editLimit, setEditLimit] = useState('')
  const [systemDisk, setSystemDisk] = useState<{ name: string; size: number } | null>(null)
  const [propsOpen, setPropsOpen] = useState(false)
  const [storageNote, setStorageNote] = useState('')
  const [slotUrl, setSlotUrl] = useState('')
  const [slotAuthorized, setSlotAuthorized] = useState(false)
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const importRef = useRef<HTMLInputElement>(null)
  const zipRef = useRef<HTMLInputElement>(null)
  const isoRef = useRef<HTMLInputElement>(null)
  const diskRef = useRef<HTMLInputElement>(null)
  const attachRef = useRef<HTMLInputElement>(null)

  const reload = () => {
    void loadLibrary()
      .then(setGames)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Falha ao ler a biblioteca'))
    void loadBuiltinCatalog()
      .then((catalog) => setEngines(catalog.engines))
      .catch(() => setEngines([]))
    void loadSystemDisk().then(setSystemDisk)
    void storageEstimate().then((info) => {
      const used = info.quota ? `${Math.round(info.usage / 1048576)} MB de ${Math.round(info.quota / 1048576)} MB` : 'cota indisponível'
      setStorageNote(`${info.persistent ? 'Armazenamento persistente concedido' : 'Armazenamento persistente ainda não concedido'} · ${used}`)
    })
  }

  const refresh = () => {
    setBusy(true)
    void prepareUserLibrary()
      .then(() => reload())
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Falha ao preparar a biblioteca'))
      .finally(() => setBusy(false))
  }

  useEffect(() => {
    refresh()
    void loadLicenseRegistry()
      .then((registry) => setLicenses(registry.integrations))
      .catch(() => setLicenses([]))
  }, [])

  useEffect(() => {
    const fileId = payload?.fileId
    if (!fileId) return
    const node = useVfs.getState().nodes[fileId]
    if (!node?.blobId) {
      setError('O arquivo selecionado não está no computador.')
      return
    }
    void useVfs.getState().readBlob(node.blobId).then((blob) => {
      if (!blob) {
        setError('Não foi possível ler o arquivo da pasta Downloads.')
        return
      }
      startImport(new File([blob], node.name, { type: node.mime }))
    })
  }, [payload?.fileId])

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return games
      .filter((game) => {
        const family = game.family || 'emulation'
        const matchesFilter =
          filter === 'all' ||
          (filter === 'ready' ? gameIsReady(game) : false) ||
          (filter === 'mine' ? Boolean(game.user) : false) ||
          (filter.startsWith('engine:') ? game.engine === filter.slice(7) : family === filter)
        const haystack = `${game.title} ${game.platform ?? ''} ${game.system} ${game.year ?? ''} ${game.engine}`.toLowerCase()
        return matchesFilter && (!needle || haystack.includes(needle))
      })
      .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
  }, [games, filter, query])
  const current = games.find((game) => game.id === selected) ?? null

  useEffect(() => {
    if (!current) return
    setEditTitle(current.title)
    setEditYear(current.year ? String(current.year) : '')
    setEditPlatform(current.platform || current.system)
    setEditLimit(current.limitations || '')
  }, [current])

  const openGame = (game: EmulationGame) => {
    const missing = missingRequirement(game)
    if (missing) {
      setError(missing)
      setSelected(game.id)
      setPropsOpen(true)
      return
    }
    setError('')
    launchApp('emu-player', { gameId: game.id, title: game.title })
  }

  const startImport = (file: File) => {
    if (!isAllowedGameImport(file)) {
      setError('Use um arquivo próprio: zip, iso, mdx, jsdos, nes, sfc, gba, swf, img, mpq, phd ou html.')
      return
    }
    setBusy(true)
    void inspectGameFile(file)
      .then((match) => {
        setPendingFile(file)
        setImportTitle(file.name.replace(/\.[^.]+$/, ''))
        setImportYear('')
        setImportPlatform(match.platform)
        setImportCover(null)
        setImportNote(`${match.format} · ${match.engine} · ${match.limitations}`)
        setError('')
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Falha ao ler o arquivo'))
      .finally(() => setBusy(false))
  }

  const parseYear = (value: string) => {
    if (!value.trim()) return undefined
    const year = Number(value)
    if (!Number.isInteger(year) || year < 1970 || year > 2026) throw new Error('Informe um ano entre 1970 e 2026, ou deixe em branco.')
    return year
  }

  const confirmImport = () => {
    if (!pendingFile) return
    try {
      const year = parseYear(importYear)
      if (importCover && !isAllowedCoverImport(importCover)) {
        setError('A capa precisa ser PNG, JPG, WEBP, GIF ou SVG de até 4 MB.')
        return
      }
      setBusy(true)
      void importUserGame(pendingFile, {
        title: importTitle,
        year,
        platform: importPlatform,
        cover: importCover,
      })
        .then((game) => {
          setPendingFile(null)
          setSelected(game.id)
          setError('')
          reload()
          if (game.playable !== false) launchApp('emu-player', { gameId: game.id, title: game.title })
        })
        .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Falha na importação'))
        .finally(() => setBusy(false))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ano inválido')
    }
  }

  const confirmUrl = () => {
    if (!urlAuthorized) {
      setError('Confirme que a URL é autorizada para uso neste computador.')
      return
    }
    try {
      const year = parseYear(urlYear)
      if (urlCover && !isAllowedCoverImport(urlCover)) {
        setError('A capa precisa ser PNG, JPG, WEBP, GIF ou SVG de até 4 MB.')
        return
      }
      setBusy(true)
      void registerUserUrl({
        title: urlTitle,
        url: urlValue,
        year,
        platform: urlPlatform,
        launchMode: urlMode,
        family: urlFamily,
        cover: urlCover,
      })
        .then((game) => {
          setShowUrlForm(false)
          setUrlTitle('')
          setUrlValue('')
          setUrlCover(null)
          setUrlAuthorized(false)
          setSelected(game.id)
          setError('')
          reload()
        })
        .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Falha ao cadastrar a URL'))
        .finally(() => setBusy(false))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ano inválido')
    }
  }

  const saveEdit = () => {
    if (!current?.user) return
    try {
      const year = parseYear(editYear)
      void updateUserGame(current.id, {
        title: editTitle.trim() || current.title,
        year,
        platform: editPlatform,
        limitations: editLimit,
      }).then(() => {
        setError('')
        reload()
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar')
    }
  }

  const changeCover = (file: File | undefined) => {
    if (!current?.user || !file) return
    if (!isAllowedCoverImport(file)) {
      setError('A capa precisa ser PNG, JPG, WEBP, GIF ou SVG de até 4 MB.')
      return
    }
    setBusy(true)
    void updateUserCover(current.id, file)
      .then(() => {
        setError('')
        reload()
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Falha ao guardar a capa'))
      .finally(() => setBusy(false))
  }

  const removeCurrent = () => {
    if (!current?.user) return
    void removeUserGame(current.id).then(() => {
      setSelected(null)
      setPropsOpen(false)
      reload()
    })
  }

  const attachDisk = (file: File) => {
    setBusy(true)
    void storeSystemDisk(file)
      .then(() => {
        setError('')
        reload()
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Falha ao anexar o disco de sistema'))
      .finally(() => setBusy(false))
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const host = (event.target as HTMLElement | null)?.closest?.('.os-window')
      if (host?.classList.contains('inactive')) return
      if (event.key === 'F5') {
        event.preventDefault()
        refresh()
      }
      if (event.key === 'Enter' && current && !(event.target instanceof HTMLInputElement) && !(event.target instanceof HTMLTextAreaElement)) {
        event.preventDefault()
        openGame(current)
      }
      if (event.key === 'Delete' && current?.user) removeCurrent()
      if (event.key === 'F2' && current) {
        event.preventDefault()
        setPropsOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [current])

  const place = filterLabel(filter, engines)
  const readyCount = visible.filter((game) => gameIsReady(game)).length

  return (
    <div
      className="emu-library xp-explorer"
      tabIndex={0}
      onDragOver={(event) => {
        event.preventDefault()
      }}
      onDrop={(event) => {
        event.preventDefault()
        const file = event.dataTransfer.files?.[0]
        if (file) startImport(file)
      }}
      onClick={() => setMenu(null)}
    >
      <HistoricalBanner appId="emu-library" version="Emuladores e jogos · execução só nesta biblioteca" />
      <MenuBar
        menus={[
          {
            label: 'Arquivo',
            items: [
              { label: 'Jogar', disabled: !current, shortcut: 'Enter', onClick: () => current && openGame(current) },
              { label: 'Importar jogo...', onClick: () => importRef.current?.click() },
              { label: 'Subir ZIP...', onClick: () => zipRef.current?.click() },
              { label: 'Instalar ISO/MDX...', onClick: () => isoRef.current?.click() },
              { label: 'Cadastrar URL...', onClick: () => setShowUrlForm(true) },
              { label: 'Disco de sistema...', onClick: () => diskRef.current?.click() },
              { separator: true, label: '' },
              { label: 'Propriedades', disabled: !current, shortcut: 'F2', onClick: () => current && setPropsOpen(true) },
              { label: 'Remover', disabled: !current?.user, shortcut: 'Del', onClick: removeCurrent },
              { separator: true, label: '' },
              { label: 'Fechar', onClick: () => windowId && useWindows.getState().close(windowId) },
            ],
          },
          {
            label: 'Editar',
            items: [
              { label: 'Ir para o primeiro item', onClick: () => setSelected(visible[0]?.id ?? null) },
              { label: 'Limpar seleção', onClick: () => setSelected(null) },
              { label: 'Pesquisar', shortcut: 'Ctrl+F', onClick: () => setSearchOpen(true) },
            ],
          },
          {
            label: 'Exibir',
            items: [
              { label: 'Ícones', checked: view === 'icons', onClick: () => setView('icons') },
              { label: 'Lista', checked: view === 'list', onClick: () => setView('list') },
              { label: 'Detalhes', checked: view === 'details', onClick: () => setView('details') },
              { separator: true, label: '' },
              { label: 'Atualizar', shortcut: 'F5', onClick: refresh },
              { label: 'Licenças dos motores', checked: showLicenses, onClick: () => setShowLicenses((value) => !value) },
            ],
          },
          {
            label: 'Ferramentas',
            items: [
              { label: 'Exportar todos os saves', onClick: () => void exportAllSaves().catch((err: unknown) => setError(err instanceof Error ? err.message : 'Falha ao exportar saves')) },
              { label: 'Exportar save deste jogo', disabled: !current?.saves, onClick: () => current && void exportGameSave(current.id, current.title).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Falha ao exportar o save')) },
              { label: 'Remover disco de sistema', disabled: !systemDisk, onClick: () => void clearSystemDisk().then(() => reload()) },
            ],
          },
          {
            label: 'Ajuda',
            items: [
              {
                label: 'Sobre a biblioteca',
                onClick: () =>
                  window.alert(
                    'A Biblioteca de jogos executa só emuladores e jogos deste computador. Títulos originais abrem na hora. Jogos comerciais só abrem com arquivos da sua cópia ou com uma URL autorizada.',
                  ),
              },
            ],
          },
        ]}
      />
      <div className="xp-explorer-toolbar">
        <button type="button" disabled={!current} onClick={() => current && openGame(current)}>
          <AppIcon id="emu-player" size={16} />
          Jogar
        </button>
        <button type="button" onClick={() => importRef.current?.click()}>
          <AppIcon id="folder" size={16} />
          Importar
        </button>
        <button type="button" onClick={() => setShowUrlForm((value) => !value)}>
          <AppIcon id="browser" size={16} />
          URL
        </button>
        <button type="button" className={searchOpen ? 'active' : ''} onClick={() => setSearchOpen((value) => !value)}>
          <ExplorerToolIcon kind="search" />
          Pesquisar
        </button>
        <button type="button" onClick={() => setView((value) => (value === 'icons' ? 'list' : value === 'list' ? 'details' : 'icons'))}>
          <ExplorerToolIcon kind="views" />
        </button>
        <button type="button" disabled={!current} onClick={() => current && setPropsOpen(true)}>
          <AppIcon id="properties" size={16} />
          Propriedades
        </button>
        <button type="button" onClick={refresh}>
          <img src="/icons/xp/ie-refresh.png" width={16} height={16} alt="" draggable={false} />
          Atualizar
        </button>
      </div>
      <div className="xp-address">
        <span>Endereço</span>
        <div className="xp-address-field">
          <AppIcon id="emu-library" size={16} />
          <input readOnly value={`Biblioteca de jogos\\${place}`} />
          <span className="xp-address-drop" aria-hidden="true">
            ▾
          </span>
        </div>
        {searchOpen && (
          <input
            className="emu-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Pesquisar nome, ano ou plataforma"
            autoFocus
          />
        )}
      </div>
      <input
        ref={importRef}
        type="file"
        hidden
        accept=".zip,.jsdos,.nes,.sfc,.smc,.gba,.gb,.gbc,.swf,.img,.ima,.iso,.mdx,.mds,.exe,.com,.html,.htm,.mpq,.phd"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) startImport(file)
        }}
      />
      <input
        ref={zipRef}
        type="file"
        hidden
        accept=".zip,application/zip,application/x-zip-compressed"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) startImport(file)
        }}
      />
      <input
        ref={isoRef}
        type="file"
        hidden
        accept=".iso,.mdx,.zip,application/x-iso9660-image,application/zip"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) startImport(file)
        }}
      />
      <input
        ref={diskRef}
        type="file"
        hidden
        accept=".img,.ima,.iso,.mdx"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) attachDisk(file)
        }}
      />
      {error && <p className="emu-error">{error}</p>}
      {busy && <p className="emu-policy">Processando...</p>}
      {pendingFile && (
        <form
          className="emu-import-form"
          onSubmit={(event) => {
            event.preventDefault()
            confirmImport()
          }}
        >
          <strong>Instalar arquivo próprio</strong>
          <span>{pendingFile.name}</span>
          <span>{importNote}</span>
          <label>
            Nome
            <input value={importTitle} onChange={(event) => setImportTitle(event.target.value)} />
          </label>
          <label>
            Ano
            <input value={importYear} onChange={(event) => setImportYear(event.target.value)} inputMode="numeric" />
          </label>
          <label>
            Plataforma
            <input value={importPlatform} onChange={(event) => setImportPlatform(event.target.value)} />
          </label>
          <label className="emu-import">
            Capa
            <input
              type="file"
              hidden
              accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
              onChange={(event) => setImportCover(event.target.files?.[0] ?? null)}
            />
          </label>
          {importCover && <span>{importCover.name}</span>}
          <button type="submit" disabled={busy}>
            Instalar
          </button>
          <button type="button" onClick={() => setPendingFile(null)}>
            Cancelar
          </button>
        </form>
      )}
      {showUrlForm && (
        <form
          className="emu-import-form"
          onSubmit={(event) => {
            event.preventDefault()
            confirmUrl()
          }}
        >
          <strong>Cadastrar URL autorizada</strong>
          <label>
            Nome
            <input value={urlTitle} onChange={(event) => setUrlTitle(event.target.value)} />
          </label>
          <label>
            URL
            <input value={urlValue} onChange={(event) => setUrlValue(event.target.value)} placeholder="https://" />
          </label>
          <label>
            Tipo
            <select value={urlFamily} onChange={(event) => setUrlFamily(event.target.value as EmulationFamily)}>
              <option value="web">Web</option>
              <option value="wasm">WASM</option>
              <option value="stream">Streaming</option>
            </select>
          </label>
          <label>
            Ano
            <input value={urlYear} onChange={(event) => setUrlYear(event.target.value)} inputMode="numeric" />
          </label>
          <label>
            Plataforma
            <input value={urlPlatform} onChange={(event) => setUrlPlatform(event.target.value)} />
          </label>
          <label>
            Abertura
            <select value={urlMode} onChange={(event) => setUrlMode(event.target.value as 'embed' | 'external')}>
              <option value="embed">Iframe, com janela externa se bloquear</option>
              <option value="external">Somente janela externa</option>
            </select>
          </label>
          <label className="emu-import">
            Capa
            <input
              type="file"
              hidden
              accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
              onChange={(event) => setUrlCover(event.target.files?.[0] ?? null)}
            />
          </label>
          {urlCover && <span>{urlCover.name}</span>}
          <label>
            <input type="checkbox" checked={urlAuthorized} onChange={(event) => setUrlAuthorized(event.target.checked)} />
            Confirmo que esta URL é autorizada
          </label>
          <button type="submit" disabled={busy}>
            Guardar URL
          </button>
          <button type="button" onClick={() => setShowUrlForm(false)}>
            Cancelar
          </button>
        </form>
      )}
      {showLicenses ? (
        <div className="emu-licenses">
          <p>Motores hospedados neste computador. Os arquivos dos jogos ficam separados e só entram com autorização ou envio do usuário.</p>
          <table>
            <thead>
              <tr>
                <th>Componente</th>
                <th>Licença</th>
                <th>Origem</th>
              </tr>
            </thead>
            <tbody>
              {licenses.map((item) => (
                <tr key={item.id}>
                  <td>{item.component}</td>
                  <td>{item.license}</td>
                  <td>{item.origin}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="xp-explorer-body emu-explorer-body">
          <aside className="xp-places">
            <section>
              <div className="xp-pane-head">
                Tarefas da biblioteca
                <span>⌃</span>
              </div>
              <button type="button" disabled={!current} onClick={() => current && openGame(current)}>
                <AppIcon id="emu-player" size={16} />
                Jogar o item selecionado
              </button>
              <button type="button" onClick={() => importRef.current?.click()}>
                <AppIcon id="folder" size={16} />
                Importar um jogo próprio
              </button>
              <button type="button" onClick={() => setShowUrlForm(true)}>
                <AppIcon id="browser" size={16} />
                Cadastrar URL autorizada
              </button>
              <button type="button" onClick={() => diskRef.current?.click()}>
                <AppIcon id="cd" size={16} />
                Anexar disco de sistema
              </button>
              <button type="button" disabled={!current} onClick={() => current && setPropsOpen(true)}>
                <AppIcon id="properties" size={16} />
                Propriedades
              </button>
              <button type="button" disabled={!current?.user} onClick={removeCurrent}>
                <AppIcon id="recycle" size={16} />
                Remover este jogo
              </button>
            </section>
            <section>
              <div className="xp-pane-head">
                Categorias
                <span>⌃</span>
              </div>
              {FAMILIES.map((item) => (
                <button key={item.id} type="button" className={filter === item.id ? 'active' : ''} onClick={() => setFilter(item.id)}>
                  <AppIcon id="folder" size={16} />
                  {item.label}
                </button>
              ))}
            </section>
            <section>
              <div className="xp-pane-head">
                Emuladores
                <span>⌃</span>
              </div>
              {engines.map((engine) => (
                <button
                  key={engine.id}
                  type="button"
                  className={filter === `engine:${engine.id}` ? 'active' : ''}
                  onClick={() => setFilter(`engine:${engine.id}`)}
                >
                  <AppIcon id="emu-player" size={16} />
                  {engine.name}
                </button>
              ))}
            </section>
            <section>
              <div className="xp-pane-head">
                Detalhes
                <span>⌃</span>
              </div>
              <p>
                <b>{current?.title || place}</b>
                <small>{current ? `${current.platform || current.system} · ${current.engine}` : `${visible.length} itens · ${readyCount} prontos`}</small>
                {current && <small>{gameIsReady(current) ? 'Pronto para jogar' : missingRequirement(current) || 'Aguardando arquivos'}</small>}
                {systemDisk && <small>Disco de sistema: {systemDisk.name}</small>}
                {storageNote && <small>{storageNote}</small>}
              </p>
            </section>
          </aside>
          <div className={`xp-explorer-main emu-main view-${view}`}>
            {visible.length === 0 ? (
              <p className="xp-empty">Não há jogos nesta pasta. Importe um arquivo próprio ou escolha outra categoria.</p>
            ) : view === 'details' ? (
              <table>
                <thead>
                  <tr>
                    <th>Nome</th>
                    <th>Plataforma</th>
                    <th>Ano</th>
                    <th>Motor</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((game) => (
                    <tr
                      key={game.id}
                      className={selected === game.id ? 'selected' : ''}
                      onClick={() => setSelected(game.id)}
                      onDoubleClick={() => openGame(game)}
                      onContextMenu={(event) => {
                        event.preventDefault()
                        setSelected(game.id)
                        setMenu({ x: event.clientX, y: event.clientY })
                      }}
                    >
                      <td>
                        {game.cover ? <img className="emu-row-cover" src={game.cover} alt="" /> : <AppIcon id="emu-library" size={16} />}
                        {game.title}
                      </td>
                      <td>{game.platform || game.system}</td>
                      <td>{game.year ?? ''}</td>
                      <td>{game.engine}</td>
                      <td>{gameIsReady(game) ? 'Pronto' : 'Anexar arquivos'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className={`emu-grid view-${view}`}>
                {visible.map((game) => (
                  <button
                    key={game.id}
                    type="button"
                    className={`emu-card ${selected === game.id ? 'selected' : ''}`}
                    onClick={() => setSelected(game.id)}
                    onDoubleClick={() => openGame(game)}
                    onContextMenu={(event) => {
                      event.preventDefault()
                      setSelected(game.id)
                      setMenu({ x: event.clientX, y: event.clientY })
                    }}
                  >
                    {game.cover ? <img src={game.cover} alt="" /> : <span className="emu-cover-fallback">{(game.platform || game.system).slice(0, 3)}</span>}
                    <strong>{game.title}</strong>
                    {view === 'icons' && (
                      <span>
                        {game.year ?? 's/d'} · {game.platform || game.system}
                      </span>
                    )}
                    <small>{gameIsReady(game) ? 'Pronto para jogar' : 'Anexar arquivos'}</small>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      <div className="emu-status status-bar">
        <p className="status-bar-field">
          {visible.length} objeto(s)
          {current ? ` · ${current.title}` : ''}
        </p>
        <p className="status-bar-field">{busy ? 'Processando...' : 'Emuladores e jogos'}</p>
      </div>
      {menu && current && (
        <div className="menu-drop emu-context" style={{ left: menu.x, top: menu.y }} onClick={(event) => event.stopPropagation()}>
          <button type="button" onClick={() => { setMenu(null); openGame(current) }}>
            Jogar
          </button>
          <button type="button" onClick={() => { setMenu(null); setPropsOpen(true) }}>
            Propriedades
          </button>
          {current.user && (
            <button type="button" onClick={() => { setMenu(null); removeCurrent() }}>
              Remover
            </button>
          )}
        </div>
      )}
      {propsOpen && current && (
        <div className="dialog window emu-props">
          <div className="title-bar">
            <div className="title-bar-text">Propriedades de {current.title}</div>
            <div className="title-bar-controls">
              <button type="button" aria-label="Close" title="Fechar" onClick={() => setPropsOpen(false)} />
            </div>
          </div>
          <div className="window-body">
            <div className="emu-props-icon">
              {current.cover ? <img src={current.cover} alt="" /> : <span className="emu-cover-fallback">Jogo</span>}
              {current.user && (
                <label className="emu-import">
                  Alterar ícone...
                  <input
                    type="file"
                    hidden
                    accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                    onChange={(event) => {
                      changeCover(event.target.files?.[0])
                      event.target.value = ''
                    }}
                  />
                </label>
              )}
            </div>
            <p>Tipo: {current.family || current.engine}</p>
            <p>Plataforma: {current.platform || current.system}</p>
            <p>Formato: {current.format || 'catalogo'}</p>
            <p>{current.limitations}</p>
            <p>
              Motor: {current.engine} · ambiente: {current.runtime || current.family}
            </p>
            {current.requiresGameFiles && (
              <label className="emu-import">
                Anexar arquivos da sua cópia
                <input
                  ref={attachRef}
                  type="file"
                  hidden
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    event.target.value = ''
                    if (!file) return
                    setBusy(true)
                    void attachCatalogFiles(current, file)
                      .then(() => {
                        setError('')
                        reload()
                      })
                      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Falha ao anexar os arquivos'))
                      .finally(() => setBusy(false))
                  }}
                />
              </label>
            )}
            {current.requiresAuthorizedUrl && (
              <form
                className="emu-import-form"
                onSubmit={(event) => {
                  event.preventDefault()
                  if (!slotAuthorized) {
                    setError('Confirme que a URL é autorizada para uso neste computador.')
                    return
                  }
                  setBusy(true)
                  void attachCatalogUrl(current, slotUrl, 'embed')
                    .then(() => {
                      setSlotUrl('')
                      setSlotAuthorized(false)
                      setError('')
                      reload()
                    })
                    .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Falha ao cadastrar a URL'))
                    .finally(() => setBusy(false))
                }}
              >
                <label>
                  URL autorizada
                  <input value={slotUrl} onChange={(event) => setSlotUrl(event.target.value)} placeholder="https://" />
                </label>
                <label>
                  <input type="checkbox" checked={slotAuthorized} onChange={(event) => setSlotAuthorized(event.target.checked)} />
                  Confirmo que esta URL é autorizada
                </label>
                <button type="submit" disabled={busy}>
                  Guardar URL
                </button>
              </form>
            )}
            {(current.attached || current.blobId || current.sourceUrl) && !current.user && (
              <button
                type="button"
                onClick={() => {
                  void clearCatalogSlot(current.id).then(() => reload())
                }}
              >
                Remover anexo
              </button>
            )}
            {current.saves && (
              <button
                type="button"
                onClick={() => {
                  void exportGameSave(current.id, current.title).catch((err: unknown) =>
                    setError(err instanceof Error ? err.message : 'Falha ao exportar o save'),
                  )
                }}
              >
                Exportar save
              </button>
            )}
            {current.user && (
              <form
                className="emu-import-form"
                onSubmit={(event) => {
                  event.preventDefault()
                  saveEdit()
                }}
              >
                <label>
                  Nome
                  <input value={editTitle} onChange={(event) => setEditTitle(event.target.value)} />
                </label>
                <label>
                  Ano
                  <input value={editYear} onChange={(event) => setEditYear(event.target.value)} />
                </label>
                <label>
                  Plataforma
                  <input value={editPlatform} onChange={(event) => setEditPlatform(event.target.value)} />
                </label>
                <label>
                  Limitações
                  <input value={editLimit} onChange={(event) => setEditLimit(event.target.value)} />
                </label>
                <button type="submit">Salvar ficha</button>
              </form>
            )}
            <div className="emu-props-actions">
              <button type="button" onClick={() => openGame(current)}>
                Jogar
              </button>
              <button type="button" onClick={() => setPropsOpen(false)}>
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
