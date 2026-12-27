import { useEffect, useRef, useState } from 'react'
import { loc } from '../../shared/i18n'
import { useSession } from '../../os/session/store'
import { useVfs } from '../../os/vfs/store'
import { setCloseGuard } from '../../os/window-manager/closeGuard'
import { useWindows } from '../../os/window-manager/store'
import type { AppLaunchContext } from '../types'
import { readWineConsent, writeWineConsent } from '../../wine/consent'
import {
  bootWine,
  enableWineAudio,
  getWineGuest,
  onWineProgress,
  resetWineStore,
  runWineProgram,
  wineDosDownloads,
  wineGuestPathForDownload,
  wineLastError,
  wineLastLog,
  writeWineFile,
  type WineProgress,
} from '../../wine/engine'
import { launchWineProgram, registerNewWinePrograms, snapshotWineBaseline, uninstallWineProgram } from '../../wine/install'
import { isWindowsInstaller } from '../../wine/paths'

export function WineApp({ windowId, payload, setTitle }: AppLaunchContext) {
  if (payload.guestId) return <WineGuestSurface windowId={windowId} guestId={payload.guestId} setTitle={setTitle} />
  return <WineSession windowId={windowId} payload={payload} setTitle={setTitle} />
}

function WineGuestSurface({
  windowId,
  guestId,
  setTitle,
}: {
  windowId: string
  guestId: string
  setTitle: (title: string) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const win = useWindows((state) => state.windows.find((item) => item.id === windowId))
  const focusedId = useWindows((state) => state.focused()?.id)

  useEffect(() => {
    let attached: HTMLCanvasElement | null = null
    const onFocus = () => getWineGuest(guestId)?.focus()
    const attach = (focusCanvas: boolean) => {
      const guest = getWineGuest(guestId)
      const node = host.current
      if (!guest || !node) return false
      guest.canvas.style.width = `${guest.width}px`
      guest.canvas.style.height = `${guest.height}px`
      guest.canvas.tabIndex = 0
      if (guest.canvas.parentElement !== node) node.replaceChildren(guest.canvas)
      if (attached !== guest.canvas) {
        attached?.removeEventListener('focus', onFocus)
        guest.canvas.addEventListener('focus', onFocus)
        attached = guest.canvas
      }
      if (focusCanvas) guest.focus()
      setTitle(guest.title)
      return true
    }
    attach(true)
    const onTitle = () => setTitle(getWineGuest(guestId)?.title || 'Programa Windows')
    const timer = window.setInterval(() => {
      attach(false)
      onTitle()
    }, 500)
    setCloseGuard(windowId, () => {
      getWineGuest(guestId)?.close()
      return true
    })
    return () => {
      window.clearInterval(timer)
      attached?.removeEventListener('focus', onFocus)
      setCloseGuard(windowId, null)
    }
  }, [guestId, setTitle, windowId])

  useEffect(() => {
    if (focusedId !== windowId || win?.minimized) return
    getWineGuest(guestId)?.focus()
  }, [focusedId, guestId, win?.minimized, windowId])

  useEffect(() => {
    const guest = getWineGuest(guestId)
    if (!guest || !win) return
    guest.place(win.x, win.y)
    if (guest.decorations === 'client') {
      guest.canvas.style.width = `${guest.width}px`
      guest.canvas.style.height = `${guest.height}px`
      return
    }
    if (win.maximized) guest.setMaximized(true, Math.max(320, win.width - 8), Math.max(200, win.height - 28))
    else guest.resize(Math.max(160, win.width - 8), Math.max(120, win.height - 28))
  }, [guestId, win?.height, win?.maximized, win?.width, win?.x, win?.y])

  return <div ref={host} className="wine-guest" />
}

function WineSession({
  windowId,
  payload,
  setTitle,
}: {
  windowId: string
  payload: Record<string, string>
  setTitle: (title: string) => void
}) {
  const language = useSession((state) => state.settings.language)
  const L = (pt: string, en: string, es: string) => loc(language, pt, en, es)
  const [consent, setConsent] = useState(() => readWineConsent())
  const [network, setNetwork] = useState(true)
  const [progress, setProgress] = useState<WineProgress>({ phase: 'idle', message: '', done: 0, total: 0 })
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [logTick, setLogTick] = useState(0)
  const [rebuild, setRebuild] = useState(false)
  const started = useRef(false)

  useEffect(() => {
    setTitle(payload.title || L('Programas Windows', 'Windows programs', 'Programas de Windows'))
  }, [payload.title, setTitle])

  useEffect(() => onWineProgress(setProgress), [])

  useEffect(() => {
    const timer = window.setInterval(() => setLogTick((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!consent?.accepted || started.current) return
    started.current = true
    void (async () => {
      try {
        setStatus(L('Preparando o GEX + Wine Web…', 'Preparing GEX + Wine Web…', 'Preparando GEX + Wine Web…'))
        await bootWine()
        await enableWineAudio()
        await snapshotWineBaseline()
        if (payload.uninstallId) {
          await registerNewWinePrograms()
          setStatus(L('Desinstalando…', 'Uninstalling…', 'Desinstalando…'))
          await uninstallWineProgram(payload.uninstallId)
          setStatus(L('Programa removido do disco virtual.', 'Program removed from the virtual disk.', 'Programa quitado del disco virtual.'))
          return
        }
        if (payload.programId) {
          setStatus(L('Abrindo o programa instalado…', 'Opening the installed program…', 'Abriendo el programa instalado…'))
          const running = launchWineProgram(payload.programId)
          void registerNewWinePrograms()
          setStatus(L('O programa está em execução.', 'The program is running.', 'El programa está en ejecución.'))
          await running
          setStatus(L('O programa foi encerrado.', 'The program has exited.', 'El programa se cerró.'))
          return
        }
        await registerNewWinePrograms()
        const fileId = payload.fileId
        const node = fileId ? useVfs.getState().nodes[fileId] : null
        if (!node) throw new Error(L('O arquivo não está mais no computador.', 'The file is no longer on this computer.', 'El archivo ya no está en el equipo.'))
        if (!isWindowsInstaller(node.name) && !/\.exe$/i.test(node.name)) {
          throw new Error(L('Este arquivo não é um executável ou instalador Windows.', 'This file is not a Windows executable or installer.', 'Este archivo no es un ejecutable o instalador de Windows.'))
        }
        const blob = node.blobId ? await useVfs.getState().readBlob(node.blobId) : new Blob([node.content])
        if (!blob) throw new Error(L('Não foi possível ler o arquivo.', 'The file could not be read.', 'No se pudo leer el archivo.'))
        const bytes = new Uint8Array(await blob.arrayBuffer())
        const installer = /\.msi$/i.test(node.name) || /setup|install/i.test(node.name)
        setStatus(L('Copiando o arquivo para o disco virtual…', 'Copying the file to the virtual disk…', 'Copiando el archivo al disco virtual…'))
        await writeWineFile(wineGuestPathForDownload(node.name), bytes)
        setStatus(
          installer
            ? L('Iniciando o instalador original…', 'Starting the original installer…', 'Iniciando el instalador original…')
            : L('Iniciando o programa original…', 'Starting the original program…', 'Iniciando el programa original…'),
        )
        const watch = window.setInterval(() => {
          const failure = wineLastError()
          if (failure) setError(failure)
          const guests = useWindows.getState().windows.some((win) => win.appId === 'wine' && win.payload.guestId)
          if (guests && !failure) {
            setStatus(
              installer
                ? L('O instalador original está em execução.', 'The original installer is running.', 'El instalador original está en ejecución.')
                : L('O programa está em execução.', 'The program is running.', 'El programa está en ejecución.'),
            )
          }
          void registerNewWinePrograms().then((created) => {
            if (created.length) {
              setStatus(
                L(
                  `${created.map((item) => item.name).join(', ')} foi registrado. Os atalhos estão na área de trabalho e no menu Iniciar.`,
                  `${created.map((item) => item.name).join(', ')} was registered. Shortcuts are on the desktop and Start menu.`,
                  `${created.map((item) => item.name).join(', ')} quedó registrado. Los accesos están en el escritorio y en Inicio.`,
                ),
              )
            }
          })
        }, 800)
        try {
          await runWineProgram(wineDosDownloads(node.name))
        } finally {
          window.clearInterval(watch)
        }
        const created = await registerNewWinePrograms()
        if (wineLastError()) setError(wineLastError())
        else if (created.length) {
          setStatus(
            L(
              `${created.map((item) => item.name).join(', ')} foi registrado. Os atalhos estão na área de trabalho e no menu Iniciar.`,
              `${created.map((item) => item.name).join(', ')} was registered. Shortcuts are on the desktop and Start menu.`,
              `${created.map((item) => item.name).join(', ')} quedó registrado. Los accesos están en el escritorio y en Inicio.`,
            ),
          )
        } else if (installer) {
          setStatus(L('A instalação terminou. Os atalhos estão na área de trabalho e no menu Iniciar.', 'Install finished. Shortcuts are on the desktop and Start menu.', 'La instalación terminó. Los accesos están en el escritorio y en Inicio.'))
        } else {
          setStatus(L('O programa foi encerrado.', 'The program has exited.', 'El programa se cerró.'))
        }
      } catch (caught) {
        const raw = caught instanceof Error ? caught.message : String(caught)
        const message = /already made one/i.test(raw)
          ? L('O GEX já está em execução nesta página. Recarregue para iniciar de novo.', 'GEX is already running on this page. Reload to start again.', 'GEX ya está en ejecución en esta página. Recargue para iniciar de nuevo.')
          : raw
        setError(message)
        setRebuild(/registro virtual|disco virtual/i.test(raw))
      }
    })()
  }, [consent, payload.fileId, payload.programId, payload.uninstallId])

  if (!consent?.accepted) {
    return (
      <div className="wine-session">
        <p>
          {L(
            'Os programas Windows rodam isolados no GEX + Wine Web. Eles não acessam os arquivos do computador hospedeiro.',
            'Windows programs run isolated in GEX + Wine Web. They cannot reach the host computer files.',
            'Los programas de Windows se ejecutan aislados en GEX + Wine Web. No acceden a los archivos del equipo anfitrión.',
          )}
        </p>
        <label>
          <input type="checkbox" checked={network} onChange={(event) => setNetwork(event.target.checked)} />
          {L('Permitir rede para o ambiente Windows', 'Allow network access for the Windows environment', 'Permitir red para el entorno de Windows')}
        </label>
        <div className="wine-actions">
          <button
            type="button"
            onClick={() => {
              const next = { accepted: true, network }
              writeWineConsent(next)
              setConsent(next)
            }}
          >
            {L('Autorizar', 'Allow', 'Autorizar')}
          </button>
          <button type="button" onClick={() => useWindows.getState().close(windowId)}>
            {L('Cancelar', 'Cancel', 'Cancelar')}
          </button>
        </div>
      </div>
    )
  }

  const percent = progress.total > 0 ? Math.min(100, Math.round((progress.done / progress.total) * 100)) : 0
  return (
    <div className="wine-session">
      {error ? <p className="wine-error">{error}</p> : <p>{status || progress.message}</p>}
      {rebuild && (
        <div className="wine-actions">
          <button
            type="button"
            onClick={() => {
              void (async () => {
                setRebuild(false)
                setError('')
                setStatus(L('Reconstruindo o disco virtual…', 'Rebuilding the virtual disk…', 'Reconstruyendo el disco virtual…'))
                await resetWineStore()
                window.location.reload()
              })()
            }}
          >
            {L('Reconstruir disco virtual', 'Rebuild virtual disk', 'Reconstruir disco virtual')}
          </button>
        </div>
      )}
      {error && logTick >= 0 && wineLastLog() ? <pre className="wine-log">{wineLastLog().slice(-4000)}</pre> : null}
      {progress.phase === 'download' && (
        <div className="wine-bar" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${percent}%` }} />
        </div>
      )}
      {progress.phase === 'failed' && <p className="wine-error">{progress.message}</p>}
      <p className="wine-note">
        {L(
          'A instalação e a execução usam somente o GEX + Wine Web. O disco virtual permanece neste navegador.',
          'Install and run use only GEX + Wine Web. The virtual disk stays in this browser.',
          'La instalación y la ejecución usan solo GEX + Wine Web. El disco virtual permanece en este navegador.',
        )}
      </p>
    </div>
  )
}
