import { createId } from '../shared/ids'
import { saveAssociation } from '../os/vfs/associations'
import {
  ensureWineShortcuts,
  iconBlobFromExe,
  persistWineCatalog,
  removeWineShortcuts,
  useWineCatalog,
  type WineProgram,
} from './catalog'
import {
  guestPathFromDos,
  WINE_DRIVE_C,
  WINE_PREFIX,
} from './paths'
import {
  bootWine,
  flushWineStore,
  listWineDir,
  readWineFile,
  removeWinePath,
  runWineProgram,
  wineFileExists,
} from './engine'
import { matchUninstall, parseWineAssociations, parseWineLocalPackage, parseWineUninstall, wineUninstallTarget } from './registry'

const PROGRAM_ROOTS = [`${WINE_DRIVE_C}/Program Files`, `${WINE_DRIVE_C}/Program Files (x86)`]
const SKIP_FOLDERS = new Set(['7-zip', 'dillo', 'notepad++', 'windows nt', 'internet explorer', 'windows media player', 'common files', 'licenses'])

async function programFolders(): Promise<string[]> {
  const found: string[] = []
  for (const root of PROGRAM_ROOTS) {
    const entries = await listWineDir(root)
    for (const entry of entries) {
      if (entry.type !== 'directory') continue
      found.push(`${root}/${entry.name}`)
    }
  }
  return found
}

async function findMainExe(folder: string): Promise<string | null> {
  const entries = await listWineDir(folder)
  const exes = entries.filter((entry) => entry.type === 'file' && /\.exe$/i.test(entry.name) && !/unins|setup|install/i.test(entry.name))
  const folderName = folder.split('/').pop()?.toLowerCase() ?? ''
  const named = exes.find((entry) => entry.name.toLowerCase().startsWith(folderName.slice(0, 4)))
  const chosen = named ?? exes.sort((a, b) => a.name.localeCompare(b.name))[0]
  return chosen ? `${folder}/${chosen.name}` : null
}

async function registryText(): Promise<string> {
  await flushWineStore()
  const systemReg = await readWineFile(`${WINE_PREFIX}/system.reg`)
  const userReg = await readWineFile(`${WINE_PREFIX}/user.reg`)
  return `${systemReg ? new TextDecoder().decode(systemReg) : ''}\n${userReg ? new TextDecoder().decode(userReg) : ''}`
}

async function findUninstaller(folder: string): Promise<string | null> {
  const entries = await listWineDir(folder)
  const hit = entries.find((entry) => entry.type === 'file' && /unins.*\.exe$/i.test(entry.name))
  if (hit) return `${folder}/${hit.name}`
  const match = matchUninstall(parseWineUninstall(await registryText()), folder.split('/').pop() || folder)
  return match?.uninstallString || null
}

