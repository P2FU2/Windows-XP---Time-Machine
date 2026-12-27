import { useEffect } from 'react'

export function useOfficeShortcuts(handlers: {
  save?: () => void
  bold?: () => void
  italic?: () => void
  underline?: () => void
  find?: () => void
  print?: () => void
}): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return
      const key = event.key.toLowerCase()
      if (key === 's') {
        event.preventDefault()
        handlers.save?.()
      }
      if (key === 'b') {
        event.preventDefault()
        handlers.bold?.()
      }
      if (key === 'i') {
        event.preventDefault()
        handlers.italic?.()
      }
      if (key === 'u') {
        event.preventDefault()
        handlers.underline?.()
      }
      if (key === 'f') {
        event.preventDefault()
        handlers.find?.()
      }
      if (key === 'p') {
        event.preventDefault()
        handlers.print?.()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [handlers])
}

export function readImageFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) return Promise.reject(new Error('O arquivo não é uma imagem.'))
  if (file.size > 4 * 1024 * 1024) return Promise.reject(new Error('A imagem ultrapassa 4 MB.'))
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error ?? new Error('Falha ao ler a imagem'))
    reader.readAsDataURL(file)
  })
}
