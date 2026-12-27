import { useEffect, useMemo, useRef, useState } from 'react'
import { launchApp } from '../launch'
import { AppIcon, ExplorerToolIcon, fileIconId, ShortcutOverlay, showsShortcutOverlay, type IconId } from '../icons'
import { ROOT_IDS } from '../../shared/ids'
import { formatBytes } from '../../shared/format'
import { t } from '../../shared/i18n'
import { localizedNodeName, ui } from '../../shared/ui'
import type { VfsNode } from '../../shared/types'
import { useClock } from '../../os/clock/store'
import { useSession } from '../../os/session/store'
import { folderSize, kindLabel, pathOf } from '../../os/vfs/ops'
import { useVfs } from '../../os/vfs/store'
import type { AppLaunchContext } from '../types'
import { MenuBar } from '../../os/menus/MenuBar'
import { useWindows } from '../../os/window-manager/store'
import { sounds } from '../../shared/audio'
import { ensureDownloadsFolder } from '../../os/vfs/downloads'
import { useDownloads } from '../../os/vfs/downloadJobs'
import { extractZipToFolder } from '../../os/vfs/extract'
import { importDroppedTransfer } from '../../os/vfs/importDrop'
import { openVfsFile } from '../../os/vfs/openFile'
import { OPEN_WITH_APPS, extensionOf, parseOpenWithApp, saveAssociation } from '../../os/vfs/associations'
import { importUserGame, isAllowedGameImport } from '../../emulation/imports'

type ViewMode = 'icons' | 'list' | 'details'

function nodeIcon(node: VfsNode): IconId {
  if (node.id === ROOT_IDS.disk) return 'drive'
  if (node.id === ROOT_IDS.floppy) return 'floppy'
  if (node.id === ROOT_IDS.cdrom) return 'cd'
  if (node.id === ROOT_IDS.shared) return 'shared'
  if (node.id === ROOT_IDS.documents) return 'documents'
  if (node.id === ROOT_IDS.pictures) return 'pictures'
  if (node.id === ROOT_IDS.music) return 'music-folder'
  if (node.id === ROOT_IDS.videos) return 'videos'
  if (node.id === ROOT_IDS.downloads) return 'downloads'
  if (node.id === ROOT_IDS.desktop) return 'desktop'
  if (node.id === ROOT_IDS.computer) return 'computer'
  if (node.id === ROOT_IDS.network) return 'network'
  if (node.id === ROOT_IDS.recycle) return 'recycle'
  if (node.kind === 'folder') return 'folder'
  return fileIconId(node)
}

function openNode(node: VfsNode, go: (id: string) => void, onEmptyDrive: (name: string) => void): void {
  if (node.id === ROOT_IDS.floppy || node.id === ROOT_IDS.cdrom) {
    sounds.exclamation()
    onEmptyDrive(node.name)
    return
  }
  if (node.kind === 'folder') {
    go(node.id)
    return
  }
  if (node.kind === 'shortcut') {
    if (node.targetId) {
      const target = useVfs.getState().nodes[node.targetId]
      if (target && !target.deleted) {
        if (target.kind === 'folder') {
          launchApp('explorer', { folderId: target.id })
          return
        }
        if (target.kind === 'file') {
          openNode(target, go, onEmptyDrive)
          return
        }
      }
      launchApp('explorer', { folderId: node.targetId })
      return
    }
    if (node.content.startsWith('wine:')) {
      launchApp('wine', { programId: node.content.slice(5), title: node.name })
      return
    }
    if (node.appId) launchApp(node.appId)
    return
  }
  void openVfsFile(node, useClock.getState().currentDateString())
}

function ToolGlyph({ kind }: { kind: 'back' | 'forward' | 'up' | 'search' | 'folders' | 'views' }) {
  return <ExplorerToolIcon kind={kind} />
}

function PlaceButton({ icon, label, onClick, disabled }: { icon: IconId; label: string; onClick: () => void; disabled?: boolean }) {
  const language = useSession((s) => s.settings.language)
  return (
    <button type="button" disabled={disabled} onClick={onClick}>
      <AppIcon id={icon} size={16} />
      <span>{ui(language, label)}</span>
    </button>
  )
}

function isUnderRecycle(nodes: Record<string, VfsNode>, id: string): boolean {
  let current: VfsNode | undefined = nodes[id]
  while (current) {
    if (current.id === ROOT_IDS.recycle) return true
    current = current.parentId ? nodes[current.parentId] : undefined
  }
  return false
}

function addressIcon(id: string): IconId {
  if (id === ROOT_IDS.computer) return 'computer'
  if (id === ROOT_IDS.documents) return 'documents'
  if (id === ROOT_IDS.pictures) return 'pictures'
  if (id === ROOT_IDS.music) return 'music-folder'
  if (id === ROOT_IDS.videos) return 'videos'
  if (id === ROOT_IDS.downloads) return 'downloads'
  if (id === ROOT_IDS.desktop) return 'desktop'
  if (id === ROOT_IDS.recycle) return 'recycle'
  return 'folder'
}

