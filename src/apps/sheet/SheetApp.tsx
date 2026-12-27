import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import type { AppLaunchContext } from '../types'
import { FileDialog, OfficeChrome, type OfficeTheme } from '../../office/OfficeChrome'
import { officeChannel } from '../../office/collab'
import { addressOf, columnName, displayResult, evaluateCell, parseAddress, shiftFormula } from '../../office/formula'
import { emptyWorkbook, newId, type CellStyle, type SheetTab, type Workbook } from '../../office/models'
import { csvToWorkbook, workbookToCsv, workbookToXlsx, xlsxToWorkbook } from '../../office/ooxml'
import { useOfficeShortcuts } from '../../office/shortcuts'
import { createOfficeFile, downloadBlob, readNodeBlob, readRecovery, saveOfficeNode, saveRecovery } from '../../office/storage'
import { useVfs } from '../../os/vfs/store'
import { setCloseGuard } from '../../os/window-manager/closeGuard'
import '../../office/office.css'

const TABS = ['Início', 'Inserir', 'Layout', 'Fórmulas', 'Dados', 'Revisão', 'Exibir']
const ROWS = 100
const COLS = 26

interface Sel {
  col: number
  row: number
  col2: number
  row2: number
}

function norm(sel: Sel) {
  return {
    c1: Math.min(sel.col, sel.col2),
    c2: Math.max(sel.col, sel.col2),
    r1: Math.min(sel.row, sel.row2),
    r2: Math.max(sel.row, sel.row2),
  }
}

function cloneBook(book: Workbook): Workbook {
  return JSON.parse(JSON.stringify(book)) as Workbook
}

