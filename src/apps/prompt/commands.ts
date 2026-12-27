import { launchApp } from '../launch'
import { ROOT_IDS } from '../../shared/ids'
import { isAudioMime, isImageMime, isTextMime } from '../../shared/format'
import { useClock } from '../../os/clock/store'
import { useSession } from '../../os/session/store'
import { foldName, listChildren, type FsState } from '../../os/vfs/ops'
import { useVfs } from '../../os/vfs/store'
import { openVfsFile } from '../../os/vfs/openFile'
import { useWindows } from '../../os/window-manager/store'
import type { VfsNode } from '../../shared/types'

export interface CmdSession {
  cwd: string
  promptFormat: string
  color: string
  stack: string[]
  env: Record<string, string>
}

export interface CmdResult {
  lines: string[]
  clear?: boolean
  exit?: boolean
  title?: string
  color?: string
  promptFormat?: string
}

export function parseArgs(raw: string): string[] {
  const args: string[] = []
  let current = ''
  let quoted = false
  for (const char of raw.trim()) {
    if (char === '"') {
      quoted = !quoted
      continue
    }
    if (!quoted && /\s/.test(char)) {
      if (current) args.push(current)
      current = ''
      continue
    }
    current += char
  }
  if (current) args.push(current)
  return args
}

export function cmdPath(state: FsState, id: string): string {
  const node = state.nodes[id]
  if (!node) return 'C:\\'
  if (node.id === ROOT_IDS.computer || node.id === ROOT_IDS.disk) return 'C:\\'
  const parts: string[] = []
  let current: VfsNode | undefined = node
  while (current && current.id !== ROOT_IDS.disk && current.id !== ROOT_IDS.computer) {
    parts.unshift(current.name)
    current = current.parentId ? state.nodes[current.parentId] : undefined
  }
  return parts.length ? `C:\\${parts.join('\\')}` : 'C:\\'
}

export function formatPrompt(format: string, path: string, date: Date): string {
  return format
    .replace(/\$P/gi, path)
    .replace(/\$G/gi, '>')
    .replace(/\$L/gi, '<')
    .replace(/\$B/gi, '|')
    .replace(/\$Q/gi, '=')
    .replace(/\$S/gi, ' ')
    .replace(/\$_/gi, '\n')
    .replace(/\$D/gi, date.toLocaleDateString('pt-BR'))
    .replace(/\$T/gi, date.toLocaleTimeString('pt-BR'))
    .replace(/\$V/gi, 'Internet Time Machine [Versão 6.1]')
    .replace(/\$N/gi, 'C:')
    .replace(/\$\$/gi, '$')
}

function pad(value: string, size: number, right = false): string {
  return right ? value.padStart(size) : value.padEnd(size)
}

function stamp(node: VfsNode): string {
  const date = new Date(node.modifiedAt)
  const day = date.toLocaleDateString('pt-BR')
  const time = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  return `${day}  ${time}`
}

function resolveArg(cwd: string, arg: string | undefined): VfsNode | undefined {
  if (!arg) return useVfs.getState().nodes[cwd]
  return useVfs.getState().resolve(cwd, arg)
}

function openTarget(node: VfsNode): void {
  if (node.kind === 'folder') {
    launchApp('explorer', { folderId: node.id })
    return
  }
  if (isTextMime(node.mime, node.name)) {
    launchApp('notepad', { fileId: node.id })
    return
  }
  if (isImageMime(node.mime, node.name)) {
    launchApp('viewer', { fileId: node.id })
    return
  }
  if (isAudioMime(node.mime, node.name)) {
    launchApp('player', { fileId: node.id })
    return
  }
  if (/\.(zip|docx|doc|odt|rtf|xlsx|xls|ods|csv|pptx|ppt|odp|cad|tab)$/i.test(node.name)) {
    void openVfsFile(node, useClock.getState().currentDateString())
    return
  }
  if (node.appId) launchApp(node.appId)
}

