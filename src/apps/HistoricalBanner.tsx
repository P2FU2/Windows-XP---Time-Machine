import { correspondenceOf, type AppCorrespondence } from '../os/historical/catalog'
import type { AppId } from '../shared/types'

export function HistoricalBanner({ appId, version }: { appId: AppId; version?: string }) {
  const item: AppCorrespondence | undefined = correspondenceOf(appId)
  if (!item) return null
  return (
    <p className="hist-banner">
      <strong>{item.localName}</strong>
      <span>correspondente histórico: {item.historicalName}</span>
      {version ? <span>{version}</span> : null}
    </p>
  )
}
