import { useState } from 'react'
import { isModernUrl } from './archive'
import { browseSrc } from './hosts'

const FALLBACK_ICON = '/icons/xp/html.png'

export function favoriteFaviconSrc(url: string, date: string): string | null {
  if (!isModernUrl(url)) return null
  try {
    const parsed = new URL(url)
    return browseSrc(`${parsed.protocol}//${parsed.host}/favicon.ico`, date, 'modern')
  } catch {
    return null
  }
}

export function FavoriteIcon({ url, date, folder = false }: { url: string; date: string; folder?: boolean }) {
  const [failed, setFailed] = useState(false)
  if (folder) return <img src="/icons/xp/folder.png" width={16} height={16} alt="" />
  const remote = !failed ? favoriteFaviconSrc(url, date) : null
  return (
    <img
      src={remote ?? FALLBACK_ICON}
      width={16}
      height={16}
      alt=""
      onError={() => setFailed(true)}
    />
  )
}