const HELP = [
  'Para obter mais informações sobre um comando, digite HELP nome-do-comando',
  'CD ou CHDIR   Exibe ou altera o diretório atual.',
  'CLS           Limpa a tela.',
  'COLOR         Define as cores do console.',
  'COPY          Copia um ou mais arquivos.',
  'DATE          Exibe ou define a data.',
  'DEL ou ERASE  Exclui um ou mais arquivos.',
  'DIR           Exibe uma lista de arquivos e subpastas.',
  'ECHO          Exibe mensagens.',
  'EXIT          Sai do cmd.',
  'HELP          Mostra a ajuda dos comandos.',
  'MD ou MKDIR   Cria uma pasta.',
  'MOVE          Move arquivos ou pastas.',
  'PATH          Mostra o caminho de pesquisa.',
  'PAUSE         Suspende o processamento.',
  'PROMPT        Altera o prompt do cmd.',
  'PUSHD / POPD  Guarda e restaura o diretório atual.',
  'RD ou RMDIR   Remove uma pasta.',
  'REN ou RENAME Renomeia um arquivo ou pasta.',
  'SET           Mostra variáveis de ambiente.',
  'START         Abre um programa, pasta ou arquivo.',
  'TIME          Exibe a hora.',
  'TITLE         Define o título da janela.',
  'TREE          Mostra a estrutura de pastas.',
  'TYPE          Exibe o conteúdo de um arquivo de texto.',
  'VER           Exibe a versão.',
  'VOL           Exibe o nome e o número de série do disco.',
]

function treeLines(id: string, prefix = ''): string[] {
  const vfs = useVfs.getState()
  const folders = listChildren(vfs, id).filter((node) => node.kind === 'folder')
  return folders.flatMap((folder, index) => {
    const last = index === folders.length - 1
    const branch = `${prefix}${last ? '\\---' : '+---'}${folder.name}`
    return [branch, ...treeLines(folder.id, `${prefix}${last ? '    ' : '|   '}`)]
  })
}

