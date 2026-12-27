export type OfficeKind = 'redator' | 'planilha' | 'apresentacao' | 'caderno' | 'tabelas'

export interface TextRun {
  text: string
  bold?: boolean
  italic?: boolean
  underline?: boolean
  strike?: boolean
  superscript?: boolean
  subscript?: boolean
  color?: string
  highlight?: string
  font?: string
  size?: number
  link?: string
}

export interface DocBlock {
  id: string
  type: 'paragraph' | 'heading' | 'list' | 'table' | 'image' | 'pagebreak' | 'footnote'
  level?: 1 | 2 | 3
  align?: 'left' | 'center' | 'right' | 'justify'
  list?: 'bullet' | 'number'
  indent?: number
  runs: TextRun[]
  table?: string[][]
  src?: string
  alt?: string
  spacing?: number
}

export interface DocComment {
  id: string
  author: string
  text: string
  createdAt: number
  blockId: string
}

export interface WriterDoc {
  kind: 'redator'
  title: string
  blocks: DocBlock[]
  header: string
  footer: string
  pageNumbers: boolean
  marginMm: number
  orientation: 'portrait' | 'landscape'
  paper: 'A4' | 'Letter'
  columns: 1 | 2
  watermark: string
  comments: DocComment[]
  trackChanges: boolean
  language: string
  footnotes: { id: string; text: string }[]
  revisions: { id: string; author: string; text: string; createdAt: number }[]
}

export interface CellStyle {
  bold?: boolean
  italic?: boolean
  underline?: boolean
  align?: 'left' | 'center' | 'right'
  color?: string
  fill?: string
  format?: 'general' | 'number' | 'currency' | 'percent' | 'date'
  border?: boolean
}

export interface SheetCell {
  value: string
  style?: CellStyle
}

export interface SheetTab {
  id: string
  name: string
  cells: Record<string, SheetCell>
  colWidths: Record<string, number>
  rowHeights: Record<string, number>
  frozenRows: number
  frozenCols: number
  hiddenRows: number[]
  hiddenCols: number[]
  merges: string[]
  filter: string
  charts?: { id: string; range: string; title: string }[]
  rules?: { id: string; address: string; op: '>' | '<' | '='; value: string; fill: string }[]
  lists?: Record<string, string>
}

export interface Workbook {
  kind: 'planilha'
  title: string
  sheets: SheetTab[]
  active: number
  names: Record<string, string>
  comments: { id: string; sheetId: string; address: string; text: string; author: string }[]
}

export interface SlideObject {
  id: string
  type: 'text' | 'shape' | 'image' | 'table' | 'chart'
  x: number
  y: number
  w: number
  h: number
  text: string
  fill: string
  color: string
  fontSize: number
  bold?: boolean
  shape?: 'rect' | 'ellipse' | 'triangle'
  src?: string
  rotate?: number
  table?: string[][]
  chart?: number[]
}

export interface Slide {
  id: string
  title: string
  background: string
  notes: string
  transition: 'none' | 'fade' | 'push'
  objects: SlideObject[]
}

export interface Deck {
  kind: 'apresentacao'
  title: string
  slides: Slide[]
  theme: 'azul' | 'claro' | 'escuro'
}

export interface NotePage {
  id: string
  title: string
  body: string
  tasks: { id: string; text: string; done: boolean }[]
  images: string[]
  category: string
  attachments: { id: string; name: string; data: string }[]
}

export interface NoteSection {
  id: string
  name: string
  pages: NotePage[]
}

export interface Notebook {
  kind: 'caderno'
  title: string
  sections: NoteSection[]
}

export interface DbField {
  id: string
  name: string
  type: 'text' | 'number' | 'date' | 'boolean'
  required: boolean
  primary: boolean
}

export interface DbTable {
  id: string
  name: string
  fields: DbField[]
  rows: Record<string, string>[]
}

export interface DatabaseDoc {
  kind: 'tabelas'
  title: string
  tables: DbTable[]
  relations: { id: string; fromTable: string; fromField: string; toTable: string; toField: string }[]
}

export type OfficeDoc = WriterDoc | Workbook | Deck | Notebook | DatabaseDoc

export function newId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`
}

export function emptyWriter(title = 'Documento'): WriterDoc {
  return {
    kind: 'redator',
    title,
    blocks: [{ id: newId('b'), type: 'paragraph', align: 'left', runs: [{ text: '', font: 'Calibri', size: 12 }] }],
    header: '',
    footer: '',
    pageNumbers: false,
    marginMm: 25,
    orientation: 'portrait',
    paper: 'A4',
    columns: 1,
    watermark: '',
    comments: [],
    trackChanges: false,
    language: 'pt-BR',
    footnotes: [],
    revisions: [],
  }
}

export function emptyWorkbook(title = 'Pasta'): Workbook {
  return {
    kind: 'planilha',
    title,
    active: 0,
    names: {},
    comments: [],
    sheets: [
      {
        id: newId('s'),
        name: 'Planilha1',
        cells: {},
        colWidths: {},
        rowHeights: {},
        frozenRows: 0,
        frozenCols: 0,
        hiddenRows: [],
        hiddenCols: [],
        merges: [],
        filter: '',
      },
    ],
  }
}

export function emptyDeck(title = 'Apresentação'): Deck {
  return {
    kind: 'apresentacao',
    title,
    theme: 'azul',
    slides: [
      {
        id: newId('sl'),
        title: 'Título',
        background: '#1f4e79',
        notes: '',
        transition: 'none',
        objects: [
          {
            id: newId('o'),
            type: 'text',
            x: 60,
            y: 160,
            w: 840,
            h: 80,
            text: 'Título da apresentação',
            fill: 'transparent',
            color: '#ffffff',
            fontSize: 36,
            bold: true,
          },
        ],
      },
    ],
  }
}

export function emptyNotebook(title = 'Caderno'): Notebook {
  return {
    kind: 'caderno',
    title,
    sections: [
      {
        id: newId('sec'),
        name: 'Geral',
        pages: [{ id: newId('p'), title: 'Primeira página', body: '', tasks: [], images: [], category: '', attachments: [] }],
      },
    ],
  }
}

export function emptyDatabase(title = 'Banco'): DatabaseDoc {
  return {
    kind: 'tabelas',
    title,
    relations: [],
    tables: [
      {
        id: newId('t'),
        name: 'Tabela1',
        fields: [
          { id: newId('f'), name: 'ID', type: 'number', required: true, primary: true },
          { id: newId('f'), name: 'Nome', type: 'text', required: true, primary: false },
        ],
        rows: [],
      },
    ],
  }
}

export function plainText(doc: WriterDoc): string {
  return doc.blocks
    .map((block) => {
      if (block.type === 'table') return (block.table ?? []).map((row) => row.join('\t')).join('\n')
      if (block.type === 'image') return block.alt ?? ''
      return block.runs.map((run) => run.text).join('')
    })
    .join('\n')
}

export function wordCount(doc: WriterDoc): { words: number; chars: number } {
  const text = plainText(doc).trim()
  return { words: text ? text.split(/\s+/).length : 0, chars: plainText(doc).length }
}