export function SheetApp({ payload, setTitle, windowId }: AppLaunchContext) {
  const [book, setBook] = useState<Workbook>(() => emptyWorkbook())
  const [fileId, setFileId] = useState(payload.fileId ?? '')
  const [tab, setTab] = useState('Início')
  const [theme, setTheme] = useState<OfficeTheme>('azul')
  const [dirty, setDirty] = useState(false)
  const [dialog, setDialog] = useState<'open' | 'save' | 'find' | 'chart' | 'print' | null>(null)
  const [sel, setSel] = useState<Sel>({ col: 0, row: 0, col2: 0, row2: 0 })
  const [draft, setDraft] = useState('')
  const [find, setFind] = useState('')
  const [replace, setReplace] = useState('')
  const [nameDraft, setNameDraft] = useState('')
  const [zoom, setZoom] = useState(100)
  const [chartOpen, setChartOpen] = useState(false)
  const past = useRef<Workbook[]>([])
  const future = useRef<Workbook[]>([])
  const clip = useRef('')
  const saveRef = useRef<() => Promise<void>>(async () => undefined)
  const drag = useRef(false)
  const fillFrom = useRef<Sel | null>(null)
  const sheet = book.sheets[book.active] ?? book.sheets[0]
  const address = addressOf(sel.col, sel.row)
  const range = norm(sel)

  const lookup = useMemo(() => ({
    get: (key: string) => {
      const bang = key.indexOf('!')
      if (bang >= 0) {
        const name = key.slice(0, bang)
        const addr = key.slice(bang + 1)
        const target = book.sheets.find((item) => item.name.toUpperCase() === name)
        return target?.cells[addr]?.value ?? ''
      }
      return sheet.cells[key]?.value ?? ''
    },
    names: book.names,
  }), [book.sheets, sheet, book.names])

  const remember = (next: Workbook) => {
    past.current = [...past.current.slice(-40), cloneBook(book)]
    future.current = []
    setBook(next)
    setDirty(true)
  }

  const undo = () => {
    const prev = past.current.pop()
    if (!prev) return
    future.current.push(cloneBook(book))
    setBook(prev)
    setDirty(true)
  }

  const redo = () => {
    const next = future.current.pop()
    if (!next) return
    past.current.push(cloneBook(book))
    setBook(next)
    setDirty(true)
  }

  const load = async (id: string) => {
    const node = useVfs.getState().nodes[id]
    if (!node) return
    const recovered = await readRecovery(id)
    if (recovered) setBook(JSON.parse(recovered) as Workbook)
    else if (node.content.trim().startsWith('{')) setBook(JSON.parse(node.content) as Workbook)
    else {
      const blob = await readNodeBlob(node)
      if (blob && node.name.toLowerCase().endsWith('.xlsx')) setBook(await xlsxToWorkbook(blob, node.name))
      else setBook(csvToWorkbook(blob ? await blob.text() : node.content, node.name))
    }
    setFileId(id)
    setDirty(false)
    setTitle(`${node.name} - Planilha`)
  }

  useEffect(() => {
    if (payload.fileId) void load(payload.fileId)
    else setTitle('Pasta - Planilha')
  }, [payload.fileId])

  useEffect(() => {
    setCloseGuard(windowId, () => !dirty || window.confirm('Há alterações não salvas. Fechar mesmo assim?'))
    return () => setCloseGuard(windowId, null)
  }, [dirty, windowId])

  useEffect(() => {
    setDraft(sheet.cells[address]?.value ?? '')
  }, [address, sheet])

  const patchSheet = (patch: Partial<SheetTab>, record = true) => {
    const next = { ...book, sheets: book.sheets.map((item, index) => index === book.active ? { ...item, ...patch } : item) }
    if (record) remember(next)
    else {
      setBook(next)
      setDirty(true)
    }
  }

  const commit = (value: string) => {
    const list = sheet.lists?.[address]
    if (list && value && !list.split(',').map((item) => item.trim()).includes(value)) {
      window.alert(`Valor fora da lista: ${list}`)
      return
    }
    patchSheet({ cells: { ...sheet.cells, [address]: { ...sheet.cells[address], value } } })
  }

  const applyStyle = (style: Partial<CellStyle>) => {
    const cells = { ...sheet.cells }
    for (let row = range.r1; row <= range.r2; row++) {
      for (let col = range.c1; col <= range.c2; col++) {
        const key = addressOf(col, row)
        const cell = cells[key] ?? { value: '' }
        cells[key] = { ...cell, style: { ...cell.style, ...style } }
      }
    }
    patchSheet({ cells })
  }

  const save = async (asName?: string, folderId?: string) => {
    let id = fileId
    if (!id || asName) {
      const created = createOfficeFile(folderId ?? '', asName ?? 'Pasta.xlsx', book)
      if (!created) return
      id = created.id
      setFileId(id)
    }
    const name = asName ?? useVfs.getState().nodes[id]?.name ?? 'Pasta.xlsx'
    const blob = name.toLowerCase().endsWith('.csv') ? new Blob([workbookToCsv(book)], { type: 'text/csv' }) : workbookToXlsx(book)
    await saveOfficeNode(id, book, blob, asName)
    officeChannel(id)?.postMessage({ content: JSON.stringify(book), windowId })
    setDirty(false)
    setTitle(`${name} - Planilha`)
  }
  useEffect(() => {
    saveRef.current = () => save()
  })

  useEffect(() => {
    if (!dirty || !fileId) return
    const timer = window.setTimeout(() => {
      void saveRecovery(fileId, JSON.stringify(book))
      void saveRef.current()
    }, 1800)
    return () => window.clearTimeout(timer)
  }, [dirty, book, fileId])

  useEffect(() => {
    const channel = officeChannel(fileId)
    if (!channel) return
    channel.onmessage = (event: MessageEvent<{ content: string; windowId: string }>) => {
      if (event.data.windowId === windowId) return
      setBook(JSON.parse(event.data.content) as Workbook)
    }
    return () => channel.close()
  }, [fileId, windowId])

  useOfficeShortcuts({ save: () => void saveRef.current(), find: () => setDialog('find'), print: () => window.print() })

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return
      if (event.key.toLowerCase() === 'z') { event.preventDefault(); undo() }
      if (event.key.toLowerCase() === 'y') { event.preventDefault(); redo() }
      if (event.key.toLowerCase() === 'c') {
        const lines: string[] = []
        for (let row = range.r1; row <= range.r2; row++) {
          const cols: string[] = []
          for (let col = range.c1; col <= range.c2; col++) cols.push(sheet.cells[addressOf(col, row)]?.value ?? '')
          lines.push(cols.join('\t'))
        }
        clip.current = lines.join('\n')
        void navigator.clipboard?.writeText(clip.current)
      }
      if (event.key.toLowerCase() === 'v') {
        event.preventDefault()
        const text = clip.current
        if (!text) return
        const cells = { ...sheet.cells }
        text.split(/\r?\n/).forEach((line, r) => {
          line.split('\t').forEach((value, c) => {
            const key = addressOf(sel.col + c, sel.row + r)
            cells[key] = { ...cells[key], value }
          })
        })
        patchSheet({ cells })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const shown = (col: number, row: number) => {
    const key = addressOf(col, row)
    const raw = sheet.cells[key]?.value ?? ''
    if (!raw.startsWith('=')) return raw
    return displayResult(evaluateCell(key, lookup, new Set(), true))
  }

  const displayOf = (col: number, row: number) => {
    const value = shown(col, row)
    const style = sheet.cells[addressOf(col, row)]?.style
    const numeric = Number(value)
    if (style?.format === 'currency' && value && !Number.isNaN(numeric)) return `R$ ${numeric.toFixed(2)}`
    if (style?.format === 'percent' && value && !Number.isNaN(numeric)) return `${(numeric * 100).toFixed(1)}%`
    if (style?.format === 'number' && value && !Number.isNaN(numeric)) return numeric.toFixed(2)
    return value
  }

  const covered = (col: number, row: number) => {
    const key = addressOf(col, row)
    return sheet.merges.some((item) => {
      const [start, end] = item.split(':')
      if (!start || !end || start === key) return false
      const a = parseAddress(start)
      const b = parseAddress(end)
      if (!a || !b) return false
      return col >= Math.min(a.col, b.col) && col <= Math.max(a.col, b.col) && row >= Math.min(a.row, b.row) && row <= Math.max(a.row, b.row)
    })
  }

  const mergeSpan = (col: number, row: number) => {
    const key = addressOf(col, row)
    const merge = sheet.merges.find((item) => item.startsWith(`${key}:`))
    if (!merge) return { colSpan: 1, rowSpan: 1 }
    const end = parseAddress(merge.split(':')[1] ?? '')
    if (!end) return { colSpan: 1, rowSpan: 1 }
    return { colSpan: Math.abs(end.col - col) + 1, rowSpan: Math.abs(end.row - row) + 1 }
  }

  const ruleFill = (col: number, row: number) => {
    const value = Number(shown(col, row))
    const rule = (sheet.rules ?? []).find((item) => item.address === addressOf(col, row) || item.address === '*')
    if (!rule || Number.isNaN(value)) return undefined
    const target = Number(rule.value)
    if (rule.op === '>' && value > target) return rule.fill
    if (rule.op === '<' && value < target) return rule.fill
    if (rule.op === '=' && value === target) return rule.fill
    return undefined
  }

  const chartValues = () => {
    const stored = sheet.charts?.[sheet.charts.length - 1]?.range
    const [start, end] = (stored ?? `${addressOf(range.c1, range.r1)}:${addressOf(range.c2, range.r2)}`).split(':')
    const from = parseAddress(start ?? '') ?? { col: range.c1, row: range.r1 }
    const to = parseAddress(end ?? start ?? '') ?? { col: range.c2, row: range.r2 }
    const values: { label: string; value: number }[] = []
    for (let row = Math.min(from.row, to.row); row <= Math.max(from.row, to.row); row++) {
      const raw = shown(from.col, row)
      const numeric = Number(raw)
      if (!Number.isNaN(numeric)) values.push({ label: addressOf(from.col, row), value: numeric })
    }
    return values
  }

  const startSelect = (col: number, row: number, event: MouseEvent) => {
    drag.current = true
    if (event.shiftKey) setSel((current) => ({ ...current, col2: col, row2: row }))
    else setSel({ col, row, col2: col, row2: row })
  }

  const applyFill = (source: Sel, target: Sel) => {
    const from = norm(source)
    const to = norm(target)
    const cells = { ...sheet.cells }
    const height = from.r2 - from.r1 + 1
    const width = from.c2 - from.c1 + 1
    for (let row = to.r1; row <= to.r2; row++) {
      for (let col = to.c1; col <= to.c2; col++) {
        if (col >= from.c1 && col <= from.c2 && row >= from.r1 && row <= from.r2) continue
        const srcCol = from.c1 + ((col - from.c1) % width + width) % width
        const srcRow = from.r1 + ((row - from.r1) % height + height) % height
        const src = sheet.cells[addressOf(srcCol, srcRow)]
        const raw = src?.value ?? ''
        const numeric = Number(raw)
        const down = row - srcRow
        const right = col - srcCol
        let value = raw
        if (raw.startsWith('=')) value = shiftFormula(raw, right, down)
        else if (raw && !Number.isNaN(numeric) && height === 1 && width === 1) value = String(numeric + (down || right))
        cells[addressOf(col, row)] = { ...src, value }
      }
    }
    patchSheet({ cells })
  }

  const makePivot = () => {
    if (range.c2 <= range.c1 || range.r2 <= range.r1) return
    const groups = new Map<string, number>()
    for (let row = range.r1 + 1; row <= range.r2; row++) {
      const key = shown(range.c1, row) || '(vazio)'
      const amount = Number(shown(range.c1 + 1, row))
      groups.set(key, (groups.get(key) ?? 0) + (Number.isNaN(amount) ? 0 : amount))
    }
    const cells: SheetTab['cells'] = {
      A1: { value: shown(range.c1, range.r1) || 'Grupo', style: { bold: true } },
      B1: { value: shown(range.c1 + 1, range.r1) || 'Soma', style: { bold: true } },
    }
    let index = 1
    for (const [key, value] of groups) {
      cells[addressOf(0, index)] = { value: key }
      cells[addressOf(1, index)] = { value: String(value) }
      index += 1
    }
    remember({
      ...book,
      sheets: [...book.sheets, { ...emptyWorkbook().sheets[0], id: newId('s'), name: `Dinamica${book.sheets.length + 1}`, cells }],
      active: book.sheets.length,
    })
  }

  const groups = () => {
    if (tab === 'Início') {
      return [
        { name: 'Área de transferência', body: <>
          <button type="button" onClick={() => {
            const lines: string[] = []
            for (let row = range.r1; row <= range.r2; row++) {
              const cols: string[] = []
              for (let col = range.c1; col <= range.c2; col++) cols.push(sheet.cells[addressOf(col, row)]?.value ?? '')
              lines.push(cols.join('\t'))
            }
            clip.current = lines.join('\n')
          }}>Copiar</button>
          <button type="button" onClick={() => {
            if (!clip.current) return
            const cells = { ...sheet.cells }
            clip.current.split(/\r?\n/).forEach((line, r) => {
              line.split('\t').forEach((value, c) => {
                cells[addressOf(sel.col + c, sel.row + r)] = { value }
              })
            })
            patchSheet({ cells })
          }}>Colar</button>
        </> },
        { name: 'Fonte', body: <>
          <button type="button" className={sheet.cells[address]?.style?.bold ? 'active' : ''} onClick={() => applyStyle({ bold: !sheet.cells[address]?.style?.bold })}>N</button>
          <button type="button" className={sheet.cells[address]?.style?.italic ? 'active' : ''} onClick={() => applyStyle({ italic: !sheet.cells[address]?.style?.italic })}>I</button>
          <button type="button" className={sheet.cells[address]?.style?.underline ? 'active' : ''} onClick={() => applyStyle({ underline: !sheet.cells[address]?.style?.underline })}>S</button>
          <input type="color" aria-label="Cor da fonte" value={sheet.cells[address]?.style?.color ?? '#000000'} onChange={(event) => applyStyle({ color: event.target.value })} />
          <input type="color" aria-label="Cor de preenchimento" value={sheet.cells[address]?.style?.fill ?? '#ffffff'} onChange={(event) => applyStyle({ fill: event.target.value })} />
        </> },
        { name: 'Alinhamento', body: <>
          <button type="button" onClick={() => applyStyle({ align: 'left' })}>Esq</button>
          <button type="button" onClick={() => applyStyle({ align: 'center' })}>Centro</button>
          <button type="button" onClick={() => applyStyle({ align: 'right' })}>Dir</button>
          <button type="button" onClick={() => applyStyle({ border: true })}>Bordas</button>
        </> },
        { name: 'Número', body: <>
          <button type="button" onClick={() => applyStyle({ format: 'number' })}>0,00</button>
          <button type="button" onClick={() => applyStyle({ format: 'percent' })}>%</button>
          <button type="button" onClick={() => applyStyle({ format: 'currency' })}>R$</button>
        </> },
        { name: 'Células', body: <>
          <button type="button" onClick={() => {
            const cells = { ...sheet.cells }
            for (let row = range.r1; row <= range.r2; row++) for (let col = range.c1; col <= range.c2; col++) cells[addressOf(col, row)] = { value: '' }
            patchSheet({ cells })
          }}>Limpar</button>
          <button type="button" onClick={() => {
            const cells: SheetTab['cells'] = {}
            for (const [key, cell] of Object.entries(sheet.cells)) {
              const parsed = parseAddress(key)
              if (!parsed) continue
              const row = parsed.row >= sel.row ? parsed.row + 1 : parsed.row
              cells[addressOf(parsed.col, row)] = { ...cell, value: cell.value.startsWith('=') ? shiftFormula(cell.value, 0, parsed.row >= sel.row ? 1 : 0) : cell.value }
            }
            patchSheet({ cells })
          }}>Inserir linha</button>
          <button type="button" onClick={() => {
            const cells: SheetTab['cells'] = {}
            for (const [key, cell] of Object.entries(sheet.cells)) {
              const parsed = parseAddress(key)
              if (!parsed || parsed.row === sel.row) continue
              const row = parsed.row > sel.row ? parsed.row - 1 : parsed.row
              cells[addressOf(parsed.col, row)] = cell
            }
            patchSheet({ cells })
          }}>Excluir linha</button>
          <button type="button" onClick={() => {
            const cells: SheetTab['cells'] = {}
            for (const [key, cell] of Object.entries(sheet.cells)) {
              const parsed = parseAddress(key)
              if (!parsed) continue
              const col = parsed.col >= sel.col ? parsed.col + 1 : parsed.col
              cells[addressOf(col, parsed.row)] = { ...cell, value: cell.value.startsWith('=') ? shiftFormula(cell.value, parsed.col >= sel.col ? 1 : 0, 0) : cell.value }
            }
            patchSheet({ cells })
          }}>Inserir coluna</button>
          <button type="button" onClick={() => {
            const cells: SheetTab['cells'] = {}
            for (const [key, cell] of Object.entries(sheet.cells)) {
              const parsed = parseAddress(key)
              if (!parsed || parsed.col === sel.col) continue
              const col = parsed.col > sel.col ? parsed.col - 1 : parsed.col
              cells[addressOf(col, parsed.row)] = cell
            }
            patchSheet({ cells })
          }}>Excluir coluna</button>
          <button type="button" onClick={() => {
            const end = addressOf(range.c2, range.r2)
            patchSheet({ merges: [...sheet.merges.filter((item) => !item.startsWith(`${address}:`)), `${address}:${end}`] })
          }}>Mesclar</button>
        </> },
        { name: 'Edição', body: <>
          <button type="button" onClick={() => {
            const source = sheet.cells[addressOf(sel.col, sel.row - 1)]?.value ?? ''
            commit(shiftFormula(source, 0, 1))
          }}>Preencher abaixo</button>
          <button type="button" onClick={() => {
            const source = sheet.cells[addressOf(sel.col - 1, sel.row)]?.value ?? ''
            commit(shiftFormula(source, 1, 0))
          }}>Preencher à direita</button>
          <button type="button" onClick={() => setDialog('find')}>Localizar</button>
        </> },
      ]
    }
    if (tab === 'Fórmulas') {
      return [
        { name: 'Biblioteca', body: <>
          <button type="button" onClick={() => commit(`=SUM(${addressOf(range.c1, range.r1)}:${addressOf(range.c2, range.r2)})`)}>Soma</button>
          <button type="button" onClick={() => commit(`=AVERAGE(${addressOf(range.c1, range.r1)}:${addressOf(range.c2, range.r2)})`)}>Média</button>
          <button type="button" onClick={() => commit('=IF(A1>0,"sim","nao")')}>SE</button>
          <button type="button" onClick={() => commit('=VLOOKUP(A1,A1:C10,2,FALSE)')}>PROCV</button>
        </> },
        { name: 'Nomes', body: <>
          <input value={nameDraft} onChange={(event) => setNameDraft(event.target.value.toUpperCase())} placeholder="NOME" />
          <button type="button" onClick={() => { if (nameDraft) remember({ ...book, names: { ...book.names, [nameDraft]: address } }) }}>Definir</button>
        </> },
        { name: 'Cálculo', body: <span>{shown(sel.col, sel.row)}</span> },
      ]
    }
    if (tab === 'Dados') {
      return [
        { name: 'Classificar', body: <button type="button" onClick={() => {
          const rows = Array.from({ length: ROWS }, (_, row) => ({ row, value: sheet.cells[addressOf(sel.col, row)]?.value ?? '' }))
          const filled = rows.filter((item) => item.value).sort((a, b) => a.value.localeCompare(b.value, 'pt-BR', { numeric: true }))
          const cells = { ...sheet.cells }
          filled.forEach((item, index) => { cells[addressOf(sel.col, index)] = { ...(cells[addressOf(sel.col, index)] ?? { value: '' }), value: item.value } })
          patchSheet({ cells })
        }}>A a Z</button> },
        { name: 'Filtro', body: <input value={sheet.filter} onChange={(event) => patchSheet({ filter: event.target.value }, false)} placeholder="Filtrar" /> },
        { name: 'Duplicatas', body: <button type="button" onClick={() => {
          const seen = new Set<string>()
          const cells = { ...sheet.cells }
          for (let row = 0; row < ROWS; row++) {
            const key = addressOf(sel.col, row)
            const value = cells[key]?.value ?? ''
            if (value && seen.has(value)) cells[key] = { value: '' }
            if (value) seen.add(value)
          }
          patchSheet({ cells })
        }}>Remover duplicatas</button> },
        { name: 'Validação', body: <button type="button" onClick={() => {
          const list = window.prompt('Lista de valores separados por vírgula', sheet.lists?.[address] ?? '')
          if (list == null) return
          patchSheet({ lists: { ...sheet.lists, [address]: list } })
        }}>Lista</button> },
        { name: 'Tabela dinâmica', body: <button type="button" onClick={makePivot}>Criar</button> },
      ]
    }
    if (tab === 'Inserir') {
      return [
        { name: 'Planilhas', body: <>
          <button type="button" onClick={() => remember({ ...book, sheets: [...book.sheets, { ...emptyWorkbook().sheets[0], id: newId('s'), name: `Planilha${book.sheets.length + 1}` }], active: book.sheets.length })}>Nova planilha</button>
          <button type="button" onClick={() => {
            const copy = { ...cloneBook({ ...book, sheets: [sheet] }).sheets[0], id: newId('s'), name: `${sheet.name} (2)` }
            remember({ ...book, sheets: [...book.sheets, copy], active: book.sheets.length })
          }}>Duplicar</button>
        </> },
        { name: 'Gráfico', body: <button type="button" onClick={() => {
          patchSheet({ charts: [...(sheet.charts ?? []), { id: newId('ch'), range: `${addressOf(range.c1, range.r1)}:${addressOf(range.c2, range.r2)}`, title: 'Gráfico' }] })
          setChartOpen(true)
          setDialog('chart')
        }}>Colunas</button> },
        { name: 'Células', body: <button type="button" onClick={() => patchSheet({ merges: [...sheet.merges, `${address}:${addressOf(Math.min(COLS - 1, sel.col + 1), sel.row)}`] })}>Mesclar à direita</button> },
      ]
    }
    if (tab === 'Layout') {
      return [
        { name: 'Painéis', body: <>
          <button type="button" onClick={() => patchSheet({ frozenRows: sheet.frozenRows ? 0 : 1 })}>Congelar primeira linha</button>
          <button type="button" onClick={() => patchSheet({ frozenCols: sheet.frozenCols ? 0 : 1 })}>Congelar primeira coluna</button>
          <button type="button" onClick={() => setDialog('print')}>Visualizar impressão</button>
          <button type="button" onClick={() => patchSheet({ hiddenRows: sheet.hiddenRows.includes(sel.row) ? sheet.hiddenRows.filter((row) => row !== sel.row) : [...sheet.hiddenRows, sel.row] })}>Ocultar linha</button>
          <button type="button" onClick={() => patchSheet({ hiddenCols: sheet.hiddenCols.includes(sel.col) ? sheet.hiddenCols.filter((col) => col !== sel.col) : [...sheet.hiddenCols, sel.col] })}>Ocultar coluna</button>
        </> },
        { name: 'Tamanho', body: <>
          <button type="button" onClick={() => patchSheet({ colWidths: { ...sheet.colWidths, [columnName(sel.col)]: (sheet.colWidths[columnName(sel.col)] ?? 72) + 16 } })}>Alargar coluna</button>
          <button type="button" onClick={() => patchSheet({ rowHeights: { ...sheet.rowHeights, [String(sel.row)]: (sheet.rowHeights[String(sel.row)] ?? 20) + 8 } })}>Aumentar linha</button>
        </> },
      ]
    }
    if (tab === 'Revisão') {
      return [
        { name: 'Comentários', body: <button type="button" onClick={() => remember({ ...book, comments: [...book.comments, { id: address, sheetId: sheet.id, address, text: window.prompt('Comentário') ?? '', author: 'Você' }] })}>Comentar</button> },
        { name: 'Formatação condicional', body: <button type="button" onClick={() => {
          const value = window.prompt('Destacar valores maiores que', '0')
          if (value == null) return
          patchSheet({ rules: [...(sheet.rules ?? []), { id: newId('r'), address: '*', op: '>', value, fill: '#f8d7a8' }] })
        }}>Maior que</button> },
      ]
    }
    return [{ name: 'Mostrar', body: <>
      <button type="button" onClick={() => setZoom(100)}>100%</button>
      <button type="button" onClick={() => setChartOpen((value) => !value)}>Gráfico</button>
      <span>{addressOf(range.c1, range.r1)}:{addressOf(range.c2, range.r2)}</span>
    </> }]
  }

  const maxChart = Math.max(1, ...chartValues().map((item) => Math.abs(item.value)))

  return (
    <>
      <OfficeChrome
        theme={theme}
        onTheme={setTheme}
        tabs={TABS}
        tab={tab}
        onTab={setTab}
        groups={groups()}
        status={<><span>{addressOf(range.c1, range.r1)}:{addressOf(range.c2, range.r2)}</span><span>{dirty ? 'Alterado' : 'Salvo'}</span><span>{book.comments.filter((item) => item.address === address).map((item) => item.text).join(' ')}</span></>}
        onNew={() => { setBook(emptyWorkbook()); setFileId(''); setDirty(false) }}
        onOpen={() => setDialog('open')}
        onSave={() => void save()}
        onSaveAs={() => setDialog('save')}
        onPrint={() => setDialog('print')}
        onExport={() => downloadBlob('pasta.xlsx', workbookToXlsx(book))}
        onUndo={undo}
        onRedo={redo}
        zoom={zoom}
        onZoom={setZoom}
      >
        <div className="formula-bar">
          <strong className="formula-name">{address}</strong>
          <span className="formula-fx">fx</span>
          <input value={draft ?? ''} onChange={(event) => setDraft(event.target.value)} onBlur={(event) => commit(event.currentTarget.value)} onKeyDown={(event) => { if (event.key === 'Enter') commit(event.currentTarget.value) }} />
        </div>
        <div className="sheet-wrap" style={{ zoom: zoom / 100 }} onMouseUp={() => {
          if (fillFrom.current) applyFill(fillFrom.current, sel)
          fillFrom.current = null
          drag.current = false
        }} onMouseLeave={() => { drag.current = false }}>
          {(chartOpen || dialog === 'chart') && chartValues().length > 0 && (
            <div className="sheet-chart">
              <strong>Gráfico da seleção</strong>
              <svg viewBox={`0 0 ${Math.max(240, chartValues().length * 36)} 140`} role="img" aria-label="Gráfico de colunas">
                {chartValues().map((item, index) => {
                  const h = Math.max(2, (Math.abs(item.value) / maxChart) * 100)
                  return (
                    <g key={item.label}>
                      <rect x={12 + index * 34} y={110 - h} width={22} height={h} fill="#2e75b6" />
                      <text x={12 + index * 34} y={128} fontSize="9">{item.label}</text>
                    </g>
                  )
                })}
              </svg>
            </div>
          )}
          <table className="sheet-grid">
            <thead>
              <tr>
                <th className="sheet-corner" />
                {Array.from({ length: COLS }, (_, col) => sheet.hiddenCols.includes(col) ? null : (
                  <th
                    key={col}
                    style={{ width: sheet.colWidths[columnName(col)] ?? 72, minWidth: sheet.colWidths[columnName(col)] ?? 72 }}
                    onClick={() => setSel({ col, row: 0, col2: col, row2: ROWS - 1 })}
                  >
                    {columnName(col)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: ROWS }, (_, row) => (
                <tr key={row} style={{ display: sheet.hiddenRows.includes(row) || (sheet.filter && !Array.from({ length: COLS }, (_, col) => shown(col, row)).join(' ').toLowerCase().includes(sheet.filter.toLowerCase())) ? 'none' : undefined, position: sheet.frozenRows && row < sheet.frozenRows ? 'sticky' : undefined, top: sheet.frozenRows && row < sheet.frozenRows ? 20 : undefined, height: sheet.rowHeights[String(row)] ?? 20 }}>
                  <th className="sheet-rowhead" onClick={() => setSel({ col: 0, row, col2: COLS - 1, row2: row })}>{row + 1}</th>
                  {Array.from({ length: COLS }, (_, col) => {
                    if (sheet.hiddenCols.includes(col) || covered(col, row)) return null
                    const key = addressOf(col, row)
                    const active = sel.col === col && sel.row === row
                    const selected = col >= range.c1 && col <= range.c2 && row >= range.r1 && row <= range.r2
                    const style = sheet.cells[key]?.style
                    const span = mergeSpan(col, row)
                    const css: CSSProperties = {
                      fontWeight: style?.bold ? 700 : 400,
                      fontStyle: style?.italic ? 'italic' : 'normal',
                      textDecoration: style?.underline ? 'underline' : 'none',
                      textAlign: style?.align ?? 'left',
                      color: style?.color,
                      background: ruleFill(col, row) ?? style?.fill,
                      width: sheet.colWidths[columnName(col)] ?? 72,
                      border: style?.border ? '1px solid #333' : undefined,
                    }
                    return (
                      <td
                        key={key}
                        className={`${active ? 'active' : ''} ${selected ? 'selected' : ''}`}
                        colSpan={span.colSpan}
                        rowSpan={span.rowSpan}
                        style={css}
                        onMouseDown={(event) => startSelect(col, row, event)}
                        onMouseEnter={() => { if (drag.current || fillFrom.current) setSel((current) => ({ ...current, col2: col, row2: row })) }}
                      >
                        {col === range.c2 && row === range.r2 && (
                          <span
                            className="sheet-fill"
                            onMouseDown={(event) => {
                              event.stopPropagation()
                              fillFrom.current = { ...sel }
                            }}
                          />
                        )}
                        {active ? <input value={draft ?? ''} onChange={(event) => setDraft(event.target.value)} onBlur={(event) => commit(event.currentTarget.value)} onKeyDown={(event) => {
                          const next = event.currentTarget.value
                          if (event.key === 'Enter') { commit(next); setSel({ col, row: Math.min(ROWS - 1, row + 1), col2: col, row2: Math.min(ROWS - 1, row + 1) }) }
                          if (event.key === 'Tab') { event.preventDefault(); commit(next); setSel({ col: Math.min(COLS - 1, col + 1), row, col2: Math.min(COLS - 1, col + 1), row2: row }) }
                          if (event.key === 'ArrowDown') { commit(next); setSel({ col, row: Math.min(ROWS - 1, row + 1), col2: col, row2: Math.min(ROWS - 1, row + 1) }) }
                          if (event.key === 'ArrowUp') { commit(next); setSel({ col, row: Math.max(0, row - 1), col2: col, row2: Math.max(0, row - 1) }) }
                          if (event.key === 'ArrowRight' && event.currentTarget.selectionStart === next.length) { commit(next); setSel({ col: Math.min(COLS - 1, col + 1), row, col2: Math.min(COLS - 1, col + 1), row2: row }) }
                          if (event.key === 'ArrowLeft' && event.currentTarget.selectionStart === 0) { commit(next); setSel({ col: Math.max(0, col - 1), row, col2: Math.max(0, col - 1), row2: row }) }
                        }} /> : displayOf(col, row)}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="sheet-tabs">
          {book.sheets.map((item, index) => (
            <button
              key={item.id}
              type="button"
              className={index === book.active ? 'active' : ''}
              onClick={() => setBook({ ...book, active: index })}
              onDoubleClick={() => {
                const name = window.prompt('Nome da planilha', item.name)
                if (!name) return
                remember({ ...book, sheets: book.sheets.map((sheetItem, i) => i === index ? { ...sheetItem, name } : sheetItem) })
              }}
              onContextMenu={(event) => {
                event.preventDefault()
                if (book.sheets.length < 2) return
                if (!window.confirm(`Excluir ${item.name}?`)) return
                remember({ ...book, sheets: book.sheets.filter((_, i) => i !== index), active: Math.max(0, book.active - (index <= book.active ? 1 : 0)) })
              }}
            >
              {item.name}
            </button>
          ))}
        </div>
      </OfficeChrome>
      {dialog === 'open' && <FileDialog title="Abrir" mode="open" initialName="" accept={(node) => /\.(xlsx|csv)$/i.test(node.name) || node.mime.includes('planilha')} onClose={() => setDialog(null)} onConfirm={(_f, _n, node) => { if (node) void load(node.id); setDialog(null) }} />}
      {dialog === 'save' && <FileDialog title="Salvar como" mode="save" initialName="Pasta.xlsx" accept={() => false} onClose={() => setDialog(null)} onConfirm={(folderId, name) => { void save(name, folderId); setDialog(null) }} />}
      {dialog === 'print' && (
        <div className="office-dialog"><div className="office-dialog-card sheet-print">
          <strong>Visualização de impressão</strong>
          <table>
            <tbody>
              {Array.from({ length: Math.min(ROWS, 40) }, (_, row) => (
                <tr key={row}>
                  {Array.from({ length: Math.min(COLS, 8) }, (_, col) => <td key={col}>{displayOf(col, row)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" onClick={() => window.print()}>Imprimir</button>
          <button type="button" onClick={() => setDialog(null)}>Fechar</button>
        </div></div>
      )}
      {dialog === 'find' && (
        <div className="office-dialog"><div className="office-dialog-card">
          <input value={find} onChange={(event) => setFind(event.target.value)} placeholder="Localizar" />
          <input value={replace} onChange={(event) => setReplace(event.target.value)} placeholder="Substituir" />
          <button type="button" onClick={() => {
            for (let row = 0; row < ROWS; row++) {
              for (let col = 0; col < COLS; col++) {
                if ((sheet.cells[addressOf(col, row)]?.value ?? '').toLowerCase().includes(find.toLowerCase())) {
                  setSel({ col, row, col2: col, row2: row })
                  setDialog(null)
                  return
                }
              }
            }
          }}>Localizar</button>
          <button type="button" onClick={() => {
            const cells = { ...sheet.cells }
            for (const [key, cell] of Object.entries(cells)) {
              if (cell.value.toLowerCase().includes(find.toLowerCase())) cells[key] = { ...cell, value: cell.value.replaceAll(find, replace) }
            }
            patchSheet({ cells })
            setDialog(null)
          }}>Substituir tudo</button>
          <button type="button" onClick={() => setDialog(null)}>Fechar</button>
        </div></div>
      )}
    </>
  )
}