export function runCommand(raw: string, session: CmdSession): CmdResult {
  const vfs = useVfs.getState()
  const cwd = session.cwd
  const date = useClock.getState().currentDate()
  const args = parseArgs(raw)
  const cmd = (args[0] ?? '').toLowerCase()
  const rest = args.slice(1)
  const arg = rest.join(' ')

  if (!cmd) return { lines: [] }
  if (cmd === 'rem') return { lines: [] }
  if (cmd === 'cls') return { lines: [], clear: true }
  if (cmd === 'exit') return { lines: [], exit: true }
  if (cmd === 'help') {
    if (rest[0]) {
      const line = HELP.find((item) => item.toLowerCase().startsWith(rest[0].toLowerCase()) || item.toLowerCase().includes(` ${rest[0].toLowerCase()} `))
      return { lines: [line ?? `Não há ajuda para ${rest[0]}.`] }
    }
    return { lines: HELP }
  }
  if (cmd === 'ver') return { lines: ['', 'Internet Time Machine [Versão 6.1]', `Experiência: ${useSession.getState().settings.os}`, ''] }
  if (cmd === 'vol') return { lines: [' O volume na unidade C não tem nome.', ' O número de série do volume é 1A2B-3C4D'] }
  if (cmd === 'date') return { lines: [`A data atual é: ${date.toLocaleDateString('pt-BR')}`] }
  if (cmd === 'time') return { lines: [`A hora atual é: ${date.toLocaleTimeString('pt-BR')}`] }
  if (cmd === 'echo') {
    if (!arg) return { lines: ['ECHO está ativado.'] }
    if (arg.toLowerCase() === 'on' || arg.toLowerCase() === 'off') return { lines: [] }
    return { lines: [arg] }
  }
  if (cmd === 'pause') return { lines: ['Pressione qualquer tecla para continuar. . .'] }
  if (cmd === 'path') return { lines: ['PATH=C:\\;C:\\Programas'] }
  if (cmd === 'prompt') return { lines: [], promptFormat: arg || '$P$G' }
  if (cmd === 'title') return { lines: [], title: arg || 'Command Prompt' }
  if (cmd === 'color') {
    const map: Record<string, string> = { '0': '#000000', '7': '#c0c0c0', '8': '#808080', a: '#00ff00', b: '#00ffff', c: '#ff0000', e: '#ffff00', f: '#ffffff' }
    const fg = map[(arg[1] ?? arg[0] ?? '7').toLowerCase()] ?? '#c0c0c0'
    return { lines: [], color: fg }
  }
  if (cmd === 'set') {
    if (!arg) return { lines: Object.entries(session.env).map(([key, value]) => `${key}=${value}`) }
    const [key, ...value] = arg.split('=')
    if (!value.length) {
      const found = Object.entries(session.env).filter(([name]) => name.toLowerCase().startsWith(key.toLowerCase()))
      return { lines: found.length ? found.map(([name, item]) => `${name}=${item}`) : [`Variável de ambiente ${key} não definida`] }
    }
    session.env[key] = value.join('=')
    return { lines: [] }
  }
  if (cmd === 'cd' || cmd === 'chdir') {
    if (!arg) return { lines: [cmdPath(vfs, cwd)] }
    const targetArg = arg === '\\' || arg === '/' ? 'C:\\' : arg
    const target = resolveArg(cwd, targetArg)
    if (!target || target.kind !== 'folder') return { lines: ['O sistema não pode encontrar o caminho especificado.'] }
    session.cwd = target.id
    return { lines: [] }
  }
  if (cmd === 'pushd') {
    const target = arg ? resolveArg(cwd, arg) : vfs.nodes[cwd]
    if (!target || target.kind !== 'folder') return { lines: ['O sistema não pode encontrar o caminho especificado.'] }
    session.stack.push(cwd)
    session.cwd = target.id
    return { lines: [] }
  }
  if (cmd === 'popd') {
    const previous = session.stack.pop()
    if (previous) session.cwd = previous
    return { lines: [] }
  }
  if (cmd === 'dir') {
    const target = arg && !arg.startsWith('/') ? resolveArg(cwd, arg) : vfs.nodes[cwd]
    const folder = target?.kind === 'folder' ? target : target?.parentId ? vfs.nodes[target.parentId] : undefined
    if (!folder) return { lines: ['O sistema não pode encontrar o arquivo especificado.'] }
    const items = listChildren(vfs, folder.id)
    const files = items.filter((item) => item.kind !== 'folder')
    const dirs = items.filter((item) => item.kind === 'folder')
    const rows = [
      ' O volume na unidade C não tem nome.',
      ' O número de série do volume é 1A2B-3C4D',
      '',
      ` Pasta de ${cmdPath(vfs, folder.id)}`,
      '',
      `${stamp(folder)}    <DIR>          .`,
      `${stamp(folder)}    <DIR>          ..`,
      ...items.map((item) =>
        item.kind === 'folder'
          ? `${stamp(item)}    <DIR>          ${item.name}`
          : `${stamp(item)} ${pad(String(item.size), 16, true)} ${item.name}`,
      ),
      `${pad(String(files.length), 16, true)} arquivo(s) ${pad(String(files.reduce((sum, item) => sum + item.size, 0)), 14, true)} bytes`,
      `${pad(String(dirs.length + 2), 16, true)} pasta(s)   ${pad('11.234.567.890', 14, true)} bytes disponíveis`,
    ]
    return { lines: rows }
  }
  if (cmd === 'md' || cmd === 'mkdir') {
    if (!arg) return { lines: ['A sintaxe do comando está incorreta.'] }
    vfs.mkdir(cwd, arg, useClock.getState().currentDateString())
    return { lines: [] }
  }
  if (cmd === 'rd' || cmd === 'rmdir') {
    const target = resolveArg(cwd, rest.find((item) => !item.startsWith('/')))
    if (!target || target.kind !== 'folder' || target.system) return { lines: ['O sistema não pode encontrar o arquivo especificado.'] }
    vfs.recycle(target.id)
    return { lines: [] }
  }
  if (cmd === 'del' || cmd === 'erase') {
    const target = resolveArg(cwd, rest.find((item) => !item.startsWith('/')))
    if (!target || target.kind === 'folder' || target.system) return { lines: ['Não foi possível encontrar ' + (arg || 'o arquivo')] }
    vfs.recycle(target.id)
    return { lines: [] }
  }
  if (cmd === 'ren' || cmd === 'rename') {
    const target = rest[0] ? resolveArg(cwd, rest[0]) : undefined
    if (!target || !rest[1] || target.system) return { lines: ['A sintaxe do comando está incorreta.'] }
    vfs.rename(target.id, rest[1])
    return { lines: [] }
  }
  if (cmd === 'copy') {
    const source = rest[0] ? resolveArg(cwd, rest[0]) : undefined
    if (!source) return { lines: ['O sistema não pode encontrar o arquivo especificado.'] }
    const dest = rest[1] ? resolveArg(cwd, rest[1]) : vfs.nodes[cwd]
    vfs.copy([source.id])
    vfs.paste(dest?.kind === 'folder' ? dest.id : cwd, useClock.getState().currentDateString())
    return { lines: ['        1 arquivo(s) copiado(s).'] }
  }
  if (cmd === 'move') {
    const source = rest[0] ? resolveArg(cwd, rest[0]) : undefined
    const dest = rest[1] ? resolveArg(cwd, rest[1]) : undefined
    if (!source || !dest || dest.kind !== 'folder' || source.system) return { lines: ['O sistema não pode encontrar o arquivo especificado.'] }
    vfs.move(source.id, dest.id)
    return { lines: ['        1 arquivo(s) movido(s).'] }
  }
  if (cmd === 'type' || cmd === 'more') {
    const target = resolveArg(cwd, rest[0])
    if (!target || target.kind !== 'file') return { lines: ['O sistema não pode encontrar o arquivo especificado.'] }
    return { lines: (target.content || '(arquivo binário)').split(/\r?\n/) }
  }
  if (cmd === 'tree') {
    const target = arg ? resolveArg(cwd, arg) : vfs.nodes[cwd]
    if (!target || target.kind !== 'folder') return { lines: ['O sistema não pode encontrar o caminho especificado.'] }
    return { lines: [`Listagem de caminhos de pasta`, `O número de série do volume é 1A2B-3C4D`, cmdPath(vfs, target.id), ...treeLines(target.id)] }
  }
  if (cmd === 'start') {
    const name = rest.find((item) => !item.startsWith('/'))
    if (!name) {
      launchApp('prompt')
      return { lines: [] }
    }
    const target = resolveArg(cwd, name)
    if (target) {
      openTarget(target)
      return { lines: [] }
    }
    const app = name.toLowerCase()
    if (app === 'cmd' || app === 'prompt') launchApp('prompt')
    else if (app === 'explorer' || app === 'meucomputador') launchApp('explorer', { folderId: ROOT_IDS.computer })
    else if (app === 'notepad' || app === 'bloco') launchApp('notepad')
    else if (app === 'redator') launchApp('redator')
    else if (app === 'planilha') launchApp('planilha')
    else if (app === 'apresentacao') launchApp('apresentacao')
    else if (app === 'caderno') launchApp('caderno')
    else if (app === 'tabelas') launchApp('tabelas')
    else return { lines: ['O sistema não pode encontrar o arquivo especificado.'] }
    return { lines: [] }
  }
  if (cmd === 'whoami') return { lines: [useSession.getState().user.username || 'usuario'] }
  if (cmd === 'hostname') return { lines: ['TIME-MACHINE'] }
  return { lines: [`"${args[0]}" não é reconhecido como um comando interno`, 'ou externo, um programa operável ou um arquivo em lotes.'] }
}

export function completeName(cwd: string, partial: string): string | undefined {
  const vfs = useVfs.getState()
  const slash = Math.max(partial.lastIndexOf('\\'), partial.lastIndexOf('/'))
  const folderArg = slash >= 0 ? partial.slice(0, slash + 1) : ''
  const prefix = (slash >= 0 ? partial.slice(slash + 1) : partial).toLowerCase()
  const folder = folderArg ? vfs.resolve(cwd, folderArg) : vfs.nodes[cwd]
  if (!folder || folder.kind !== 'folder') return undefined
  const match = listChildren(vfs, folder.id).find((node) => foldName(node.name).startsWith(foldName(prefix)))
  if (!match) return undefined
  const name = match.name.includes(' ') ? `"${match.name}"` : match.name
  return `${folderArg}${name}`
}

export function closePrompt(windowId: string): void {
  useWindows.getState().close(windowId)
}
