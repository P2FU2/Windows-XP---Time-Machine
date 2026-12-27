import { useEffect, useMemo, useRef, useState } from 'react'
import { ROOT_IDS } from '../../shared/ids'
import { useClock } from '../../os/clock/store'
import { useSession } from '../../os/session/store'
import { useVfs } from '../../os/vfs/store'
import type { AppLaunchContext } from '../types'
import { MenuBar } from '../../os/menus/MenuBar'
import { useWindows } from '../../os/window-manager/store'
import { setCloseGuard } from '../../os/window-manager/closeGuard'
import { sounds } from '../../shared/audio'
import { hideClippy, summonClippy, useClippy } from '../../os/clippy/store'
import type { VfsNode } from '../../shared/types'
import { uiPair } from '../../shared/ui'


type Dialog = 'open' | 'save' | 'find' | 'replace' | 'goto' | 'font' | 'page' | 'about' | 'confirm' | null

interface NoteFont {
  family: string
  size: number
  bold: boolean
  italic: boolean
}

interface PageSetup {
  header: string
  footer: string
  margin: number
}

const FONTS = ['Lucida Console', 'Courier New', 'Fixedsys', 'Terminal', 'Tahoma', 'MS Sans Serif']
const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72]
const SETTINGS_KEY = 'itm-notepad-settings'
let notepadClip = ''

async function writeClip(value: string) {
  notepadClip = value
  try {
    await navigator.clipboard?.writeText(value)
  } catch {
    /* keep the in-app clipboard */
  }
}

async function readClip() {
  try {
    const sys = await navigator.clipboard?.readText()
    if (typeof sys === 'string' && sys.length > 0) return sys
  } catch {
    /* use the in-app clipboard */
  }
  return notepadClip
}

function loadSettings(): { wrap: boolean; status: boolean; font: NoteFont; page: PageSetup } {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (raw) return JSON.parse(raw) as { wrap: boolean; status: boolean; font: NoteFont; page: PageSetup }
  } catch {
    /* keep defaults */
  }
  return {
    wrap: false,
    status: false,
    font: { family: 'Lucida Console', size: 10, bold: false, italic: false },
    page: { header: '', footer: '', margin: 18 },
  }
}

function lineCol(text: string, caret: number): { line: number; col: number } {
  const before = text.slice(0, caret)
  const parts = before.split('\n')
  return { line: parts.length, col: (parts.at(-1)?.length ?? 0) + 1 }
}

function isTextNode(node: VfsNode): boolean {
  return node.kind === 'file' && (node.mime.startsWith('text/') || /\.(txt|log|ini|csv|md|bat|cmd)$/i.test(node.name))
}

