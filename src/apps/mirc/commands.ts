export type MircCommand =
  | { kind: 'text'; text: string }
  | { kind: 'join'; channel: string }
  | { kind: 'part'; channel?: string }
  | { kind: 'nick'; nick: string }
  | { kind: 'msg'; target: string; text: string }
  | { kind: 'me'; text: string }
  | { kind: 'whois'; nick: string }
  | { kind: 'topic'; text?: string }
  | { kind: 'names' }
  | { kind: 'quit'; text?: string }
  | { kind: 'list' }
  | { kind: 'help' }
  | { kind: 'unknown'; raw: string }

export function normalizeChannel(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  return trimmed.startsWith('#') ? trimmed.toLowerCase() : `#${trimmed.toLowerCase()}`
}

export function parseMircInput(raw: string): MircCommand {
  const text = raw.trim()
  if (!text) return { kind: 'text', text: '' }
  if (!text.startsWith('/')) return { kind: 'text', text }
  const [head, ...rest] = text.slice(1).split(/\s+/)
  const cmd = (head ?? '').toLowerCase()
  if (cmd === 'join' || cmd === 'j') return { kind: 'join', channel: normalizeChannel(rest[0] ?? '') }
  if (cmd === 'part' || cmd === 'leave') return { kind: 'part', channel: rest[0] ? normalizeChannel(rest[0]) : undefined }
  if (cmd === 'nick') return { kind: 'nick', nick: rest[0] ?? '' }
  if (cmd === 'msg' || cmd === 'query') return { kind: 'msg', target: rest[0] ?? '', text: rest.slice(1).join(' ') }
  if (cmd === 'me' || cmd === 'action') return { kind: 'me', text: rest.join(' ') }
  if (cmd === 'whois' || cmd === 'wi') return { kind: 'whois', nick: rest[0] ?? '' }
  if (cmd === 'topic') return { kind: 'topic', text: rest.length ? rest.join(' ') : undefined }
  if (cmd === 'names') return { kind: 'names' }
  if (cmd === 'quit' || cmd === 'exit') return { kind: 'quit', text: rest.join(' ') || undefined }
  if (cmd === 'list' || cmd === 'channels') return { kind: 'list' }
  if (cmd === 'help') return { kind: 'help' }
  return { kind: 'unknown', raw: text }
}
