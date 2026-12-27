import { useEffect, useMemo, useRef, useState } from 'react'
import { launchApp } from '../launch'
import { AppIcon, fileIconId } from '../icons'
import { MenuBar } from '../../os/menus/MenuBar'
import { extractZipEntryToTemp, extractZipToFolder, listZipNodeEntries } from '../../os/vfs/extract'
import { openVfsFile } from '../../os/vfs/openFile'
import { useVfs } from '../../os/vfs/store'
import { useClock } from '../../os/clock/store'
import { useSession } from '../../os/session/store'
import { ROOT_IDS } from '../../shared/ids'
import { formatBytes } from '../../shared/format'
import type { ZipEntry } from '../../emulation/zip'
import type { AppLaunchContext } from '../types'
import type { VfsNode } from '../../shared/types'
import { uiPair } from '../../shared/ui'


interface VisibleEntry {
  key: string
  name: string
  path: string
  folder: boolean
  size: number
  packed: number
}

function normalizePrefix(path: string): string {
  if (!path) return ''
  return path.endsWith('/') ? path : `${path}/`
}

function visibleEntries(entries: ZipEntry[], folder: string): VisibleEntry[] {
  const prefix = normalizePrefix(folder)
  const folders = new Map<string, VisibleEntry>()
  const files: VisibleEntry[] = []
  for (const entry of entries) {
    const name = entry.name.replace(/\\/g, '/')
    if (!name.startsWith(prefix)) continue
    const rest = name.slice(prefix.length)
    if (!rest) continue
    const slash = rest.indexOf('/')
    if (slash >= 0) {
      const folderName = rest.slice(0, slash)
      const path = `${prefix}${folderName}`
      if (!folders.has(path)) {
        folders.set(path, { key: path, name: folderName, path, folder: true, size: 0, packed: 0 })
      }
      continue
    }
    if (name.endsWith('/')) continue
    files.push({
      key: name,
      name: rest,
      path: name,
      folder: false,
      size: entry.uncompressedSize,
      packed: entry.compressedSize,
    })
  }
  return [...folders.values(), ...files]
}

function zipTypeLabel(name: string, folder: boolean, language: 'pt' | 'en' | 'es'): string {
  if (folder) return uiPair(language, "Pasta de arquivos", "File folder")
  const ext = name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toUpperCase() : ''
  return ext ? uiPair(language, `Arquivo ${ext}`, `${ext} File`) : uiPair(language, "Arquivo", "File")
}

