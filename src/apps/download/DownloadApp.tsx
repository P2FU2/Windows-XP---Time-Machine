import { useEffect, useMemo, useState } from 'react'
import { loc } from '../../shared/i18n'
import { useClock } from '../../os/clock/store'
import { useSession } from '../../os/session/store'
import { useDownloads } from '../../os/vfs/downloadJobs'
import { openVfsFile } from '../../os/vfs/openFile'
import { useVfs } from '../../os/vfs/store'
import { setCloseGuard } from '../../os/window-manager/closeGuard'
import { useWindows } from '../../os/window-manager/store'
import { launchApp } from '../launch'
import type { AppLaunchContext } from '../types'
import {
  downloadPercent,
  downloadWindowTitle,
  formatDownloadRate,
  formatDownloadSize,
  formatRemaining,
  remainingSeconds,
} from './downloadCopy'

const CLOSE_KEY = 'itm-download-close-when-done'

function folderLabel(folderId: string, language: 'pt' | 'en' | 'es'): string {
  const node = useVfs.getState().nodes[folderId]
  if (!node) return loc(language, 'Pasta temporária', 'Temporary folder', 'Carpeta temporal')
  if (node.id === 'downloads') return 'C:\\Downloads'
  return node.name
}

export function DownloadApp({ windowId, payload, setTitle }: AppLaunchContext) {
  const language = useSession((s) => s.settings.language)
  const date = useClock((s) => s.currentDateString())
  const job = useDownloads((s) => s.jobs.find((item) => item.id === payload.jobId) ?? s.history.find((item) => item.id === payload.jobId))
  const cancel = useDownloads((s) => s.cancel)
  const pause = useDownloads((s) => s.pause)
  const resume = useDownloads((s) => s.resume)
  const [closeWhenDone, setCloseWhenDone] = useState(() => localStorage.getItem(CLOSE_KEY) === '1')
  const L = (pt: string, en: string, es: string) => loc(language, pt, en, es)

  const percent = job ? downloadPercent(job.received, job.total || job.received) : 0
  const done = job?.status === 'done'
  const running = job?.status === 'running' || job?.status === 'queued'
  const paused = job?.status === 'paused'
  const title = job ? downloadWindowTitle(language, job.name, percent, done) : L('Download', 'Download', 'Descarga')

  useEffect(() => {
    setTitle(title)
  }, [setTitle, title])

  useEffect(() => {
    setCloseGuard(windowId, () => {
      const current = useDownloads.getState().jobs.find((item) => item.id === payload.jobId)
      if (current && (current.status === 'running' || current.status === 'queued' || current.status === 'paused')) {
        cancel(current.id)
      }
      return true
    })
    return () => setCloseGuard(windowId, null)
  }, [cancel, payload.jobId, windowId])

  useEffect(() => {
    if (done && closeWhenDone) useWindows.getState().close(windowId)
  }, [closeWhenDone, done, windowId])

  const destination = useMemo(() => (job ? folderLabel(job.folderId, language) : ''), [job, language])
  const remain = job ? remainingSeconds(job.received, job.total, job.speed) : Number.POSITIVE_INFINITY

  if (!job) {
    return (
      <div className="dl-window">
        <p>{L('Este download não está mais disponível.', 'This download is no longer available.', 'Esta descarga ya no está disponible.')}</p>
      </div>
    )
  }

  return (
    <div className="dl-window">
      <div className="dl-anim" aria-hidden="true">
        <img className="dl-globe" src="/icons/xp/dl-globe.png" width={32} height={32} alt="" />
        {running && (
          <>
            <img className="dl-page dl-page-a" src="/icons/xp/dl-page.png" width={16} height={16} alt="" />
            <img className="dl-page dl-page-b" src="/icons/xp/dl-page.png" width={16} height={16} alt="" />
            <img className="dl-page dl-page-c" src="/icons/xp/dl-page.png" width={16} height={16} alt="" />
          </>
        )}
        <img className="dl-folder" src="/icons/xp/folder.png" width={32} height={32} alt="" />
      </div>
      <p className="dl-opening">
        {done ? L('Concluído:', 'Completed:', 'Completado:') : paused ? L('Pausado:', 'Paused:', 'Pausado:') : L('Abrindo:', 'Opening:', 'Abriendo:')}
      </p>
      <p className="dl-name">{job.name}</p>
      <p className="dl-url" title={job.url}>
        {job.url}
      </p>
      <div className="dl-bar" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${percent}%` }} />
      </div>
      {job.status === 'error' ? (
        <p className="dl-line">{job.error}</p>
      ) : done ? (
        <p className="dl-line">
          {L('Download concluído', 'Download complete', 'Descarga completa')} ({formatDownloadSize(job.received, language)})
        </p>
      ) : paused ? (
        <p className="dl-line">
          {L('Download pausado', 'Download paused', 'Descarga pausada')} ({formatDownloadSize(job.received, language)} {L('de', 'of', 'de')} {formatDownloadSize(job.total || job.received, language)})
        </p>
      ) : (
        <p className="dl-line">
          {`${L('Tempo restante estimado', 'Estimated time left', 'Tiempo restante estimado')} ${formatRemaining(remain, language)} (${formatDownloadSize(job.received, language)} ${L('de', 'of', 'de')} ${formatDownloadSize(job.total || job.received, language)} ${L('copiados', 'copied', 'copiados')})`}
        </p>
      )}
      <p className="dl-line">
        {L('Fazer o download em:', 'Download to:', 'Descargar en:')} {destination}
      </p>
      <p className="dl-line">
        {L('Taxa de transferência:', 'Transfer rate:', 'Velocidad de transferencia:')} {formatDownloadRate(job.speed, language)}
      </p>
      <label className="dl-close">
        <input
          type="checkbox"
          checked={closeWhenDone}
          onChange={(event) => {
            const next = event.target.checked
            setCloseWhenDone(next)
            localStorage.setItem(CLOSE_KEY, next ? '1' : '0')
          }}
        />
        {L(
          'Fechar a caixa de diálogo quando o download for concluído',
          'Close this dialog box when the download completes',
          'Cerrar el cuadro de diálogo cuando finalice la descarga',
        )}
      </label>
      <div className="dl-actions">
        <button
          type="button"
          disabled={!done || !job.fileId}
          onClick={() => {
            const node = job.fileId ? useVfs.getState().nodes[job.fileId] : null
            if (node) void openVfsFile(node, date)
          }}
        >
          {L('Abrir', 'Open', 'Abrir')}
        </button>
        <button type="button" disabled={!done} onClick={() => launchApp('explorer', { folderId: job.folderId })}>
          {L('Abrir pasta', 'Open folder', 'Abrir carpeta')}
        </button>
        {running && (
          <button type="button" onClick={() => pause(job.id)}>
            {L('Pausar', 'Pause', 'Pausar')}
          </button>
        )}
        {paused && (
          <button type="button" onClick={() => void resume(job.id, date)}>
            {L('Retomar', 'Resume', 'Reanudar')}
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            if (running || paused) cancel(job.id)
            useWindows.getState().close(windowId)
          }}
        >
          {done || job.status === 'error' || job.status === 'cancelled' ? L('Fechar', 'Close', 'Cerrar') : L('Cancelar', 'Cancel', 'Cancelar')}
        </button>
      </div>
    </div>
  )
}
