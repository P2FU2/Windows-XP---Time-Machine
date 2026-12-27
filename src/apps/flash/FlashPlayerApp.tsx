import { useEffect, useRef, useState } from 'react'
import { launchApp } from '../launch'
import { useSession } from '../../os/session/store'
import { useVfs } from '../../os/vfs/store'
import type { AppLaunchContext } from '../types'
import { uiPair } from '../../shared/ui'


const ARCHIVE_URL = 'https://archive.org/details/softwarelibrary_flash'
const SAMPLE_SWF = '/emulation/content/flash/nostalgia.swf'

interface RufflePlayerElement extends HTMLElement {
  load: (url: string) => Promise<void>
}

interface RuffleApi {
  newest: () => { createPlayer: () => RufflePlayerElement }
  config?: Record<string, string>
}

declare global {
  interface Window {
    RufflePlayer?: RuffleApi
  }
}

function loadScript(src: string): Promise<void> {
  const existing = document.querySelector(`script[src="${src}"]`)
  if (existing) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = src
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Falha ao carregar o Ruffle'))
    document.head.appendChild(script)
  })
}

export function FlashPlayerApp({ payload, setTitle }: AppLaunchContext) {
  const language = useSession((s) => s.settings.language)
  const pt = language === 'pt'
  const nodes = useVfs((s) => s.nodes)
  const stage = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [swfUrl, setSwfUrl] = useState(payload.url || '')
  const [status, setStatus] = useState('')
  const fileId = payload.fileId

  useEffect(() => {
    if (!fileId) return
    const node = nodes[fileId]
    if (!node?.blobId) {
      setStatus(uiPair(language, "O arquivo SWF não está neste computador.", "The SWF file is not on this computer."))
      return
    }
    setTitle(node.name)
    void useVfs.getState().blobUrl(node.blobId).then((url) => {
      if (url) setSwfUrl(url)
      else setStatus(uiPair(language, "Não foi possível ler o arquivo SWF.", "Could not read the SWF file."))
    })
  }, [fileId, nodes, pt, setTitle])

  useEffect(() => {
    if (!swfUrl || !stage.current) return
    let cancelled = false
    let player: RufflePlayerElement | null = null
    const host = stage.current
    setStatus(uiPair(language, "Carregando Ruffle...", "Loading Ruffle..."))
    void (async () => {
      window.RufflePlayer = window.RufflePlayer || ({} as RuffleApi)
      window.RufflePlayer.config = {
        publicPath: '/emulation/engines/ruffle/',
        autoplay: 'on',
        unmuteOverlay: 'hidden',
        letterbox: 'on',
      }
      await loadScript('/emulation/engines/ruffle/ruffle.js')
      if (cancelled || !window.RufflePlayer) return
      player = window.RufflePlayer.newest().createPlayer()
      player.style.width = '100%'
      player.style.height = '100%'
      host.replaceChildren(player)
      await player.load(swfUrl)
      if (!cancelled) setStatus('')
    })().catch((error: unknown) => {
      if (!cancelled) setStatus(error instanceof Error ? error.message : uiPair(language, "Falha no Ruffle.", "Ruffle failed."))
    })
    return () => {
      cancelled = true
      player?.remove()
      host.replaceChildren()
    }
  }, [pt, swfUrl])

  const openLocal = (file: File) => {
    if (!/\.swf$/i.test(file.name)) {
      setStatus(uiPair(language, "Escolha um arquivo .swf.", "Choose a .swf file."))
      return
    }
    setTitle(file.name)
    setSwfUrl(URL.createObjectURL(file))
  }

  if (swfUrl) {
    return (
      <div className="app-flash-player playing">
        <div className="flash-player-toolbar">
          <button type="button" onClick={() => fileRef.current?.click()}>
            {uiPair(language, "Abrir SWF...", "Open SWF...")}
          </button>
          <button type="button" onClick={() => setSwfUrl(SAMPLE_SWF)}>
            {uiPair(language, "Quadro Flash", "Flash sample")}
          </button>
          <span>{status}</span>
        </div>
        <div className="flash-player-stage" ref={stage} />
        <input
          ref={fileRef}
          type="file"
          accept=".swf,application/x-shockwave-flash"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) openLocal(file)
          }}
        />
      </div>
    )
  }

  return (
    <div
      className="app-flash-player"
      onDragOver={(event) => {
        event.preventDefault()
        event.dataTransfer.dropEffect = 'copy'
      }}
      onDrop={(event) => {
        event.preventDefault()
        const file = [...event.dataTransfer.files].find((item) => /\.swf$/i.test(item.name))
        if (file) openLocal(file)
      }}
    >
      <p>
        {uiPair(language, "Você pode executar arquivos flash .swf nesta versão do Windows XP. Graças ao Ruffle.", "You can run flash .swf files on this version of Windows XP. Thanks to Ruffle.")}
      </p>
      <p>{uiPair(language, "O suporte a ActionScript 3.0 ainda é limitado.", "Support for ActionScript 3.0 is limited at the moment.")}</p>
      <p>
        {uiPair(language, "Se você não tiver um arquivo flash .swf, veja este ", "If you don't have a flash .swf file, checkout out this ")}
        <button
          type="button"
          className="flash-archive-link"
          onClick={() => launchApp('browser', { url: ARCHIVE_URL, title: 'Internet Archive', mode: 'modern' })}
        >
          {uiPair(language, "arquivo nostálgico", "nostalgic archive")}
        </button>
        .
      </p>
      <div className="flash-player-actions">
        <button type="button" onClick={() => fileRef.current?.click()}>
          {uiPair(language, "Abrir SWF...", "Open SWF...")}
        </button>
        <button type="button" onClick={() => setSwfUrl(SAMPLE_SWF)}>
          {uiPair(language, "Executar Quadro Flash", "Play Flash sample")}
        </button>
      </div>
      {status && <p>{status}</p>}
      <input
        ref={fileRef}
        type="file"
        accept=".swf,application/x-shockwave-flash"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) openLocal(file)
        }}
      />
    </div>
  )
}