export function ExplorerApp({ payload, windowId, setTitle, setIcon }: AppLaunchContext) {
  const language = useSession((s) => s.settings.language)
  const tr = (text: string) => ui(language, text)
  const os = useSession((s) => s.settings.os)
  const user = useSession((s) => s.user)
  const nodes = useVfs((s) => s.nodes)
  const children = useVfs((s) => s.children)
  const explorerCwd = useVfs((s) => s.explorerCwd)
  const setExplorerCwd = useVfs((s) => s.setExplorerCwd)
  const mkdir = useVfs((s) => s.mkdir)
  const mkfile = useVfs((s) => s.mkfile)
  const recycle = useVfs((s) => s.recycle)
  const restore = useVfs((s) => s.restore)
  const purge = useVfs((s) => s.purge)
  const emptyBin = useVfs((s) => s.emptyBin)
  const copy = useVfs((s) => s.copy)
  const cut = useVfs((s) => s.cut)
  const paste = useVfs((s) => s.paste)
  const rename = useVfs((s) => s.rename)
  const importLocal = useVfs((s) => s.importLocal)
  const search = useVfs((s) => s.search)
  const sendDesktop = useVfs((s) => s.sendDesktop)
  const move = useVfs((s) => s.move)
  const startId = payload.folderId || (explorerCwd && explorerCwd !== ROOT_IDS.recycle ? explorerCwd : ROOT_IDS.computer)
  const [cwd, setCwd] = useState(startId)
  const [history, setHistory] = useState<string[]>([startId])
  const [historyIndex, setHistoryIndex] = useState(0)
  const historyRef = useRef(history)
  const historyIndexRef = useRef(historyIndex)
  historyRef.current = history
  historyIndexRef.current = historyIndex
  const [selected, setSelected] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(payload.search === '1')
  const [foldersPane, setFoldersPane] = useState(false)
  const [view, setView] = useState<ViewMode>('icons')
  const [props, setProps] = useState<VfsNode | null>(null)
  const [driveAlert, setDriveAlert] = useState<string | null>(null)
  const [downloadOpen, setDownloadOpen] = useState(false)
  const [downloadUrl, setDownloadUrl] = useState('')
  const [downloadError, setDownloadError] = useState('')
  const [downloadFolder, setDownloadFolder] = useState<string>(ROOT_IDS.downloads)
  const fileRef = useRef<HTMLInputElement>(null)
  const inRecycle = isUnderRecycle(nodes, cwd)
  const items = useMemo(() => {
    if (query.trim()) {
      if (!inRecycle) return search(query)
      const needle = query.trim().toLowerCase()
      return Object.values(nodes).filter((node) => node.deleted && node.id !== ROOT_IDS.recycle && isUnderRecycle(nodes, node.id) && node.name.toLowerCase().includes(needle))
    }
    return children(cwd, inRecycle)
  }, [children, cwd, inRecycle, nodes, query, search])
  const current = nodes[cwd]
  const isComputer = cwd === ROOT_IDS.computer && !query.trim()
  const recycleItems = children(ROOT_IDS.recycle, true)
  const userDocs = `${tr('Documentos de')} ${user.nickname || user.name || user.username}`

  const go = (id: string, record = true) => {
    setCwd(id)
    if (!isUnderRecycle(useVfs.getState().nodes, id)) setExplorerCwd(id)
    setQuery('')
    setSearchOpen(false)
    setSelected(null)
    setDriveAlert(null)
    sounds.navigation()
    if (!record) return
    const trimmed = historyRef.current.slice(0, historyIndexRef.current + 1)
    if (trimmed[trimmed.length - 1] === id) return
    const next = [...trimmed, id]
    setHistory(next)
    setHistoryIndex(next.length - 1)
  }

  useEffect(() => {
    setTitle(current ? localizedNodeName(current, language) : t(language, 'computer'))
    setIcon(addressIcon(cwd))
  }, [cwd, current?.name, language, setIcon, setTitle])

  useEffect(() => {
    if (selected && !items.some((item) => item.id === selected) && !isComputer) setSelected(null)
  }, [isComputer, items, selected])

  useEffect(() => {
    ensureDownloadsFolder(useClock.getState().currentDateString())
  }, [])

  const startDownload = () => {
    setDownloadError('')
    try {
      const job = useDownloads.getState().begin(downloadUrl, useClock.getState().currentDateString(), downloadFolder)
      launchApp('download', { jobId: job.id, title: job.name })
      setDownloadOpen(false)
      setDownloadUrl('')
    } catch (error) {
      setDownloadError(error instanceof Error ? error.message : 'Não foi possível baixar esse arquivo.')
    }
  }

  const hideProtected = localStorage.getItem('itm-cpl-hide') !== '0'
  const singleClick = localStorage.getItem('itm-cpl-click') === '1'
  const openItem = (item: VfsNode) => {
    if (singleClick) openNode(item, go, setDriveAlert)
    else setSelected(item.id)
  }
  const visibleItems = items
    .filter((item) => item.id !== ROOT_IDS.recycle && item.id !== ROOT_IDS.network && item.id !== ROOT_IDS.floppy && item.id !== ROOT_IDS.cdrom && item.id !== ROOT_IDS.shared)
    .filter((item) => !hideProtected || !item.system || item.kind !== 'file')
    .sort((a, b) => {
      const rank = (id: string) => (id === ROOT_IDS.pictures ? 0 : id === ROOT_IDS.music ? 1 : id === ROOT_IDS.videos ? 2 : 3)
      const delta = rank(a.id) - rank(b.id)
      return delta !== 0 ? delta : a.name.localeCompare(b.name, 'pt-BR')
    })
  const computerGroups = [
    {
      title: tr('Arquivos armazenados neste computador'),
      entries: [
        nodes[ROOT_IDS.shared] && { id: ROOT_IDS.shared, name: nodes[ROOT_IDS.shared].name, icon: 'shared' as IconId },
        nodes[ROOT_IDS.documents] && { id: ROOT_IDS.documents, name: userDocs, icon: 'documents' as IconId },
        nodes[ROOT_IDS.downloads] && { id: ROOT_IDS.downloads, name: 'Downloads', icon: 'downloads' as IconId },
      ].filter(Boolean) as { id: string; name: string; icon: IconId }[],
    },
    {
      title: tr('Unidades de disco rígido'),
      entries: nodes[ROOT_IDS.disk] ? [{ id: ROOT_IDS.disk, name: nodes[ROOT_IDS.disk].name, icon: 'drive' as IconId }] : [],
    },
    {
      title: tr('Dispositivos com armazenamento removível'),
      entries: [
        nodes[ROOT_IDS.floppy] && { id: ROOT_IDS.floppy, name: nodes[ROOT_IDS.floppy].name, icon: 'floppy' as IconId },
        nodes[ROOT_IDS.cdrom] && { id: ROOT_IDS.cdrom, name: nodes[ROOT_IDS.cdrom].name, icon: 'cd' as IconId },
      ].filter(Boolean) as { id: string; name: string; icon: IconId }[],
    },
  ]

  const selectedNode = selected ? nodes[selected] : null
  const detailsName = selectedNode ? localizedNodeName(selectedNode, language) : current ? localizedNodeName(current, language) : tr('Meu computador')
  const detailsKind = selectedNode
    ? kindLabel(selectedNode.kind, language)
    : isComputer || cwd === ROOT_IDS.documents
      ? tr('Pasta do sistema')
      : current
        ? kindLabel(current.kind, language)
        : ''

  return (
    <div className="app-explorer xp-explorer">
      <MenuBar
        menus={[
          {
            label: tr('Arquivo'),
            items: [
              ...(inRecycle
                ? [
                    { label: tr('Restaurar'), disabled: !selected, onClick: () => selected && restore(selected) },
                    { label: tr('Restaurar todos os itens'), disabled: !recycleItems.length, onClick: () => recycleItems.forEach((item) => restore(item.id)) },
                    { label: tr('Esvaziar Lixeira'), disabled: !recycleItems.length, onClick: () => emptyBin() },
                    { separator: true, label: '' },
                  ]
                : []),
              { label: tr('Nova pasta'), disabled: inRecycle, onClick: () => mkdir(cwd === ROOT_IDS.computer ? ROOT_IDS.desktop : cwd, tr('Nova pasta'), useClock.getState().currentDateString()) },
              { label: tr('Novo documento'), disabled: inRecycle, onClick: () => mkfile(cwd === ROOT_IDS.computer ? ROOT_IDS.documents : cwd, `${tr('Novo documento')}.txt`, useClock.getState().currentDateString()) },
              { label: tr('Importar...'), disabled: inRecycle, onClick: () => fileRef.current?.click() },
              { label: 'File Transfer...', onClick: () => launchApp('file-transfer', { folderId: cwd === ROOT_IDS.computer ? ROOT_IDS.downloads : cwd }) },
              { label: tr('Baixar da internet...'), onClick: () => { setDownloadError(''); setDownloadOpen(true) } },
              { label: tr('Abrir'), disabled: !selected, onClick: () => selectedNode && openNode(selectedNode, go, setDriveAlert) },
              { label: tr('Abrir com Bloco de notas'), disabled: !selectedNode || selectedNode.kind !== 'file', onClick: () => selectedNode && launchApp('notepad', { fileId: selectedNode.id }) },
              ...OPEN_WITH_APPS.filter((item) => item.id !== 'notepad').map((item) => ({
                label: `${tr('Abrir com')} ${item.label}`,
                disabled: !selectedNode || selectedNode.kind !== 'file',
                onClick: () => selectedNode && void openVfsFile(selectedNode, useClock.getState().currentDateString(), item.id),
              })),
              { label: tr('Associar extensão...'), disabled: !selectedNode || selectedNode.kind !== 'file', onClick: () => {
                if (!selectedNode) return
                const ext = extensionOf(selectedNode.name)
                if (!ext) {
                  window.alert(tr('Este arquivo não tem extensão.'))
                  return
                }
                const choice = window.prompt(`Abrir arquivos ${ext} com:\n${OPEN_WITH_APPS.map((item) => item.label).join(', ')}`, 'Visualizador')
                if (!choice) return
                const appId = parseOpenWithApp(choice)
                if (!appId) {
                  window.alert(tr('Aplicativo não reconhecido.'))
                  return
                }
                void saveAssociation(ext, appId)
              } },
              { label: tr('Extrair tudo...'), disabled: !selectedNode || !/\.zip$/i.test(selectedNode.name), onClick: () => {
                if (!selectedNode) return
                void extractZipToFolder(selectedNode, useClock.getState().currentDateString()).then((folderId) => go(folderId)).catch((error: unknown) => window.alert(error instanceof Error ? error.message : 'Não foi possível extrair.'))
              } },
              { label: tr('Adicionar à biblioteca'), disabled: !selectedNode || selectedNode.kind !== 'file', onClick: () => selectedNode && launchApp('emu-library', { fileId: selectedNode.id }) },
              { label: tr('Executar'), disabled: !selectedNode || selectedNode.kind !== 'file', onClick: () => {
                if (!selectedNode?.blobId) return
                void useVfs.getState().readBlob(selectedNode.blobId).then(async (blob) => {
                  if (!blob) throw new Error('Não foi possível ler o arquivo.')
                  const file = new File([blob], selectedNode.name, { type: selectedNode.mime })
                  if (!isAllowedGameImport(file)) throw new Error('Este arquivo não é um jogo reconhecido.')
                  const game = await importUserGame(file, { title: selectedNode.name.replace(/\.[^.]+$/, '') })
                  launchApp('emu-player', { gameId: game.id, title: game.title })
                }).catch((error: unknown) => window.alert(error instanceof Error ? error.message : 'Não foi possível executar.'))
              } },
              { separator: true, label: '' },
              { label: tr('Fechar'), onClick: () => useWindows.getState().close(windowId) },
            ],
          },
          {
            label: tr('Editar'),
            items: [
              { label: tr('Copiar'), disabled: !selected, onClick: () => selected && copy([selected]) },
              { label: tr('Recortar'), disabled: !selected, onClick: () => selected && cut([selected]) },
              { label: tr('Colar'), onClick: () => paste(cwd === ROOT_IDS.computer ? ROOT_IDS.desktop : cwd, useClock.getState().currentDateString()) },
              { separator: true, label: '' },
              {
                label: tr('Renomear'),
                disabled: !selected,
                onClick: () => {
                  const node = selected ? nodes[selected] : null
                  if (!node || node.system) return
                  const name = window.prompt(t(language, 'rename'), node.name)
                  if (name) rename(node.id, name)
                },
              },
              { label: tr('Excluir'), disabled: !selected, onClick: () => selected && (inRecycle ? purge(selected) : recycle(selected)) },
              { separator: true, label: '' },
              { label: tr('Enviar para a área de trabalho'), disabled: !selected, onClick: () => selected && sendDesktop(selected, useClock.getState().currentDateString()) },
              { label: tr('Mover para a área de trabalho'), disabled: !selected || Boolean(selectedNode?.system), onClick: () => selected && move(selected, ROOT_IDS.desktop) },
              { label: tr('Mover para...'), disabled: !selected || Boolean(selectedNode?.system), onClick: () => {
                if (!selected) return
                const path = window.prompt(tr('Pasta de destino'), 'C:\\Downloads')
                if (!path) return
                const target = useVfs.getState().resolve(ROOT_IDS.disk, path.replace(/^C:\\?/i, ''))
                if (!target || target.kind !== 'folder') {
                  window.alert(tr('Pasta não encontrada.'))
                  return
                }
                move(selected, target.id)
              } },
              { label: tr('Criar atalho'), disabled: !selected, onClick: () => selectedNode && useVfs.getState().mkshortcut(cwd === ROOT_IDS.computer ? ROOT_IDS.desktop : cwd, `${selectedNode.name} - Atalho`, useClock.getState().currentDateString(), selectedNode.id, null) },
            ],
          },
          {
            label: tr('Exibir'),
            items: [
              { label: tr('Ícones'), onClick: () => setView('icons') },
              { label: tr('Lista'), onClick: () => setView('list') },
              { label: tr('Detalhes'), onClick: () => setView('details') },
              { separator: true, label: '' },
              { label: tr('Meu computador'), onClick: () => go(ROOT_IDS.computer) },
              { label: tr('Meus documentos'), onClick: () => go(ROOT_IDS.documents) },
              { label: tr('Downloads'), onClick: () => go(ROOT_IDS.downloads) },
            ],
          },
          {
            label: tr('Favoritos'),
            items: [
              { label: tr('Meus documentos'), onClick: () => go(ROOT_IDS.documents) },
              { label: tr('Minhas imagens'), onClick: () => go(ROOT_IDS.pictures) },
              { label: tr('Minhas músicas'), onClick: () => go(ROOT_IDS.music) },
              { label: tr('Meus vídeos'), onClick: () => go(ROOT_IDS.videos) },
              { label: tr('Downloads'), onClick: () => go(ROOT_IDS.downloads) },
            ],
          },
          {
            label: tr('Ferramentas'),
            items: [
              { label: tr('Pesquisar'), onClick: () => setSearchOpen(true) },
              { label: tr('Opções de pasta'), onClick: () => launchApp('control-panel', { section: 'folder' }) },
            ],
          },
          {
            label: tr('Ajuda'),
            items: [{ label: inRecycle ? tr('Sobre a Lixeira') : tr('Sobre o Meu computador'), onClick: () => window.alert(inRecycle ? tr('Lixeira do Retro XP.') : tr('Meu computador do Retro XP.')) }],
          },
        ]}
      />

      <div className="xp-explorer-toolbar">
        <button type="button" disabled={historyIndex <= 0} onClick={() => {
          const next = historyIndex - 1
          setHistoryIndex(next)
          go(history[next] ?? ROOT_IDS.computer, false)
        }}>
          <ToolGlyph kind="back" />
          {tr('Voltar')}
        </button>
        <button type="button" disabled={historyIndex >= history.length - 1} onClick={() => {
          const next = historyIndex + 1
          setHistoryIndex(next)
          go(history[next] ?? ROOT_IDS.computer, false)
        }}>
          <ToolGlyph kind="forward" />
        </button>
        <button type="button" disabled={!current?.parentId} onClick={() => current?.parentId && go(current.parentId)}>
          <ToolGlyph kind="up" />
        </button>
        <button type="button" className={searchOpen ? 'active' : ''} onClick={() => { setSearchOpen((value) => !value); if (searchOpen) setQuery('') }}>
          <ToolGlyph kind="search" />
          {tr('Pesquisar')}
        </button>
        <button type="button" className={foldersPane ? 'active' : ''} onClick={() => setFoldersPane((value) => !value)}>
          <ToolGlyph kind="folders" />
          {tr('Pastas')}
        </button>
        <button type="button" onClick={() => setView((value) => (value === 'icons' ? 'list' : value === 'list' ? 'details' : 'icons'))}>
          <ToolGlyph kind="views" />
        </button>
        <input
          ref={fileRef}
          type="file"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) void importLocal(cwd === ROOT_IDS.computer ? ROOT_IDS.downloads : cwd, file, useClock.getState().currentDateString())
            event.target.value = ''
          }}
        />
      </div>

      <div className="xp-address">
        <span>{tr('Endereço')}</span>
        <div className="xp-address-field">
          <AppIcon id={addressIcon(cwd)} size={16} />
          <input readOnly value={current ? localizedNodeName(current, language) : ''} />
          <span className="xp-address-drop" aria-hidden="true">
            ▾
          </span>
        </div>
        <button type="button" className="xp-go" onClick={() => go(cwd)}>
          <img className="xp-go-arrow" src="/icons/xp/go.png" width={16} height={16} alt="" draggable={false} />
          {tr('Ir')}
        </button>
      </div>

      <div className="xp-explorer-body">
        <aside className="xp-places">
          {searchOpen ? (
            <div className="xp-search-pane">
              <strong>{tr('Pesquisar')}</strong>
              <label>
                {tr('Nome do arquivo')}
                <input value={query} onChange={(event) => setQuery(event.target.value)} autoFocus />
              </label>
              <button type="button" onClick={() => setQuery(query.trim())}>{tr('Pesquisar')}</button>
              <button type="button" onClick={() => { setQuery(''); setSearchOpen(false) }}>{tr('Voltar')}</button>
            </div>
          ) : foldersPane ? (
            <div className="xp-folder-tree">
              <strong>{tr('Pastas')}</strong>
              {[ROOT_IDS.computer, ROOT_IDS.disk, ROOT_IDS.documents, ROOT_IDS.pictures, ROOT_IDS.music, ROOT_IDS.videos, ROOT_IDS.downloads, ROOT_IDS.desktop, ROOT_IDS.shared, ROOT_IDS.network].map((id) => (
                <button key={id} type="button" className={cwd === id ? 'active' : ''} onClick={() => go(id)}>
                  <AppIcon id={addressIcon(id)} size={16} />
                  {nodes[id] ? localizedNodeName(nodes[id], language) : ''}
                </button>
              ))}
            </div>
          ) : (
            <>
              {inRecycle ? (
                <section>
                  <div className="xp-pane-head">
                    {tr('Tarefas da Lixeira')}
                    <span>⌃</span>
                  </div>
                  <PlaceButton icon="recycle" label="Esvaziar Lixeira" disabled={!recycleItems.length} onClick={() => emptyBin()} />
                  <PlaceButton icon="folder" label="Restaurar todos os itens" disabled={!recycleItems.length} onClick={() => recycleItems.forEach((item) => restore(item.id))} />
                  {selectedNode && (
                    <>
                      <PlaceButton icon="folder" label="Restaurar este item" onClick={() => restore(selectedNode.id)} />
                      <PlaceButton icon="recycle" label="Excluir este item" onClick={() => purge(selectedNode.id)} />
                    </>
                  )}
                </section>
              ) : isComputer ? (
                <section>
                  <div className="xp-pane-head">
                    {tr('Tarefas do sistema')}
                    <span>⌃</span>
                  </div>
                  <PlaceButton icon="computer" label="Exibir informações do sistema" onClick={() => launchApp('control-panel', { section: 'system' })} />
                  <PlaceButton icon="control-panel" label="Adicionar ou remover programas" onClick={() => launchApp('control-panel', { section: 'apps' })} />
                  <PlaceButton icon="display" label="Alterar papel de parede" onClick={() => launchApp('display', { tab: 'desktop' })} />
                </section>
              ) : (
                <section>
                  <div className="xp-pane-head">
                    {tr('Tarefas de arquivo e pasta')}
                    <span>⌃</span>
                  </div>
                  <PlaceButton icon="new-folder" label="Criar nova pasta" onClick={() => mkdir(cwd, tr('Nova pasta'), useClock.getState().currentDateString())} />
                  {cwd === ROOT_IDS.downloads && (
                    <PlaceButton icon="browser" label="Baixar arquivo da internet" onClick={() => { setDownloadError(''); setDownloadOpen(true) }} />
                  )}
                  {selectedNode ? (
                    <>
                      <PlaceButton
                        icon="rename"
                        label="Renomear este item"
                        disabled={Boolean(selectedNode.system)}
                        onClick={() => {
                          if (selectedNode.system) return
                          const name = window.prompt(t(language, 'rename'), selectedNode.name)
                          if (name) rename(selectedNode.id, name)
                        }}
                      />
                      <PlaceButton icon="move-to" label="Mover este item" onClick={() => selected && move(selected, ROOT_IDS.desktop)} />
                      <PlaceButton icon="copy-to" label="Copiar este item" onClick={() => selected && copy([selected])} />
                      <PlaceButton icon="mail" label="Enviar para a área de trabalho" onClick={() => selected && sendDesktop(selected, useClock.getState().currentDateString())} />
                      <PlaceButton icon="recycle" label="Excluir este item" onClick={() => selected && recycle(selected)} />
                      <PlaceButton icon="properties" label="Propriedades" onClick={() => setProps(selectedNode)} />
                    </>
                  ) : (
                    <>
                      <PlaceButton icon="publish" label="Publicar esta pasta na Web" onClick={() => window.alert(tr('Esta pasta fica só neste computador virtual.'))} />
                      <PlaceButton icon="share-folder" label="Compartilhar esta pasta" onClick={() => go(ROOT_IDS.shared)} />
                    </>
                  )}
                </section>
              )}
              <section>
                <div className="xp-pane-head">
                  {tr('Outros locais')}
                  <span>⌃</span>
                </div>
                {isComputer ? (
                  <>
                    <PlaceButton icon="network" label="Meus locais de rede" onClick={() => go(ROOT_IDS.network)} />
                    <PlaceButton icon="documents" label="Meus documentos" onClick={() => go(ROOT_IDS.documents)} />
                    <PlaceButton icon="downloads" label="Downloads" onClick={() => go(ROOT_IDS.downloads)} />
                    <PlaceButton icon="shared" label="Documentos compartilhados" onClick={() => go(ROOT_IDS.shared)} />
                    <PlaceButton icon="control-panel" label="Painel de controle" onClick={() => launchApp('control-panel')} />
                  </>
                ) : inRecycle ? (
                  <>
                    <PlaceButton icon="desktop" label="Área de trabalho" onClick={() => go(ROOT_IDS.desktop)} />
                    <PlaceButton icon="documents" label="Meus documentos" onClick={() => go(ROOT_IDS.documents)} />
                    <PlaceButton icon="computer" label="Meu computador" onClick={() => go(ROOT_IDS.computer)} />
                    <PlaceButton icon="network" label="Rede" onClick={() => go(ROOT_IDS.network)} />
                  </>
                ) : (
                  <>
                    <PlaceButton icon="desktop" label="Área de trabalho" onClick={() => go(ROOT_IDS.desktop)} />
                    <PlaceButton icon="downloads" label="Downloads" onClick={() => go(ROOT_IDS.downloads)} />
                    <PlaceButton icon="computer" label="Meu computador" onClick={() => go(ROOT_IDS.computer)} />
                    <PlaceButton icon="recycle" label="Lixeira" onClick={() => launchApp('recycle')} />
                  </>
                )}
              </section>
              <section>
                <div className="xp-pane-head">
                  {tr('Detalhes')}
                  <span>⌃</span>
                </div>
                <p>
                  <b>{detailsName}</b>
                  <small>{detailsKind}</small>
                </p>
              </section>
            </>
          )}
        </aside>

        <div
          className={`xp-explorer-main view-${view}${isComputer ? ' computer-view' : ''}`}
          onDragOver={(event) => {
            event.preventDefault()
            event.dataTransfer.dropEffect = 'copy'
          }}
          onDrop={(event) => {
            event.preventDefault()
            event.stopPropagation()
            if (inRecycle) {
              const id = event.dataTransfer.getData('application/x-itm-node')
              if (id) recycle(id)
              return
            }
            const target = cwd === ROOT_IDS.computer ? ROOT_IDS.downloads : cwd
            void importDroppedTransfer(target, event.dataTransfer, useClock.getState().currentDateString())
          }}
        >
          {cwd === ROOT_IDS.network && !query.trim() ? (
            <p className="xp-empty">{tr('Não há itens para mostrar em Meus locais de rede.')}</p>
          ) : cwd === ROOT_IDS.downloads && visibleItems.length === 0 && !query.trim() ? (
            <p className="xp-empty">{tr('Esta pasta recebe arquivos baixados da internet. Use Arquivo > Baixar da internet.')}</p>
          ) : isComputer ? (
            computerGroups.map((group) => (
              <section key={group.title} className="xp-drive-group">
                <h3>{group.title}</h3>
                <div className="xp-drive-grid">
                  {group.entries.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      className={selected === entry.id ? 'selected' : ''}
                      onClick={() => {
                        const node = nodes[entry.id]
                        if (singleClick && node) openNode(node, go, setDriveAlert)
                        else setSelected(entry.id)
                      }}
                      onDoubleClick={() => {
                        const node = nodes[entry.id]
                        if (node) openNode(node, go, setDriveAlert)
                      }}
                      draggable
                      onDragStart={(event) => {
                        event.dataTransfer.setData('application/x-itm-node', entry.id)
                        event.dataTransfer.effectAllowed = 'copyMove'
                      }}
                    >
                      <span className="xp-file-art">
                        <AppIcon id={entry.icon} size={40} />
                      </span>
                      <span>{nodes[entry.id] ? localizedNodeName(nodes[entry.id], language) : tr(entry.name)}</span>
                    </button>
                  ))}
                </div>
              </section>
            ))
          ) : view === 'details' ? (
            <table>
              <thead>
                <tr>
                  <th onClick={() => useVfs.getState().setSort('name')}>{tr('Nome')}</th>
                  <th onClick={() => useVfs.getState().setSort('size')}>{tr('Tamanho')}</th>
                  <th onClick={() => useVfs.getState().setSort('type')}>{tr('Tipo')}</th>
                  <th onClick={() => useVfs.getState().setSort('date')}>{tr('Data')}</th>
                </tr>
              </thead>
              <tbody>
                {visibleItems.map((item) => (
                  <tr
                    key={item.id}
                    className={selected === item.id ? 'selected' : ''}
                    onClick={() => openItem(item)}
                    onDoubleClick={() => openNode(item, go, setDriveAlert)}
                    draggable
                    onDragStart={(event) => {
                      event.dataTransfer.setData('application/x-itm-node', item.id)
                      event.dataTransfer.effectAllowed = 'copyMove'
                    }}
                    onDragOver={(event) => {
                      if (item.kind !== 'folder') return
                      event.preventDefault()
                      event.stopPropagation()
                      event.dataTransfer.dropEffect = 'copy'
                    }}
                    onDrop={(event) => {
                      if (item.kind !== 'folder') return
                      event.preventDefault()
                      event.stopPropagation()
                      void importDroppedTransfer(item.id, event.dataTransfer, useClock.getState().currentDateString())
                    }}
                  >
                    <td>
                      <span className="xp-file-art compact">
                        <AppIcon id={nodeIcon(item)} size={16} />
                        {showsShortcutOverlay(item) && <ShortcutOverlay size={8} />}
                      </span>
                      {localizedNodeName(item, language)}
                    </td>
                    <td>{item.kind === 'folder' ? '' : formatBytes(item.size)}</td>
                    <td>{kindLabel(item.kind, language)}</td>
                    <td>{item.historicalDate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="xp-drive-grid">
              {visibleItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={selected === item.id ? 'selected' : ''}
                  onClick={() => openItem(item)}
                  onDoubleClick={() => openNode(item, go, setDriveAlert)}
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.setData('application/x-itm-node', item.id)
                    event.dataTransfer.effectAllowed = 'copyMove'
                  }}
                  onDragOver={(event) => {
                    if (item.kind !== 'folder') return
                    event.preventDefault()
                    event.stopPropagation()
                    event.dataTransfer.dropEffect = 'copy'
                  }}
                  onDrop={(event) => {
                    if (item.kind !== 'folder') return
                    event.preventDefault()
                    event.stopPropagation()
                    void importDroppedTransfer(item.id, event.dataTransfer, useClock.getState().currentDateString())
                  }}
                >
                  <span className={`xp-file-art${view === 'list' ? ' compact' : ''}`}>
                    <AppIcon id={nodeIcon(item)} size={view === 'list' ? 16 : 48} />
                    {showsShortcutOverlay(item) && <ShortcutOverlay size={view === 'list' ? 8 : 24} />}
                  </span>
                  <span>{localizedNodeName(item, language)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {props && (
        <div className={`dialog ${os === 'retro-xp' ? 'window' : ''}`}>
          {os === 'retro-xp' ? (
            <div className="title-bar">
              <div className="title-bar-text">{localizedNodeName(props, language)}</div>
              <div className="title-bar-controls">
                <button type="button" aria-label="Close" title={tr('Fechar')} onClick={() => setProps(null)} />
              </div>
            </div>
          ) : (
            <strong>{localizedNodeName(props, language)}</strong>
          )}
          <div className={os === 'retro-xp' ? 'window-body' : undefined}>
            <p>{tr('Tipo')}: {kindLabel(props.kind, language)}</p>
            <p>{tr('Tamanho')}: {formatBytes(props.kind === 'folder' ? folderSize({ nodes, clipboard: null }, props.id) : props.size)}</p>
            <p>{tr('Caminho')}: {pathOf({ nodes, clipboard: null }, props.id)}</p>
            <p>{tr('Data histórica')}: {props.historicalDate}</p>
            <button type="button" onClick={() => setProps(null)}>
              {t(language, 'ok')}
            </button>
          </div>
        </div>
      )}
      {downloadOpen && (
        <div className={`dialog ${os === 'retro-xp' ? 'window' : ''}`}>
          {os === 'retro-xp' ? (
            <div className="title-bar">
              <div className="title-bar-text">{tr('Baixar da internet')}</div>
              <div className="title-bar-controls">
                <button type="button" aria-label="Close" title={tr('Fechar')} onClick={() => setDownloadOpen(false)} />
              </div>
            </div>
          ) : (
            <strong>{tr('Baixar da internet')}</strong>
          )}
          <div className={os === 'retro-xp' ? 'window-body' : undefined}>
            <p>{tr('Cole o endereço de um arquivo da internet. O download não executa o arquivo. Ele será salvo na pasta escolhida.')}</p>
            <input
              value={downloadUrl}
              onChange={(event) => setDownloadUrl(event.target.value)}
              onKeyDown={(event) => event.key === 'Enter' && downloadUrl.trim() && startDownload()}
              placeholder="https://"
              autoFocus
            />
            <label>
              {tr('Salvar em')}
              <select value={downloadFolder} onChange={(event) => setDownloadFolder(event.target.value)}>
                <option value={ROOT_IDS.downloads}>C:\Downloads</option>
                <option value={ROOT_IDS.documents}>{tr('Meus documentos')}</option>
                <option value={ROOT_IDS.desktop}>{tr('Área de trabalho')}</option>
                <option value={ROOT_IDS.pictures}>{tr('Minhas imagens')}</option>
                <option value={ROOT_IDS.music}>{tr('Minhas músicas')}</option>
              </select>
            </label>
            {downloadError && <p>{downloadError}</p>}
            <div className="dialog-actions">
              <button type="button" disabled={!downloadUrl.trim()} onClick={() => startDownload()}>
                {tr('Baixar')}
              </button>
              <button type="button" onClick={() => setDownloadOpen(false)}>
                {tr('Cancelar')}
              </button>
            </div>
          </div>
        </div>
      )}
      {driveAlert && (
        <div className={`dialog ${os === 'retro-xp' ? 'window' : ''}`}>
          {os === 'retro-xp' ? (
            <div className="title-bar">
              <div className="title-bar-text">{driveAlert}</div>
              <div className="title-bar-controls">
                <button type="button" aria-label="Close" title="Fechar" onClick={() => setDriveAlert(null)} />
              </div>
            </div>
          ) : (
            <strong>{driveAlert}</strong>
          )}
          <div className={os === 'retro-xp' ? 'window-body' : undefined}>
            <p>{tr('Não há disco na unidade. Insira um disco e tente novamente.')}</p>
            <button type="button" onClick={() => setDriveAlert(null)}>
              {t(language, 'ok')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export function RecycleApp(props: AppLaunchContext) {
  const folderId = props.payload.folderId || ROOT_IDS.recycle
  return <ExplorerApp key={`${props.windowId}:${folderId}:${props.payload.openNonce ?? ''}`} {...props} payload={{ ...props.payload, folderId }} />
}
