const KEY = 'itm-wine-consent'

export interface WineConsent {
  accepted: boolean
  network: boolean
}

export function readWineConsent(): WineConsent | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as WineConsent
    if (typeof parsed?.accepted !== 'boolean') return null
    return { accepted: parsed.accepted, network: !!parsed.network }
  } catch {
    return null
  }
}

export function writeWineConsent(consent: WineConsent): void {
  localStorage.setItem(KEY, JSON.stringify(consent))
}
