export type MailProtocol = 'local' | 'imap' | 'pop3'

export interface MailAccount {
  id: string
  name: string
  displayName: string
  organization: string
  email: string
  replyTo: string
  username: string
  password: string
  incomingHost: string
  incomingPort: number
  outgoingHost: string
  outgoingPort: number
  incomingSsl: boolean
  outgoingSsl: boolean
  protocol: MailProtocol
  include: boolean
}

export interface MailPreset {
  id: string
  label: string
  protocol: MailProtocol
  incomingHost: string
  incomingPort: number
  outgoingHost: string
  outgoingPort: number
}

const KEY = 'itm-oe-accounts'
const OPTIONS_KEY = 'itm-oe-options'
const NEWS_KEY = 'itm-oe-news'

export const MAIL_PRESETS: MailPreset[] = [
  { id: 'local', label: 'Conta local da simulação', protocol: 'local', incomingHost: '', incomingPort: 0, outgoingHost: '', outgoingPort: 0 },
  { id: 'gmail', label: 'Gmail', protocol: 'imap', incomingHost: 'imap.gmail.com', incomingPort: 993, outgoingHost: 'smtp.gmail.com', outgoingPort: 465 },
  { id: 'outlook', label: 'Outlook.com / Hotmail', protocol: 'imap', incomingHost: 'outlook.office365.com', incomingPort: 993, outgoingHost: 'smtp.office365.com', outgoingPort: 587 },
  { id: 'yahoo', label: 'Yahoo Mail', protocol: 'imap', incomingHost: 'imap.mail.yahoo.com', incomingPort: 993, outgoingHost: 'smtp.mail.yahoo.com', outgoingPort: 465 },
  { id: 'custom', label: 'Outro provedor', protocol: 'imap', incomingHost: '', incomingPort: 993, outgoingHost: '', outgoingPort: 465 },
]

export interface OutlookOptions {
  startInInbox: boolean
  playSound: boolean
  checkOnStart: boolean
  signature: string
  activeAccountId: string
}

export interface NewsAccount {
  name: string
  server: string
}

export function defaultLocalAccount(username: string, displayName: string): MailAccount {
  return {
    id: 'local',
    name: 'Outlook Express',
    displayName: displayName || username,
    organization: '',
    email: `${username || 'voce'}@outlook.local`,
    replyTo: '',
    username: username || 'voce',
    password: '',
    incomingHost: '',
    incomingPort: 0,
    outgoingHost: '',
    outgoingPort: 0,
    incomingSsl: true,
    outgoingSsl: true,
    protocol: 'local',
    include: true,
  }
}

export function emptyAccount(): MailAccount {
  return {
    id: `acc-${Date.now()}`,
    name: '',
    displayName: '',
    organization: '',
    email: '',
    replyTo: '',
    username: '',
    password: '',
    incomingHost: '',
    incomingPort: 993,
    outgoingHost: '',
    outgoingPort: 465,
    incomingSsl: true,
    outgoingSsl: true,
    protocol: 'imap',
    include: true,
  }
}

export function loadAccounts(username: string, displayName: string): MailAccount[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return [defaultLocalAccount(username, displayName)]
    const parsed = JSON.parse(raw) as MailAccount[]
    return parsed.length > 0 ? parsed : [defaultLocalAccount(username, displayName)]
  } catch {
    return [defaultLocalAccount(username, displayName)]
  }
}

export function saveAccounts(accounts: MailAccount[]): void {
  localStorage.setItem(KEY, JSON.stringify(accounts))
}

export function loadOptions(): OutlookOptions {
  try {
    const raw = localStorage.getItem(OPTIONS_KEY)
    if (!raw) return { startInInbox: false, playSound: true, checkOnStart: false, signature: '', activeAccountId: '' }
    return { startInInbox: false, playSound: true, checkOnStart: false, signature: '', activeAccountId: '', ...(JSON.parse(raw) as Partial<OutlookOptions>) }
  } catch {
    return { startInInbox: false, playSound: true, checkOnStart: false, signature: '', activeAccountId: '' }
  }
}

export function loadNews(): NewsAccount | null {
  try {
    const raw = localStorage.getItem(NEWS_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as NewsAccount
    return parsed?.server ? parsed : null
  } catch {
    return null
  }
}

export function saveNews(account: NewsAccount | null): void {
  if (!account) localStorage.removeItem(NEWS_KEY)
  else localStorage.setItem(NEWS_KEY, JSON.stringify(account))
}

export function saveOptions(options: OutlookOptions): void {
  localStorage.setItem(OPTIONS_KEY, JSON.stringify(options))
}

export function applyPreset(account: MailAccount, presetId: string): MailAccount {
  const preset = MAIL_PRESETS.find((item) => item.id === presetId) ?? MAIL_PRESETS[4]
  return {
    ...account,
    protocol: preset.protocol,
    incomingHost: preset.incomingHost,
    incomingPort: preset.incomingPort,
    outgoingHost: preset.outgoingHost,
    outgoingPort: preset.outgoingPort,
    incomingSsl: preset.protocol !== 'local',
    outgoingSsl: preset.protocol !== 'local',
    name: account.name || preset.label,
  }
}
