import type { IncomingMessage, ServerResponse } from 'node:http'
import net from 'node:net'
import tls from 'node:tls'
import type { Plugin } from 'vite'

const PREFIX = '/itm-mail'
const TIMEOUT_MS = 20000

interface MailAccountPayload {
  email: string
  username: string
  password: string
  incomingHost: string
  incomingPort: number
  outgoingHost: string
  outgoingPort: number
  incomingSsl: boolean
  outgoingSsl: boolean
  protocol: 'imap' | 'pop3'
}

interface FetchedMail {
  uid: string
  from: string
  to: string
  subject: string
  body: string
  date: string
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function quote(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
}

function connectSocket(host: string, port: number, secure: boolean): Promise<net.Socket> {
  return new Promise((resolve, reject) => {
    const socket = secure
      ? tls.connect({ host, port, servername: host, rejectUnauthorized: false })
      : net.connect({ host, port })
    const timer = setTimeout(() => {
      socket.destroy()
      reject(new Error('Tempo esgotado ao conectar no servidor de e-mail.'))
    }, TIMEOUT_MS)
    socket.once(secure ? 'secureConnect' : 'connect', () => {
      clearTimeout(timer)
      resolve(socket)
    })
    socket.once('error', (error) => {
      clearTimeout(timer)
      reject(error)
    })
  })
}

class LineSocket {
  private buffer = Buffer.alloc(0)
  private waiters: Array<() => void> = []
  private socket: net.Socket
  constructor(socket: net.Socket) {
    this.socket = socket
    socket.on('data', (chunk: Buffer | string) => {
      const next = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      this.buffer = Buffer.concat([this.buffer, next])
      this.flush()
    })
  }
  private flush(): void {
    while (this.waiters.length > 0) this.waiters.shift()?.()
  }
  private wait(): Promise<void> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('O servidor de e-mail não respondeu.')), TIMEOUT_MS)
      this.waiters.push(() => {
        clearTimeout(timer)
        resolve()
      })
    })
  }
  async readLine(): Promise<string> {
    while (true) {
      const index = this.buffer.indexOf(0x0a)
      if (index >= 0) {
        const line = this.buffer.subarray(0, index).toString('utf8').replace(/\r$/, '')
        this.buffer = this.buffer.subarray(index + 1)
        return line
      }
      await this.wait()
    }
  }
  async readBytes(size: number): Promise<Buffer> {
    while (this.buffer.length < size) await this.wait()
    const data = this.buffer.subarray(0, size)
    this.buffer = this.buffer.subarray(size)
    return data
  }
  write(text: string): void {
    this.socket.write(text)
  }
  end(): void {
    this.socket.end()
  }
}

async function readImapUntil(reader: LineSocket, done: (line: string) => boolean): Promise<string[]> {
  const lines: string[] = []
  while (true) {
    const line = await reader.readLine()
    const literal = line.match(/\{(\d+)\}$/)
    if (literal) {
      const raw = await reader.readBytes(Number(literal[1]))
      lines.push(`${line}\n${raw.toString('utf8')}`)
      continue
    }
    lines.push(line)
    if (done(line)) return lines
  }
}

async function readUntil(reader: LineSocket, done: (line: string) => boolean): Promise<string[]> {
  const lines: string[] = []
  while (true) {
    const line = await reader.readLine()
    lines.push(line)
    if (done(line)) return lines
  }
}

