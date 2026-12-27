import { useMemo, useRef, useState } from 'react'
import { ROOT_IDS } from '../../shared/ids'
import { useClock } from '../../os/clock/store'
import { useSession } from '../../os/session/store'
import { useVfs } from '../../os/vfs/store'
import { importDroppedTransfer, importRelativeFiles } from '../../os/vfs/importDrop'
import { useWindows } from '../../os/window-manager/store'
import type { AppLaunchContext } from '../types'
import { uiPair } from '../../shared/ui'


const DESTINATIONS = [
  { id: ROOT_IDS.downloads, pt: 'C:\\Downloads', en: 'C:\\Downloads' },
  { id: ROOT_IDS.documents, pt: 'Meus documentos', en: 'My Documents' },
  { id: ROOT_IDS.desktop, pt: 'Área de trabalho', en: 'Desktop' },
  { id: ROOT_IDS.pictures, pt: 'Minhas imagens', en: 'My Pictures' },
  { id: ROOT_IDS.music, pt: 'Minhas músicas', en: 'My Music' },
]

export function FileTransferApp({ payload, windowId }: AppLaunchContext) {
  const language = useSession((s) => s.settings.language)
  const pt = language === 'pt'
  const explorerCwd = useVfs((s) => s.explorerCwd)
  const nodes = useVfs((s) => s.nodes)
  const requested = payload.folderId || explorerCwd || ROOT_IDS.downloads
  const initial =
    requested === ROOT_IDS.computer || requested === ROOT_IDS.network || requested === ROOT_IDS.recycle || requested === ROOT_IDS.cdrom || requested === ROOT_IDS.floppy
      ? ROOT_IDS.downloads
      : requested
  const [folderId, setFolderId] = useState(nodes[initial]?.kind === 'folder' ? initial : ROOT_IDS.downloads)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const folderRef = useRef<HTMLInputElement>(null)
  const folders = useMemo(() => {
    const extra = Object.values(nodes).filter(
      (node) =>
        node.kind === 'folder' &&
        !node.deleted &&
        !node.system &&
        node.id !== ROOT_IDS.computer &&
        node.id !== ROOT_IDS.disk &&
        node.id !== ROOT_IDS.network &&
        node.id !== ROOT_IDS.recycle &&
        !DESTINATIONS.some((item) => item.id === node.id),
    )
    return extra.slice(0, 40)
  }, [nodes])

  const receive = async (work: () => Promise<number>) => {
    setBusy(true)
    try {
      const count = await work()
      setNote(count > 0 ? (pt ? `${count} arquivo(s) copiado(s).` : `${count} file(s) copied.`) : uiPair(language, "Nenhum arquivo foi copiado.", "No files were copied."))
    } catch (error) {
      setNote(error instanceof Error ? error.message : uiPair(language, "Não foi possível copiar.", "Could not copy."))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="app-file-transfer"
      onDragOver={(event) => {
        event.preventDefault()
        event.dataTransfer.dropEffect = 'copy'
      }}
      onDrop={(event) => {
        event.preventDefault()
        void receive(() => importDroppedTransfer(folderId, event.dataTransfer, useClock.getState().currentDateString()))
      }}
    >
      <p>
        {uiPair(language, "Você pode arrastar e soltar arquivos ou pastas do seu computador em qualquer pasta daqui para copiá-los para o Windows XP.", "You can drag and drop files or folders from your computer into any folder here to copy them into Windows XP.")}
      </p>
      <label>
        {uiPair(language, "Salvar em", "Save in")}
        <select value={folderId} onChange={(event) => setFolderId(event.target.value)}>
          {DESTINATIONS.map((item) => (
            <option key={item.id} value={item.id}>
              {uiPair(language, item.pt, item.en)}
            </option>
          ))}
          {folders.map((folder) => (
            <option key={folder.id} value={folder.id}>
              {folder.name}
            </option>
          ))}
        </select>
      </label>
      <button type="button" onClick={() => folderRef.current?.click()}>
        {uiPair(language, "Escolher pasta do computador", "Choose a folder from this computer")}
      </button>
      <input
        ref={(node) => {
          folderRef.current = node
          if (node) {
            node.setAttribute('webkitdirectory', '')
            node.setAttribute('directory', '')
          }
        }}
        type="file"
        multiple
        hidden
        onChange={(event) => {
          const files = [...(event.target.files ?? [])]
          event.target.value = ''
          if (files.length) void receive(() => importRelativeFiles(folderId, files, useClock.getState().currentDateString()))
        }}
      />
      {busy && <p>{uiPair(language, "Copiando...", "Copying...")}</p>}
      {note && <p>{note}</p>}
      <div className="dialog-actions">
        <button type="button" onClick={() => useWindows.getState().close(windowId)}>
          OK
        </button>
      </div>
    </div>
  )
}
