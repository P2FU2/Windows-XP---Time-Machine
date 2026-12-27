import type { MailAccount } from './accounts'

export interface RemoteMail {
  uid: string
  from: string
  to: string
  subject: string
  body: string
  date: string
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`/itm-mail${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = (await response.json()) as T & { error?: string }
  if (!response.ok) throw new Error(data.error || 'Falha ao conectar no servidor de e-mail.')
  return data
}

export function testAccount(account: MailAccount): Promise<{ ok: boolean; count: number }> {
  return post('/test', { account })
}

export function fetchAccount(account: MailAccount): Promise<{ messages: RemoteMail[] }> {
  return post('/fetch', { account })
}

export function sendAccount(account: MailAccount, to: string, subject: string, body: string): Promise<{ ok: boolean }> {
  return post('/send', { account, to, subject, body })
}