function decodeHeader(value: string): string {
  return value.replace(/=\?([^?]+)\?([bqBQ])\?([^?]+)\?=/g, (_all, _charset, encoding, text) => {
    try {
      if (String(encoding).toUpperCase() === 'B') return Buffer.from(text, 'base64').toString('utf8')
      return text.replace(/_/g, ' ').replace(/=([0-9A-F]{2})/gi, (_m: string, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    } catch {
      return text
    }
  })
}

function parseMessage(raw: string): Omit<FetchedMail, 'uid'> {
  const headerStart = raw.search(/(?:^|\n)(?:Return-Path|Received|From|Date|Subject|MIME-Version|To):/i)
  if (headerStart > 0) raw = raw.slice(headerStart).replace(/^\n/, '')
  const split = raw.indexOf('\r\n\r\n') >= 0 ? raw.indexOf('\r\n\r\n') : raw.indexOf('\n\n')
  const headerText = split >= 0 ? raw.slice(0, split) : raw
  let body = split >= 0 ? raw.slice(split).replace(/^\r?\n\r?\n/, '') : ''
  const headers = new Map<string, string>()
  let current = ''
  for (const line of headerText.split(/\r?\n/)) {
    if (/^\s/.test(line) && current) headers.set(current, `${headers.get(current) ?? ''} ${line.trim()}`)
    else {
      const cut = line.indexOf(':')
      if (cut > 0) {
        current = line.slice(0, cut).toLowerCase()
        headers.set(current, line.slice(cut + 1).trim())
      }
    }
  }
  if (/quoted-printable/i.test(headers.get('content-transfer-encoding') ?? '')) {
    body = body.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (_m, hex: string) => String.fromCharCode(parseInt(hex, 16)))
  }
  if (/text\/html/i.test(headers.get('content-type') ?? '')) {
    body = body.replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  }
  return {
    from: decodeHeader(headers.get('from') ?? ''),
    to: decodeHeader(headers.get('to') ?? ''),
    subject: decodeHeader(headers.get('subject') ?? '(sem assunto)'),
    body: body.trim() || '(mensagem vazia)',
    date: headers.get('date') ?? '',
  }
}

async function imapFetch(account: MailAccountPayload): Promise<FetchedMail[]> {
  const socket = await connectSocket(account.incomingHost, account.incomingPort, account.incomingSsl)
  const reader = new LineSocket(socket)
  await reader.readLine()
  reader.write(`a1 LOGIN ${quote(account.username)} ${quote(account.password)}\r\n`)
  const login = await readImapUntil(reader, (line) => line.startsWith('a1 '))
  if (!login.some((line) => /^a1 OK/i.test(line))) {
    reader.end()
    throw new Error('Não foi possível entrar na conta. Confira usuário, senha e se o provedor pede senha de aplicativo.')
  }
  reader.write('a2 SELECT INBOX\r\n')
  await readImapUntil(reader, (line) => line.startsWith('a2 '))
  reader.write('a3 SEARCH ALL\r\n')
  const search = await readImapUntil(reader, (line) => line.startsWith('a3 '))
  const ids = (search.find((line) => line.startsWith('* SEARCH')) ?? '')
    .replace('* SEARCH', '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(-30)
  const messages: FetchedMail[] = []
  for (const id of ids) {
    reader.write(`a4 FETCH ${id} (UID RFC822)\r\n`)
    const lines = await readImapUntil(reader, (line) => line.startsWith('a4 '))
    const raw = lines.join('\n')
    const uid = raw.match(/UID (\d+)/)?.[1] ?? id
    messages.push({ uid, ...parseMessage(raw) })
  }
  reader.write('a5 LOGOUT\r\n')
  reader.end()
  return messages.reverse()
}

async function pop3Fetch(account: MailAccountPayload): Promise<FetchedMail[]> {
  const socket = await connectSocket(account.incomingHost, account.incomingPort, account.incomingSsl)
  const reader = new LineSocket(socket)
  await reader.readLine()
  reader.write(`USER ${account.username}\r\n`)
  await reader.readLine()
  reader.write(`PASS ${account.password}\r\n`)
  const pass = await reader.readLine()
  if (!pass.startsWith('+OK')) {
    reader.end()
    throw new Error('Não foi possível entrar na conta POP3. Confira usuário e senha.')
  }
  reader.write('STAT\r\n')
  const stat = await reader.readLine()
  const count = Number(stat.split(/\s+/)[1] ?? 0)
  const start = Math.max(1, count - 29)
  const messages: FetchedMail[] = []
  for (let index = count; index >= start; index -= 1) {
    reader.write(`RETR ${index}\r\n`)
    const first = await reader.readLine()
    if (!first.startsWith('+OK')) continue
    const lines: string[] = []
    while (true) {
      const line = await reader.readLine()
      if (line === '.') break
      lines.push(line.startsWith('..') ? line.slice(1) : line)
    }
    messages.push({ uid: String(index), ...parseMessage(lines.join('\r\n')) })
  }
  reader.write('QUIT\r\n')
  reader.end()
  return messages
}

async function smtpSend(account: MailAccountPayload, to: string, subject: string, body: string): Promise<void> {
  let socket = await connectSocket(account.outgoingHost, account.outgoingPort, account.outgoingSsl && account.outgoingPort === 465)
  let reader = new LineSocket(socket)
  const greet = await reader.readLine()
  if (!greet.startsWith('220')) throw new Error('O servidor de envio não respondeu.')
  reader.write('EHLO nostalgia.local\r\n')
  await readUntil(reader, (line) => line.startsWith('250 '))
  if (!account.outgoingSsl || account.outgoingPort !== 465) {
    reader.write('STARTTLS\r\n')
    const start = await reader.readLine()
    if (start.startsWith('220')) {
      socket = tls.connect({ socket, servername: account.outgoingHost, rejectUnauthorized: false })
      await new Promise<void>((resolve, reject) => {
        socket.once('secureConnect', () => resolve())
        socket.once('error', reject)
      })
      reader = new LineSocket(socket)
      reader.write('EHLO nostalgia.local\r\n')
      await readUntil(reader, (line) => line.startsWith('250 '))
    }
  }
  reader.write('AUTH LOGIN\r\n')
  await reader.readLine()
  reader.write(`${Buffer.from(account.username).toString('base64')}\r\n`)
  await reader.readLine()
  reader.write(`${Buffer.from(account.password).toString('base64')}\r\n`)
  const auth = await reader.readLine()
  if (!auth.startsWith('235')) {
    reader.end()
    throw new Error('O servidor de envio recusou o usuário ou a senha.')
  }
  reader.write(`MAIL FROM:<${account.email}>\r\n`)
  await reader.readLine()
  for (const recipient of to.split(/[;,]/).map((item) => item.trim()).filter(Boolean)) {
    reader.write(`RCPT TO:<${recipient}>\r\n`)
    await reader.readLine()
  }
  reader.write('DATA\r\n')
  await reader.readLine()
  const payload = [
    `From: ${account.email}`,
    `To: ${to}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    '',
    body.replace(/^\./gm, '..'),
    '.',
    '',
  ].join('\r\n')
  reader.write(payload)
  const sent = await reader.readLine()
  reader.write('QUIT\r\n')
  reader.end()
  if (!sent.startsWith('250')) throw new Error('O servidor não aceitou a mensagem.')
}

function parseAccount(raw: unknown): MailAccountPayload {
  const data = raw as Partial<MailAccountPayload>
  if (!data.email || !data.username || !data.password || !data.incomingHost || !data.outgoingHost) {
    throw new Error('Preencha e-mail, usuário, senha e servidores.')
  }
  return {
    email: String(data.email),
    username: String(data.username),
    password: String(data.password),
    incomingHost: String(data.incomingHost),
    incomingPort: Number(data.incomingPort || (data.protocol === 'pop3' ? 995 : 993)),
    outgoingHost: String(data.outgoingHost),
    outgoingPort: Number(data.outgoingPort || 465),
    incomingSsl: data.incomingSsl !== false,
    outgoingSsl: data.outgoingSsl !== false,
    protocol: data.protocol === 'pop3' ? 'pop3' : 'imap',
  }
}

export function mailProxyPlugin(): Plugin {
  return {
    name: 'itm-mail-proxy',
    configureServer(server) {
      server.middlewares.use(PREFIX, (req, res) => {
        void (async () => {
          try {
            if (req.method !== 'POST') {
              send(res, 405, { error: 'Use POST.' })
              return
            }
            const url = req.url ?? ''
            const payload = JSON.parse(await readBody(req) || '{}') as Record<string, unknown>
            const account = parseAccount(payload.account)
            if (url.startsWith('/test') || url.startsWith('/fetch')) {
              const messages = account.protocol === 'pop3' ? await pop3Fetch(account) : await imapFetch(account)
              send(res, 200, { ok: true, messages: url.startsWith('/test') ? [] : messages, count: messages.length })
              return
            }
            if (url.startsWith('/send')) {
              await smtpSend(account, String(payload.to ?? ''), String(payload.subject ?? ''), String(payload.body ?? ''))
              send(res, 200, { ok: true })
              return
            }
            send(res, 404, { error: 'Rota de e-mail desconhecida.' })
          } catch (error) {
            send(res, 400, { error: error instanceof Error ? error.message : 'Falha ao falar com o servidor de e-mail.' })
          }
        })()
      })
    },
  }
}
