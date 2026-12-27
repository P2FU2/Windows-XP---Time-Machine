import type { AppId, Intensity } from '../../shared/types'
import { FUTURE_APP_IDS } from '../../shared/types'

export interface HistoricalItem {
  publishedAt: string
}

const FUTURE_APP_RELEASE: Partial<Record<AppId, string>> = {
  social: '2004-01-24',
  messenger: '1999-07-22',
  mail: '1996-07-04',
  music: '2001-01-01',
  browser: '1995-08-16',
  search: '1998-09-04',
  gameportal: '2004-03-01',
  icq: '2005-02-07',
  outlook: '2001-10-25',
  companion: '2001-10-25',
  mirc: '1995-02-28',
}

export function parseHistoricalDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, (month ?? 1) - 1, day ?? 1, 12, 0, 0, 0)
}

export function compareHistorical(a: string, b: string): number {
  return parseHistoricalDate(a).getTime() - parseHistoricalDate(b).getTime()
}

export function isOnOrBefore(publishedAt: string, selectedDate: string): boolean {
  return compareHistorical(publishedAt, selectedDate) <= 0
}

export function filterByDate<T extends HistoricalItem>(items: T[], selectedDate: string): T[] {
  return items.filter((item) => isOnOrBefore(item.publishedAt, selectedDate))
}

export function isAppAvailable(appId: AppId, selectedDate: string, fidelity: Intensity): boolean {
  if (fidelity === 'low') return true
  if (!FUTURE_APP_IDS.includes(appId)) return true
  const release = FUTURE_APP_RELEASE[appId]
  if (!release) return true
  if (fidelity === 'medium') {
    return parseHistoricalDate(selectedDate).getFullYear() >= parseHistoricalDate(release).getFullYear()
  }
  return isOnOrBefore(release, selectedDate)
}

export const HistoricalEngine = {
  isAvailable: isAppAvailable,
  filterByDate,
  isOnOrBefore,
}