async function msiUninstallPackage(program: WineProgram): Promise<string | null> {
  const text = await registryText()
  const guid = /\{[0-9A-Fa-f-]+\}/.exec(program.uninstall || '')?.[0] || ''
  const local = (guid && parseWineLocalPackage(text, guid)) || parseWineLocalPackage(text, program.name)
  if (local) {
    const dos = local.includes(':') ? local.replace(/\//g, '\\') : wineDosFromGuest(local)
    if (await wineFileExists(guestPathFromDos(dos))) return dos
  }
  const downloads = await listWineDir(`${WINE_DRIVE_C}/users/gex/Downloads`)
  const needle = program.name.toLowerCase().slice(0, 4)
  const hit = downloads.find((entry) => entry.type === 'file' && /\.msi$/i.test(entry.name) && entry.name.toLowerCase().includes(needle))
  return hit ? `C:\\users\\gex\\Downloads\\${hit.name}` : null
}

function wineDosFromGuest(path: string): string {
  return path.replace(`${WINE_DRIVE_C}/`, 'C:\\').replace(/\//g, '\\')
}

async function associationsFor(folderName: string): Promise<string[]> {
  await flushWineStore()
  const systemReg = await readWineFile(`${WINE_PREFIX}/system.reg`)
  const userReg = await readWineFile(`${WINE_PREFIX}/user.reg`)
  const text = `${systemReg ? new TextDecoder().decode(systemReg) : ''}\n${userReg ? new TextDecoder().decode(userReg) : ''}`
  const needle = folderName.toLowerCase()
  return parseWineAssociations(text)
    .filter((entry) => entry.progId.toLowerCase().includes(needle) || (needle === 'putty' && entry.ext === '.ppk'))
    .map((entry) => entry.ext)
}

export async function snapshotWineBaseline(): Promise<void> {
  await bootWine()
  const catalog = useWineCatalog.getState()
  if (!catalog.loaded) await catalog.load()
  if (catalog.baseline.length) return
  await catalog.setBaseline(await programFolders())
}

export async function registerNewWinePrograms(): Promise<WineProgram[]> {
  await bootWine()
  const catalog = useWineCatalog.getState()
  if (!catalog.loaded) await catalog.load()
  if (!catalog.baseline.length) await snapshotWineBaseline()
  for (const program of [...catalog.programs]) {
    const exeGone = !(await wineFileExists(guestPathFromDos(program.exe)))
    const folderGone = !(await wineFileExists(program.folder))
    if (exeGone && folderGone) {
      removeWineShortcuts(program.id)
      for (const ext of program.associations) await saveAssociation(ext, 'explorer')
      await catalog.remove(program.id)
      continue
    }
    const exe = guestPathFromDos(program.exe)
    const bytes = await readWineFile(exe)
    const iconBlobId = program.iconBlobId ?? (bytes ? await iconBlobFromExe(bytes) : null)
    const uninstall = program.uninstall ?? (await findUninstaller(program.folder))
    const associations = program.associations.length ? program.associations : await associationsFor(program.name)
    if (iconBlobId !== program.iconBlobId || uninstall !== program.uninstall || associations.join() !== program.associations.join()) {
      const next = { ...program, iconBlobId, uninstall, associations }
      await catalog.upsert(next)
      ensureWineShortcuts(next)
      for (const ext of associations) await saveAssociation(ext, 'wine')
    } else {
      ensureWineShortcuts(program)
    }
  }
  const known = new Set(useWineCatalog.getState().programs.map((item) => item.folder))
  const created: WineProgram[] = []
  for (const folder of await programFolders()) {
    const name = folder.split('/').pop() || folder
    if (known.has(folder) || SKIP_FOLDERS.has(name.toLowerCase())) continue
    const exe = await findMainExe(folder)
    if (!exe) continue
    const bytes = await readWineFile(exe)
    const iconBlobId = bytes ? await iconBlobFromExe(bytes) : null
    const associations = await associationsFor(name)
    const program: WineProgram = {
      id: createId('wine'),
      name,
      exe: exe.replace(`${WINE_DRIVE_C}/`, 'C:\\').replace(/\//g, '\\'),
      folder,
      uninstall: await findUninstaller(folder),
      iconBlobId,
      associations,
      installedAt: Date.now(),
    }
    await catalog.upsert(program)
    ensureWineShortcuts(program)
    for (const ext of associations) await saveAssociation(ext, 'wine')
    created.push(program)
  }
  await persistWineCatalog()
  return created
}

export async function launchWineProgram(programId: string): Promise<void> {
  const catalog = useWineCatalog.getState()
  if (!catalog.loaded) await catalog.load()
  const program = catalog.programs.find((item) => item.id === programId)
  if (!program) throw new Error('O programa instalado não está mais registrado.')
  const guest = guestPathFromDos(program.exe)
  if (!(await wineFileExists(guest))) throw new Error(`O executável ${program.exe} não está no disco virtual.`)
  await runWineProgram(program.exe)
}

export async function uninstallWineProgram(programId: string): Promise<void> {
  const catalog = useWineCatalog.getState()
  if (!catalog.loaded) await catalog.load()
  const program = catalog.programs.find((item) => item.id === programId)
  if (!program) throw new Error('O programa não está instalado.')
  if (program.uninstall) {
    const target = wineUninstallTarget(program.uninstall)
    if (target) {
      const dos = target.path.includes(':') ? target.path : target.path.replace(`${WINE_DRIVE_C}/`, 'C:\\').replace(/\//g, '\\')
      let args = target.args
      if (/msiexec\.exe$/i.test(dos)) {
        const packed = await msiUninstallPackage(program)
        if (packed) args = ['/i', packed]
      }
      const result = await runWineProgram(dos, args)
      await flushWineStore()
      const exeGone = !(await wineFileExists(guestPathFromDos(program.exe)))
      const folderGone = !(await wineFileExists(program.folder))
      if (result.code === 1602 || result.code === 66) {
        throw new Error('A desinstalação foi cancelada ou não terminou.')
      }
      if (!exeGone && !folderGone && result.code !== 0) {
        throw new Error('A desinstalação foi cancelada ou não terminou.')
      }
    }
  }
  if (await wineFileExists(program.folder)) await removeWinePath(program.folder)
  removeWineShortcuts(program.id)
  for (const ext of program.associations) await saveAssociation(ext, 'explorer')
  await catalog.remove(program.id)
  await persistWineCatalog()
  await flushWineStore()
}

export async function associateWineExtension(programId: string, ext: string): Promise<void> {
  const catalog = useWineCatalog.getState()
  const program = catalog.programs.find((item) => item.id === programId)
  if (!program) return
  const next = { ...program, associations: [...new Set([...program.associations, ext])] }
  await catalog.upsert(next)
  await saveAssociation(ext, 'wine')
}
