export interface OfficePresence {
  windowId: string
  name: string
  fileId: string
  at: number
}

export function officeChannel(fileId: string): BroadcastChannel | null {
  if (!fileId || typeof BroadcastChannel === 'undefined') return null
  return new BroadcastChannel(`oficina:${fileId}`)
}
