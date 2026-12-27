import { useEffect, useState } from 'react'
import { useVfs } from '../../os/vfs/store'
import type { AppLaunchContext } from '../types'

export function ImageViewerApp({ payload, setTitle }: AppLaunchContext) {
  const fileId = payload.fileId
  const node = useVfs((s) => (fileId ? s.nodes[fileId] : undefined))
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!fileId) return
    const current = useVfs.getState().nodes[fileId]
    if (!current) return
    setTitle(current.name)
    if (current.blobId) {
      void useVfs.getState().readBlob(current.blobId).then((blob) => {
        if (!blob) return
        const pdf = current.mime.includes('pdf') || current.name.toLowerCase().endsWith('.pdf')
        const typed = pdf && blob.type !== 'application/pdf' ? new Blob([blob], { type: 'application/pdf' }) : blob
        setUrl(URL.createObjectURL(typed))
      })
    } else if (current.content.startsWith('data:')) {
      setUrl(current.content)
    }
  }, [fileId, setTitle])

  if (!node) return <div className="app-viewer">Nenhuma imagem selecionada.</div>
  const pdf = node.mime.includes('pdf') || node.name.toLowerCase().endsWith('.pdf')
  const video = node.mime.startsWith('video/') || /\.(mp4|webm|ogv)$/i.test(node.name)
  return (
    <div className="app-viewer">
      {url && pdf ? <iframe title={node.name} src={url} style={{ width: '100%', height: '100%', border: 0 }} /> : null}
      {url && video ? <video src={url} controls style={{ maxWidth: '100%', maxHeight: '100%' }} /> : null}
      {url && !pdf && !video ? <img src={url} alt={node.name} /> : null}
      {!url ? <p>Carregando...</p> : null}
    </div>
  )
}