export function NotepadApp({ payload, setTitle, windowId }: AppLaunchContext) {
  const language = useSession((s) => s.settings.language)
  const pt = language === 'pt'
  const mkfile = useVfs((s) => s.mkfile)
  const saveContent = useVfs((s) => s.saveContent)
  const nodes = useVfs((s) => s.nodes)
  const children = useVfs((s) => s.children)
  const area = useRef<HTMLTextAreaElement>(null)
  const letterAsked = useRef(false)
  const pending = useRef<(() => void) | null>(null)
  const [fileId, setFileId] = useState(payload.fileId ?? '')
  const [text, setText] = useState('')
  const [saved, setSaved] = useState('')
  const [dialog, setDialog] = useState<Dialog>(null)
  const [folderId, setFolderId] = useState<string>(ROOT_IDS.documents)
  const [fileName, setFileName] = useState(uiPair(language, "Sem título.txt", "Untitled.txt"))
  const [find, setFind] = useState('')
  const [replace, setReplace] = useState('')
  const [matchCase, setMatchCase] = useState(false)
  const [findDown, setFindDown] = useState(true)
  const [gotoLine, setGotoLine] = useState('1')
  const [caret, setCaret] = useState(0)
  const [undo, setUndo] = useState<string[]>([])
  const settings = useMemo(() => loadSettings(), [])
  const [wrap, setWrap] = useState(settings.wrap)
  const [status, setStatus] = useState(settings.status)
  const [font, setFont] = useState<NoteFont>(settings.font)
  const [draftFont, setDraftFont] = useState<NoteFont>(settings.font)
  const [page, setPage] = useState<PageSetup>(settings.page)
  const dirty = text !== saved
  const file = fileId ? nodes[fileId] : undefined
  const untitled = uiPair(language, "Sem título", "Untitled")
  const appName = uiPair(language, "Bloco de notas", "Notepad")

  const persistSettings = (next: { wrap?: boolean; status?: boolean; font?: NoteFont; page?: PageSetup }) => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ wrap, status, font, page, ...next }))
  }

  const titleOf = (id: string) => {
    const node = id ? useVfs.getState().nodes[id] : undefined
    return `${node?.name ?? untitled} - ${appName}`
  }

  useEffect(() => {
    if (!fileId) {
      setTitle(`${untitled} - ${appName}`)
      return
    }
    const node = useVfs.getState().nodes[fileId]
    if (!node) return
    setText(node.content)
    setSaved(node.content)
    setFileName(node.name)
    setTitle(`${node.name} - ${appName}`)
  }, [appName, fileId, setTitle, untitled])

  useEffect(() => {
    setTitle(titleOf(fileId))
  }, [fileId, language])

  const focusArea = () => {
    area.current?.focus()
  }

  const applyText = (next: string, record = true) => {
    if (record) setUndo((stack) => [...stack.slice(-40), text])
    setText(next)
    if (!letterAsked.current && /^(querido|querida|dear)\b/i.test(next.trim())) {
      const clippy = useClippy.getState()
      if (clippy.options.useAssistant && clippy.options.guessTopics) {
        letterAsked.current = true
        clippy.summon('letter')
      }
    }
  }

  const selected = () => {
    const el = area.current
    if (!el) return { start: 0, end: 0, value: '' }
    return { start: el.selectionStart, end: el.selectionEnd, value: text.slice(el.selectionStart, el.selectionEnd) }
  }

  const writeSave = (id: string, name?: string) => {
    saveContent(id, text)
    setFileId(id)
    setSaved(text)
    if (name) setFileName(name)
    setTitle(titleOf(id))
  }

  const saveAs = () => {
    setFileName(file?.name ?? (uiPair(language, "Sem título.txt", "Untitled.txt")))
    setFolderId(file?.parentId ?? ROOT_IDS.documents)
    setDialog('save')
  }

  const save = () => {
    if (fileId && useVfs.getState().nodes[fileId]) {
      writeSave(fileId)
      return true
    }
    saveAs()
    return false
  }

  const confirmIfDirty = (next: () => void) => {
    if (!dirty) {
      next()
      return
    }
    pending.current = next
    setDialog('confirm')
  }

  const newFile = () => {
    confirmIfDirty(() => {
      setFileId('')
      setText('')
      setSaved('')
      setUndo([])
      setFileName(uiPair(language, "Sem título.txt", "Untitled.txt"))
      setTitle(`${untitled} - ${appName}`)
      focusArea()
    })
  }

  const openNode = (node: VfsNode) => {
    confirmIfDirty(() => {
      setFileId(node.id)
      setText(node.content)
      setSaved(node.content)
      setUndo([])
      setFileName(node.name)
      setTitle(`${node.name} - ${appName}`)
      setDialog(null)
      focusArea()
    })
  }

  const commitSaveAs = () => {
    const name = fileName.trim() || (uiPair(language, "Sem título.txt", "Untitled.txt"))
    const existing = children(folderId).find((node) => node.name.toLowerCase() === name.toLowerCase() && node.kind === 'file')
    if (existing) {
      writeSave(existing.id, existing.name)
    } else {
      const created = mkfile(folderId, name, useClock.getState().currentDateString(), text)
      if (created) writeSave(created.id, created.name)
    }
    setDialog(null)
    const resume = pending.current
    pending.current = null
    resume?.()
  }

  const findNext = (fromDialog = false) => {
    if (!find) {
      setDialog('find')
      return
    }
    const hay = matchCase ? text : text.toLowerCase()
    const needle = matchCase ? find : find.toLowerCase()
    const el = area.current
    const start = el ? (findDown ? el.selectionEnd : el.selectionStart) : 0
    const index = findDown ? hay.indexOf(needle, start) : hay.lastIndexOf(needle, Math.max(0, start - 1))
    const fallback = findDown ? hay.indexOf(needle) : hay.lastIndexOf(needle)
    const hit = index >= 0 ? index : fallback
    if (hit < 0) {
      window.alert(pt ? `Não foi possível encontrar "${find}"` : `Cannot find "${find}"`)
      return
    }
    el?.focus()
    el?.setSelectionRange(hit, hit + find.length)
    setCaret(hit)
    if (fromDialog) setDialog(null)
  }

  const replaceOne = () => {
    const sel = selected()
    const current = matchCase ? sel.value : sel.value.toLowerCase()
    const needle = matchCase ? find : find.toLowerCase()
    if (sel.value && current === needle) {
      const next = text.slice(0, sel.start) + replace + text.slice(sel.end)
      applyText(next)
      requestAnimationFrame(() => {
        area.current?.setSelectionRange(sel.start + replace.length, sel.start + replace.length)
        findNext()
      })
      return
    }
    findNext()
  }

  const replaceAll = () => {
    if (!find) return
    const next = matchCase ? text.split(find).join(replace) : text.replace(new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), replace)
    applyText(next)
  }

  const goTo = () => {
    if (wrap) return
    const line = Math.max(1, Number(gotoLine) || 1)
    const lines = text.split('\n')
    const target = Math.min(line, lines.length)
    let offset = 0
    for (let i = 0; i < target - 1; i += 1) offset += lines[i].length + 1
    area.current?.focus()
    area.current?.setSelectionRange(offset, offset)
    setCaret(offset)
    setDialog(null)
  }

  const insertTime = () => {
    const now = useClock.getState().currentDate()
    const stamp = pt
      ? `${now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} ${now.toLocaleDateString('pt-BR')}`
      : `${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} ${now.toLocaleDateString('en-US')}`
    const sel = selected()
    applyText(text.slice(0, sel.start) + stamp + text.slice(sel.end))
    requestAnimationFrame(() => area.current?.setSelectionRange(sel.start + stamp.length, sel.start + stamp.length))
  }

  const printDoc = () => {
    const win = window.open('', '_blank', 'width=640,height=480')
    if (!win) return
    win.document.write(`<pre style="font-family:${font.family};font-size:${font.size}pt;margin:${page.margin}px;white-space:pre-wrap">${page.header ? `${page.header}\n\n` : ''}${text.replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch] ?? ch)}${page.footer ? `\n\n${page.footer}` : ''}</pre>`)
    win.document.close()
    win.print()
    sounds.printComplete()
  }

  const requestClose = () => {
    confirmIfDirty(() => {
      setCloseGuard(windowId, null)
      useWindows.getState().close(windowId)
    })
  }

  useEffect(() => {
    setCloseGuard(windowId, () => {
      if (!dirty) return true
      requestClose()
      return false
    })
    return () => setCloseGuard(windowId, null)
  }, [dirty, text, saved, windowId])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (useWindows.getState().focused()?.id !== windowId) return
      const key = event.key.toLowerCase()
      if (event.ctrlKey && key === 'n') {
        event.preventDefault()
        newFile()
      } else if (event.ctrlKey && key === 'o') {
        event.preventDefault()
        setDialog('open')
      } else if (event.ctrlKey && key === 's') {
        event.preventDefault()
        save()
      } else if (event.ctrlKey && key === 'p') {
        event.preventDefault()
        printDoc()
      } else if (event.ctrlKey && key === 'z') {
        event.preventDefault()
        setUndo((stack) => {
          const prev = stack.at(-1)
          if (prev === undefined) return stack
          setText(prev)
          return stack.slice(0, -1)
        })
      } else if (event.ctrlKey && key === 'f') {
        event.preventDefault()
        setDialog('find')
      } else if (event.ctrlKey && key === 'h') {
        event.preventDefault()
        setDialog('replace')
      } else if (event.ctrlKey && key === 'g') {
        event.preventDefault()
        if (!wrap) setDialog('goto')
      } else if (event.ctrlKey && key === 'a') {
        event.preventDefault()
        area.current?.select()
      } else if (event.key === 'F3') {
        event.preventDefault()
        findNext()
      } else if (event.key === 'F5') {
        event.preventDefault()
        insertTime()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const folder = nodes[folderId]
  const listing = children(folderId)
  const pos = lineCol(text, caret)

  return (
    <div className="app-notepad">
      <MenuBar
        menus={[
          {
            label: uiPair(language, "Arquivo", "File"),
            items: [
              { label: uiPair(language, "Novo", "New"), shortcut: 'Ctrl+N', onClick: newFile },
              { label: uiPair(language, "Abrir...", "Open..."), shortcut: 'Ctrl+O', onClick: () => setDialog('open') },
              { label: uiPair(language, "Salvar", "Save"), shortcut: 'Ctrl+S', onClick: () => save() },
              { label: uiPair(language, "Salvar como...", "Save As..."), onClick: saveAs },
              { separator: true, label: '' },
              { label: uiPair(language, "Configurar página...", "Page Setup..."), onClick: () => setDialog('page') },
              { label: uiPair(language, "Imprimir...", "Print..."), shortcut: 'Ctrl+P', onClick: printDoc },
              { separator: true, label: '' },
              { label: uiPair(language, "Sair", "Exit"), onClick: requestClose },
            ],
          },
          {
            label: uiPair(language, "Editar", "Edit"),
            items: [
              {
                label: uiPair(language, "Desfazer", "Undo"),
                shortcut: 'Ctrl+Z',
                disabled: undo.length === 0,
                onClick: () => {
                  const prev = undo.at(-1)
                  if (prev === undefined) return
                  setText(prev)
                  setUndo((stack) => stack.slice(0, -1))
                },
              },
              { separator: true, label: '' },
              {
                label: uiPair(language, "Recortar", "Cut"),
                shortcut: 'Ctrl+X',
                onClick: () => {
                  const sel = selected()
                  if (!sel.value) return
                  void writeClip(sel.value)
                  applyText(text.slice(0, sel.start) + text.slice(sel.end))
                },
              },
              {
                label: uiPair(language, "Copiar", "Copy"),
                shortcut: 'Ctrl+C',
                onClick: () => {
                  const sel = selected()
                  if (sel.value) void writeClip(sel.value)
                },
              },
              {
                label: uiPair(language, "Colar", "Paste"),
                shortcut: 'Ctrl+V',
                onClick: () => {
                  const sel = selected()
                  void readClip().then((clip) => {
                    if (!clip) return
                    applyText(text.slice(0, sel.start) + clip + text.slice(sel.end))
                    requestAnimationFrame(() => area.current?.setSelectionRange(sel.start + clip.length, sel.start + clip.length))
                  })
                },
              },
              {
                label: uiPair(language, "Excluir", "Delete"),
                shortcut: 'Del',
                onClick: () => {
                  const sel = selected()
                  if (sel.start === sel.end) return
                  applyText(text.slice(0, sel.start) + text.slice(sel.end))
                },
              },
              { separator: true, label: '' },
              { label: uiPair(language, "Localizar...", "Find..."), shortcut: 'Ctrl+F', onClick: () => setDialog('find') },
              { label: uiPair(language, "Localizar próxima", "Find Next"), shortcut: 'F3', onClick: () => findNext() },
              { label: uiPair(language, "Substituir...", "Replace..."), shortcut: 'Ctrl+H', onClick: () => setDialog('replace') },
              { label: uiPair(language, "Ir para...", "Go To..."), shortcut: 'Ctrl+G', disabled: wrap, onClick: () => setDialog('goto') },
              { separator: true, label: '' },
              { label: uiPair(language, "Selecionar tudo", "Select All"), shortcut: 'Ctrl+A', onClick: () => area.current?.select() },
              { label: uiPair(language, "Hora/data", "Time/Date"), shortcut: 'F5', onClick: insertTime },
            ],
          },
          {
            label: uiPair(language, "Formatar", "Format"),
            items: [
              {
                label: uiPair(language, "Quebra automática de linha", "Word Wrap"),
                checked: wrap,
                onClick: () => {
                  const next = !wrap
                  setWrap(next)
                  persistSettings({ wrap: next })
                },
              },
              {
                label: uiPair(language, "Fonte...", "Font..."),
                onClick: () => {
                  setDraftFont(font)
                  setDialog('font')
                },
              },
            ],
          },
          {
            label: uiPair(language, "Exibir", "View"),
            items: [
              {
                label: uiPair(language, "Barra de status", "Status Bar"),
                checked: status && !wrap,
                disabled: wrap,
                onClick: () => {
                  const next = !status
                  setStatus(next)
                  persistSettings({ status: next })
                },
              },
            ],
          },
          {
            label: uiPair(language, "Ajuda", "Help"),
            items: [
              { label: uiPair(language, "Tópicos da Ajuda", "Help Topics"), onClick: () => summonClippy() },
              { label: uiPair(language, "Mostrar o Assistente do Office", "Show the Office Assistant"), onClick: () => summonClippy() },
              { label: uiPair(language, "Ocultar o Assistente do Office", "Hide the Office Assistant"), onClick: () => hideClippy() },
              { label: uiPair(language, "Sobre o Bloco de notas", "About Notepad"), onClick: () => setDialog('about') },
            ],
          },
        ]}
      />
      <textarea
        ref={area}
        className={`notepad-area ${wrap ? 'wrap' : ''}`}
        value={text}
        wrap={wrap ? 'soft' : 'off'}
        spellCheck={false}
        style={{
          fontFamily: `"${font.family}", monospace`,
          fontSize: `${font.size}pt`,
          fontWeight: font.bold ? 700 : 400,
          fontStyle: font.italic ? 'italic' : 'normal',
        }}
        onChange={(event) => applyText(event.target.value)}
        onSelect={(event) => setCaret(event.currentTarget.selectionStart)}
        onKeyUp={(event) => setCaret(event.currentTarget.selectionStart)}
        onClick={(event) => setCaret(event.currentTarget.selectionStart)}
      />
      {status && !wrap && (
        <div className="notepad-status">
          <span />
          <span>
            {uiPair(language, "Ln", "Ln")} {pos.line}, {uiPair(language, "Col", "Col")} {pos.col}
          </span>
        </div>
      )}

      {dialog === 'confirm' && (
        <div className="notepad-dialog" role="dialog">
          <p>
            {pt
              ? `O texto no arquivo ${file?.name ?? untitled} foi alterado.\n\nDeseja salvar as alterações?`
              : `The text in the ${file?.name ?? untitled} file has changed.\n\nDo you want to save the changes?`}
          </p>
          <div className="notepad-dialog-actions">
            <button
              type="button"
              onClick={() => {
                if (fileId && nodes[fileId]) {
                  writeSave(fileId)
                  setDialog(null)
                  const resume = pending.current
                  pending.current = null
                  resume?.()
                } else {
                  setDialog('save')
                }
              }}
            >
              {uiPair(language, "Sim", "Yes")}
            </button>
            <button
              type="button"
              onClick={() => {
                setDialog(null)
                const resume = pending.current
                pending.current = null
                resume?.()
              }}
            >
              {uiPair(language, "Não", "No")}
            </button>
            <button
              type="button"
              onClick={() => {
                pending.current = null
                setDialog(null)
              }}
            >
              {uiPair(language, "Cancelar", "Cancel")}
            </button>
          </div>
        </div>
      )}

      {(dialog === 'open' || dialog === 'save') && (
        <div className="notepad-dialog wide" role="dialog">
          <strong>{dialog === 'open' ? (uiPair(language, "Abrir", "Open")) : uiPair(language, "Salvar como", "Save As")}</strong>
          <label>
            {uiPair(language, "Examinar:", "Look in:")}
            <select value={folderId} onChange={(event) => setFolderId(event.target.value)}>
              <option value={ROOT_IDS.documents}>{uiPair(language, "Meus documentos", "My Documents")}</option>
              <option value={ROOT_IDS.desktop}>{uiPair(language, "Área de trabalho", "Desktop")}</option>
              <option value={ROOT_IDS.disk}>Windows XP (C:)</option>
            </select>
          </label>
          <div className="notepad-file-list">
            {folder?.parentId && folder.parentId !== ROOT_IDS.computer && (
              <button type="button" onClick={() => setFolderId(folder.parentId!)}>
                ..
              </button>
            )}
            {listing.map((node) => (
              <button
                key={node.id}
                type="button"
                className={fileName === node.name ? 'selected' : ''}
                onClick={() => {
                  if (node.kind === 'folder') setFolderId(node.id)
                  else setFileName(node.name)
                }}
                onDoubleClick={() => {
                  if (node.kind === 'folder') setFolderId(node.id)
                  else if (dialog === 'open' && isTextNode(node)) openNode(node)
                  else if (dialog === 'save') {
                    setFileName(node.name)
                    commitSaveAs()
                  }
                }}
              >
                {node.kind === 'folder' ? `[${node.name}]` : node.name}
              </button>
            ))}
          </div>
          <label>
            {uiPair(language, "Nome do arquivo:", "File name:")}
            <input value={fileName} onChange={(event) => setFileName(event.target.value)} />
          </label>
          <div className="notepad-dialog-actions">
            <button
              type="button"
              onClick={() => {
                if (dialog === 'save') {
                  commitSaveAs()
                  return
                }
                const node = listing.find((item) => item.name.toLowerCase() === fileName.toLowerCase() && isTextNode(item))
                if (node) openNode(node)
              }}
            >
              {dialog === 'open' ? (uiPair(language, "Abrir", "Open")) : uiPair(language, "Salvar", "Save")}
            </button>
            <button type="button" onClick={() => setDialog(null)}>
              {uiPair(language, "Cancelar", "Cancel")}
            </button>
          </div>
        </div>
      )}

      {dialog === 'find' && (
        <div className="notepad-dialog" role="dialog">
          <strong>{uiPair(language, "Localizar", "Find")}</strong>
          <label>
            {uiPair(language, "Localizar:", "Find what:")}
            <input value={find} onChange={(event) => setFind(event.target.value)} autoFocus />
          </label>
          <div className="field-row">
            <input id="np-match" type="checkbox" checked={matchCase} onChange={(event) => setMatchCase(event.target.checked)} />
            <label htmlFor="np-match">{uiPair(language, "Diferenciar maiúsculas de minúsculas", "Match case")}</label>
          </div>
          <div className="notepad-dir">
            <span>{uiPair(language, "Direção", "Direction")}</span>
            <div className="field-row">
              <input id="np-up" type="radio" name="np-dir" checked={!findDown} onChange={() => setFindDown(false)} />
              <label htmlFor="np-up">{uiPair(language, "Para cima", "Up")}</label>
            </div>
            <div className="field-row">
              <input id="np-down" type="radio" name="np-dir" checked={findDown} onChange={() => setFindDown(true)} />
              <label htmlFor="np-down">{uiPair(language, "Para baixo", "Down")}</label>
            </div>
          </div>
          <div className="notepad-dialog-actions">
            <button type="button" onClick={() => findNext(true)}>
              {uiPair(language, "Localizar próxima", "Find Next")}
            </button>
            <button type="button" onClick={() => setDialog(null)}>
              {uiPair(language, "Cancelar", "Cancel")}
            </button>
          </div>
        </div>
      )}

      {dialog === 'replace' && (
        <div className="notepad-dialog" role="dialog">
          <strong>{uiPair(language, "Substituir", "Replace")}</strong>
          <label>
            {uiPair(language, "Localizar:", "Find what:")}
            <input value={find} onChange={(event) => setFind(event.target.value)} autoFocus />
          </label>
          <label>
            {uiPair(language, "Substituir por:", "Replace with:")}
            <input value={replace} onChange={(event) => setReplace(event.target.value)} />
          </label>
          <div className="notepad-dialog-actions">
            <button type="button" onClick={() => findNext()}>
              {uiPair(language, "Localizar próxima", "Find Next")}
            </button>
            <button type="button" onClick={replaceOne}>
              {uiPair(language, "Substituir", "Replace")}
            </button>
            <button type="button" onClick={replaceAll}>
              {uiPair(language, "Substituir tudo", "Replace All")}
            </button>
            <button type="button" onClick={() => setDialog(null)}>
              {uiPair(language, "Cancelar", "Cancel")}
            </button>
          </div>
        </div>
      )}

      {dialog === 'goto' && (
        <div className="notepad-dialog" role="dialog">
          <strong>{uiPair(language, "Ir para a linha", "Go To Line")}</strong>
          <label>
            {uiPair(language, "Número da linha:", "Line number:")}
            <input value={gotoLine} onChange={(event) => setGotoLine(event.target.value)} autoFocus />
          </label>
          <div className="notepad-dialog-actions">
            <button type="button" onClick={goTo}>
              OK
            </button>
            <button type="button" onClick={() => setDialog(null)}>
              {uiPair(language, "Cancelar", "Cancel")}
            </button>
          </div>
        </div>
      )}

      {dialog === 'font' && (
        <div className="notepad-dialog wide" role="dialog">
          <strong>{uiPair(language, "Fonte", "Font")}</strong>
          <div className="notepad-font-grid">
            <label>
              {uiPair(language, "Fonte:", "Font:")}
              <select value={draftFont.family} onChange={(event) => setDraftFont({ ...draftFont, family: event.target.value })}>
                {FONTS.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <label>
              {uiPair(language, "Tamanho:", "Size:")}
              <select value={draftFont.size} onChange={(event) => setDraftFont({ ...draftFont, size: Number(event.target.value) })}>
                {SIZES.map((size) => (
                  <option key={size}>{size}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="field-row">
            <input id="np-bold" type="checkbox" checked={draftFont.bold} onChange={(event) => setDraftFont({ ...draftFont, bold: event.target.checked })} />
            <label htmlFor="np-bold">{uiPair(language, "Negrito", "Bold")}</label>
          </div>
          <div className="field-row">
            <input id="np-italic" type="checkbox" checked={draftFont.italic} onChange={(event) => setDraftFont({ ...draftFont, italic: event.target.checked })} />
            <label htmlFor="np-italic">{uiPair(language, "Itálico", "Italic")}</label>
          </div>
          <div className="notepad-font-sample" style={{ fontFamily: draftFont.family, fontSize: `${draftFont.size}pt`, fontWeight: draftFont.bold ? 700 : 400, fontStyle: draftFont.italic ? 'italic' : 'normal' }}>
            AaBbYyZz
          </div>
          <div className="notepad-dialog-actions">
            <button
              type="button"
              onClick={() => {
                setFont(draftFont)
                persistSettings({ font: draftFont })
                setDialog(null)
              }}
            >
              OK
            </button>
            <button type="button" onClick={() => setDialog(null)}>
              {uiPair(language, "Cancelar", "Cancel")}
            </button>
          </div>
        </div>
      )}

      {dialog === 'page' && (
        <div className="notepad-dialog" role="dialog">
          <strong>{uiPair(language, "Configurar página", "Page Setup")}</strong>
          <label>
            {uiPair(language, "Cabeçalho:", "Header:")}
            <input value={page.header} onChange={(event) => setPage({ ...page, header: event.target.value })} />
          </label>
          <label>
            {uiPair(language, "Rodapé:", "Footer:")}
            <input value={page.footer} onChange={(event) => setPage({ ...page, footer: event.target.value })} />
          </label>
          <label>
            {uiPair(language, "Margem:", "Margin:")}
            <input type="number" value={page.margin} onChange={(event) => setPage({ ...page, margin: Number(event.target.value) || 0 })} />
          </label>
          <div className="notepad-dialog-actions">
            <button
              type="button"
              onClick={() => {
                persistSettings({ page })
                setDialog(null)
              }}
            >
              OK
            </button>
            <button type="button" onClick={() => setDialog(null)}>
              {uiPair(language, "Cancelar", "Cancel")}
            </button>
          </div>
        </div>
      )}

      {dialog === 'about' && (
        <div className="notepad-dialog" role="dialog">
          <strong>{uiPair(language, "Sobre o Bloco de notas", "About Notepad")}</strong>
          <p>{uiPair(language, "Bloco de notas do Windows XP.", "Windows XP Notepad.")}</p>
          <div className="notepad-dialog-actions">
            <button type="button" onClick={() => setDialog(null)}>
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