export function WinRarApp({ payload, setTitle }: AppLaunchContext) {
  const language = useSession((s) => s.settings.language)
  const pt = language === 'pt'
  const nodes = useVfs((s) => s.nodes)
  const fileRef = useRef<HTMLInputElement>(null)
  const [fileId, setFileId] = useState(payload.fileId || '')
  const [entries, setEntries] = useState<ZipEntry[]>([])
  const [folder, setFolder] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const archive = fileId ? nodes[fileId] : undefined
  const payloadNode = payload.fileId ? nodes[payload.fileId] : undefined

  const loadArchive = async (node: VfsNode) => {
    setBusy(true)
    setStatus(uiPair(language, "Lendo o arquivo...", "Reading archive..."))
    try {
      const listed = await listZipNodeEntries(node)
      setFileId(node.id)
      setEntries(listed)
      setFolder('')
      setSelected([])
      setTitle(`${node.name} - WinRAR`)
      setStatus(pt ? `${listed.length} ${listed.length === 1 ? 'item' : 'itens'}` : `${listed.length} item(s)`)
    } catch (error) {
      setEntries([])
      setStatus(error instanceof Error ? error.message : uiPair(language, "Não foi possível abrir o arquivo.", "Could not open the archive."))
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (!payload.fileId) return
    if (!payloadNode) {
      setStatus(uiPair(language, "O arquivo compactado não está neste computador.", "The archive is not on this computer."))
      return
    }
    void loadArchive(payloadNode)
  }, [payload.fileId, payloadNode?.id, payloadNode?.blobId])

  const rows = useMemo(() => visibleEntries(entries, folder), [entries, folder])
  const selectedRows = rows.filter((row) => selected.includes(row.key))

  const extract = async (onlySelected: boolean) => {
    if (!archive) return
    setBusy(true)
    try {
      const names = onlySelected ? selectedRows.map((row) => row.path) : null
      if (onlySelected && (!names || names.length === 0)) {
        setStatus(uiPair(language, "Selecione os arquivos para extrair.", "Select the files to extract."))
        return
      }
      const folderId = await extractZipToFolder(archive, useClock.getState().currentDateString(), archive.parentId || ROOT_IDS.desktop, names)
      launchApp('explorer', { folderId })
      setStatus(uiPair(language, "Arquivos extraídos.", "Files extracted."))
    } catch (error) {
      setStatus(error instanceof Error ? error.message : uiPair(language, "Não foi possível extrair.", "Could not extract."))
    } finally {
      setBusy(false)
    }
  }

  const openSelected = async (row?: VisibleEntry) => {
    const target = row ?? selectedRows[0]
    if (!target || !archive) return
    if (target.folder) {
      setFolder(target.path)
      setSelected([])
      return
    }
    setBusy(true)
    try {
      const extracted = await extractZipEntryToTemp(archive, target.path, useClock.getState().currentDateString())
      await openVfsFile(extracted, useClock.getState().currentDateString())
    } catch (error) {
      setStatus(error instanceof Error ? error.message : uiPair(language, "Não foi possível abrir o arquivo.", "Could not open the file."))
    } finally {
      setBusy(false)
    }
  }

  const goUp = () => {
    if (!folder) return
    const parts = folder.split('/').filter(Boolean)
    parts.pop()
    setFolder(parts.join('/'))
    setSelected([])
  }

  const importLocal = async (file: File) => {
    const created = await useVfs.getState().importBlob(ROOT_IDS.downloads, file.name, file, useClock.getState().currentDateString(), file.type || 'application/zip')
    if (!created) {
      setStatus(uiPair(language, "Não foi possível copiar o arquivo.", "Could not copy the file."))
      return
    }
    await loadArchive(created)
  }

  return (
    <div className="app-winrar">
      <MenuBar
        menus={[
          {
            label: uiPair(language, "Arquivo", "File"),
            items: [
              { label: uiPair(language, "Abrir arquivo...", "Open archive..."), onClick: () => fileRef.current?.click() },
              { label: uiPair(language, "Extrair para...", "Extract to..."), disabled: !archive || busy, onClick: () => void extract(false) },
              { label: uiPair(language, "Fechar arquivo", "Close archive"), disabled: !archive, onClick: () => { setFileId(''); setEntries([]); setFolder(''); setSelected([]); setTitle('WinRAR'); setStatus('') } },
            ],
          },
          {
            label: uiPair(language, "Comandos", "Commands"),
            items: [
              { label: uiPair(language, "Extrair arquivos", "Extract files"), disabled: !archive || busy, onClick: () => void extract(selectedRows.length > 0) },
              { label: uiPair(language, "Visualizar", "View"), disabled: selectedRows.length !== 1 || busy, onClick: () => void openSelected() },
            ],
          },
        ]}
      />
      <div className="winrar-toolbar">
        <button type="button" onClick={() => fileRef.current?.click()}>{uiPair(language, "Abrir", "Open")}</button>
        <button type="button" disabled={!archive || busy} onClick={() => void extract(false)}>{uiPair(language, "Extrair para", "Extract To")}</button>
        <button type="button" disabled={!archive || selectedRows.length === 0 || busy} onClick={() => void extract(true)}>{uiPair(language, "Extrair selecionados", "Extract selected")}</button>
        <button type="button" disabled={selectedRows.length !== 1 || busy} onClick={() => void openSelected()}>{uiPair(language, "Visualizar", "View")}</button>
        <button type="button" disabled={!folder} onClick={goUp}>{uiPair(language, "Acima", "Up")}</button>
      </div>
      <div className="winrar-path">
        <AppIcon id="winrar" size={16} />
        <span>{archive ? `${archive.name}${folder ? `\\${folder.replace(/\//g, '\\')}` : ''}` : uiPair(language, "Nenhum arquivo aberto", "No archive open")}</span>
      </div>
      <div className="winrar-list">
        {archive ? (
          <table>
            <thead>
              <tr>
                <th>{uiPair(language, "Nome", "Name")}</th>
                <th>{uiPair(language, "Tamanho", "Size")}</th>
                <th>{uiPair(language, "Compactado", "Packed")}</th>
                <th>{uiPair(language, "Tipo", "Type")}</th>
              </tr>
            </thead>
            <tbody>
              {folder && (
                <tr onDoubleClick={goUp}>
                  <td colSpan={4}>..</td>
                </tr>
              )}
              {rows.map((row) => (
                <tr
                  key={row.key}
                  className={selected.includes(row.key) ? 'selected' : ''}
                  onClick={(event) => {
                    setSelected((current) => (event.ctrlKey ? (current.includes(row.key) ? current.filter((id) => id !== row.key) : [...current, row.key]) : [row.key]))
                  }}
                  onDoubleClick={() => void openSelected(row)}
                >
                  <td>
                    <AppIcon id={row.folder ? 'folder' : fileIconId({ mime: '', name: row.name, appId: null })} size={16} />
                    <span>{row.name}</span>
                  </td>
                  <td>{row.folder ? '' : formatBytes(row.size)}</td>
                  <td>{row.folder ? '' : formatBytes(row.packed)}</td>
                  <td>{zipTypeLabel(row.name, row.folder, language)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="winrar-empty">
            <AppIcon id="winrar" size={48} />
            <p>{uiPair(language, "Abra um arquivo .zip para ver, extrair e usar o conteúdo.", "Open a .zip archive to view, extract, and use its contents.")}</p>
            <button type="button" onClick={() => fileRef.current?.click()}>{uiPair(language, "Abrir arquivo...", "Open archive...")}</button>
          </div>
        )}
      </div>
      <div className="winrar-status">{busy ? (uiPair(language, "Aguarde...", "Please wait...")) : status || (uiPair(language, "Pronto", "Ready"))}</div>
      <input
        ref={fileRef}
        type="file"
        accept=".zip,application/zip,application/x-zip-compressed"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void importLocal(file)
        }}
      />
    </div>
  )
}
