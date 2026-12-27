export interface WineUninstallEntry {
  key: string
  displayName: string
  uninstallString: string
  installLocation: string
}

export interface WineAssociation {
  ext: string
  progId: string
}

function sections(text: string): { path: string; body: string }[] {
  const out: { path: string; body: string }[] = []
  const parts = text.split(/\r?\n(?=\[)/)
  for (const part of parts) {
    const match = /^\[([^\]]+)\]/.exec(part)
    if (!match) continue
    out.push({ path: match[1].replace(/\\\\/g, '\\'), body: part })
  }
  return out
}

function unescapeReg(value: string): string {
  return value.replace(/\\([\\"])/g, '$1')
}

function decodeHex(raw: string): string {
  const bytes = raw
    .replace(/\\$/gm, '')
    .split(',')
    .map((part) => Number.parseInt(part.trim(), 16))
    .filter((value) => Number.isFinite(value))
  if (!bytes.length) return ''
  if (bytes.length >= 2 && bytes[1] === 0) {
    let text = ''
    for (let i = 0; i + 1 < bytes.length; i += 2) {
      const code = bytes[i] | (bytes[i + 1] << 8)
      if (code === 0) break
      text += String.fromCharCode(code)
    }
    return text
  }
  return new TextDecoder().decode(Uint8Array.from(bytes)).replace(/\0+$/g, '')
}

function valueOf(body: string, name: string): string {
  const key = name === '@' ? '@' : `"${name}"`
  const quoted = new RegExp(`^${key}="((?:\\\\.|[^"\\\\])*)"`, 'im')
  const quotedHit = quoted.exec(body)
  if (quotedHit) return unescapeReg(quotedHit[1])
  const str = new RegExp(`^${key}=str\\(\\d+\\):"((?:\\\\.|[^"\\\\])*)"`, 'im')
  const strHit = str.exec(body)
  if (strHit) return unescapeReg(strHit[1])
  const hex = new RegExp(`^${key}=hex(?:\\(\\d+\\))?:([0-9a-fA-F,\\\\\\s]+)`, 'im')
  const hexHit = hex.exec(body)
  if (hexHit) return decodeHex(hexHit[1])
  return ''
}

export function parseWineUninstall(text: string): WineUninstallEntry[] {
  return sections(text)
    .filter((section) => /\\CurrentVersion\\Uninstall\\/i.test(section.path))
    .map((section) => ({
      key: section.path.split('\\').pop() || section.path,
      displayName: valueOf(section.body, 'DisplayName'),
      uninstallString: valueOf(section.body, 'UninstallString'),
      installLocation: valueOf(section.body, 'InstallLocation'),
    }))
    .filter((entry) => entry.displayName || entry.uninstallString)
}

export function parseWineAssociations(text: string): WineAssociation[] {
  return sections(text)
    .filter((section) => /\\Classes\\\.[A-Za-z0-9]+$/i.test(section.path))
    .map((section) => {
      const ext = `.${(section.path.split('.').pop() || '').toLowerCase()}`
      return { ext, progId: valueOf(section.body, '@') }
    })
    .filter((entry) => entry.ext.length > 1 && entry.progId)
}

export function matchUninstall(entries: WineUninstallEntry[], folderName: string): WineUninstallEntry | null {
  const needle = folderName.toLowerCase()
  return (
    entries.find((entry) => entry.installLocation.toLowerCase().includes(needle)) ||
    entries.find((entry) => entry.displayName.toLowerCase().includes(needle)) ||
    entries.find((entry) => entry.key.toLowerCase().includes(needle)) ||
    null
  )
}

export function parseWineLocalPackage(text: string, guidOrName: string): string | null {
  const needle = guidOrName.toLowerCase()
  if (!needle) return null
  for (const section of sections(text)) {
    if (!/InstallProperties$/i.test(section.path) && !/\\CurrentVersion\\Uninstall\\/i.test(section.path)) continue
    const local = valueOf(section.body, 'LocalPackage')
    if (!local) continue
    const uninstall = valueOf(section.body, 'UninstallString')
    const name = valueOf(section.body, 'DisplayName')
    if (
      uninstall.toLowerCase().includes(needle) ||
      name.toLowerCase().includes(needle) ||
      section.path.toLowerCase().includes(needle)
    ) {
      return local
    }
  }
  return null
}

export function wineUninstallTarget(command: string): { path: string; args: string[] } | null {
  const trimmed = command.trim()
  if (!trimmed) return null
  const quoted = /^"([^"]+)"\s*(.*)$/.exec(trimmed)
  const rawPath = quoted ? quoted[1] : trimmed.split(/\s+/)[0]
  const rest = quoted ? quoted[2] : trimmed.slice(rawPath.length).trim()
  const args = rest ? rest.match(/(?:[^\s"]+|"[^"]*")+/g)?.map((part) => part.replace(/^"|"$/g, '')) ?? [] : []
  const path = rawPath.replace(/\//g, '\\')
  if (/msiexec(\.exe)?$/i.test(path) || /^msiexec(\.exe)?$/i.test(path)) {
    const guid = /\{[0-9A-Fa-f-]+\}/.exec(trimmed)?.[0]
    const remove = /\/x/i.test(trimmed) || /\/uninstall/i.test(trimmed) || !/\/i/i.test(trimmed)
    if (guid) return { path: 'C:\\windows\\system32\\msiexec.exe', args: [remove ? '/x' : '/i', guid] }
    return { path: 'C:\\windows\\system32\\msiexec.exe', args: args.length ? args : ['/x'] }
  }
  return { path, args }
}
