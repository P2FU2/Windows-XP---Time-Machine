export type CellValue = string | number | boolean | null

export interface FormulaError {
  error: string
}

export type FormulaResult = CellValue | FormulaError

export function isFormulaError(value: FormulaResult): value is FormulaError {
  return typeof value === 'object' && value !== null && 'error' in value
}

export function columnName(index: number): string {
  let n = index + 1
  let name = ''
  while (n > 0) {
    const rem = (n - 1) % 26
    name = String.fromCharCode(65 + rem) + name
    n = Math.floor((n - 1) / 26)
  }
  return name
}

export function parseAddress(address: string): { col: number; row: number } | null {
  const match = /^\$?([A-Za-z]+)\$?(\d+)$/.exec(address.trim())
  if (!match) return null
  let col = 0
  for (const char of match[1].toUpperCase()) col = col * 26 + (char.charCodeAt(0) - 64)
  return { col: col - 1, row: Number(match[2]) - 1 }
}

export function addressOf(col: number, row: number): string {
  return `${columnName(col)}${row + 1}`
}

type Token =
  | { kind: 'num'; value: number }
  | { kind: 'str'; value: string }
  | { kind: 'id'; value: string }
  | { kind: 'op'; value: string }

function tokenize(input: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  while (i < input.length) {
    const char = input[i]
    if (char === ' ' || char === '\t') {
      i += 1
      continue
    }
    if (char === '"') {
      let value = ''
      i += 1
      while (i < input.length && input[i] !== '"') {
        value += input[i]
        i += 1
      }
      i += 1
      tokens.push({ kind: 'str', value })
      continue
    }
    if (/[0-9.]/.test(char)) {
      let raw = ''
      while (i < input.length && /[0-9.]/.test(input[i])) {
        raw += input[i]
        i += 1
      }
      tokens.push({ kind: 'num', value: Number(raw) })
      continue
    }
    if (/[A-Za-zÀ-ÿ_$]/.test(char)) {
      let raw = ''
      while (i < input.length && /[A-Za-zÀ-ÿ0-9_$.]/.test(input[i])) {
        raw += input[i]
        i += 1
      }
      tokens.push({ kind: 'id', value: raw })
      continue
    }
    if ('+-*/^&=<>(),:!'.includes(char)) {
      const two = input.slice(i, i + 2)
      if (two === '<=' || two === '>=' || two === '<>') {
        tokens.push({ kind: 'op', value: two })
        i += 2
        continue
      }
      tokens.push({ kind: 'op', value: char })
      i += 1
      continue
    }
    throw new Error('#NAME?')
  }
  return tokens
}

export interface SheetLookup {
  get(address: string): string
  names?: Record<string, string>
}

class Parser {
  private index = 0
  private tokens: Token[]
  private lookup: SheetLookup
  private stack: Set<string>
  constructor(tokens: Token[], lookup: SheetLookup, stack: Set<string>) {
    this.tokens = tokens
    this.lookup = lookup
    this.stack = stack
  }

  parse(): FormulaResult {
    const value = this.compare()
    if (this.index < this.tokens.length) throw new Error('#VALUE!')
    return value
  }

  private peek(): Token | undefined {
    return this.tokens[this.index]
  }

  private take(): Token {
    const token = this.tokens[this.index]
    this.index += 1
    if (!token) throw new Error('#VALUE!')
    return token
  }

  private compare(): FormulaResult {
    let left = this.concat()
    while (this.peek()?.kind === 'op' && ['=', '<>', '<', '>', '<=', '>='].includes(String(this.peek()!.value))) {
      const op = String(this.take().value)
      const right = this.concat()
      const a = scalar(left)
      const b = scalar(right)
      if (op === '=') left = a === b
      else if (op === '<>') left = a !== b
      else if (op === '<') left = Number(a) < Number(b)
      else if (op === '>') left = Number(a) > Number(b)
      else if (op === '<=') left = Number(a) <= Number(b)
      else left = Number(a) >= Number(b)
    }
    return left
  }

  private concat(): FormulaResult {
    let left = this.add()
    while (this.peek()?.kind === 'op' && this.peek()?.value === '&') {
      this.take()
      left = `${textOf(left)}${textOf(this.add())}`
    }
    return left
  }

  private add(): FormulaResult {
    let left = this.mul()
    while (this.peek()?.kind === 'op' && (this.peek()?.value === '+' || this.peek()?.value === '-')) {
      const op = this.take().value
      const right = this.mul()
      left = op === '+' ? num(left) + num(right) : num(left) - num(right)
    }
    return left
  }

  private mul(): FormulaResult {
    let left = this.power()
    while (this.peek()?.kind === 'op' && (this.peek()?.value === '*' || this.peek()?.value === '/')) {
      const op = this.take().value
      const right = this.power()
      if (op === '/') {
        if (num(right) === 0) throw new Error('#DIV/0!')
        left = num(left) / num(right)
      } else left = num(left) * num(right)
    }
    return left
  }

  private power(): FormulaResult {
    let left = this.unary()
    while (this.peek()?.kind === 'op' && this.peek()?.value === '^') {
      this.take()
      left = num(left) ** num(this.unary())
    }
    return left
  }

  private unary(): FormulaResult {
    if (this.peek()?.kind === 'op' && this.peek()?.value === '-') {
      this.take()
      return -num(this.unary())
    }
    if (this.peek()?.kind === 'op' && this.peek()?.value === '+') {
      this.take()
      return this.unary()
    }
    return this.primary()
  }

  private primary(): FormulaResult {
    const token = this.take()
    if (token.kind === 'num') return token.value
    if (token.kind === 'str') return token.value
    if (token.kind === 'op' && token.value === '(') {
      const value = this.compare()
      const close = this.take()
      if (close.value !== ')') throw new Error('#VALUE!')
      return value
    }
    if (token.kind === 'id') {
      if (this.peek()?.kind === 'op' && this.peek()?.value === '(') {
        this.take()
        const args: FormulaResult[][] = []
        if (!(this.peek()?.kind === 'op' && this.peek()?.value === ')')) {
          args.push(this.argument())
          while (this.peek()?.kind === 'op' && this.peek()?.value === ',') {
            this.take()
            args.push(this.argument())
          }
        }
        const close = this.take()
        if (close.value !== ')') throw new Error('#VALUE!')
        return callFunction(String(token.value).toUpperCase(), args)
      }
      const startRef = this.qualify(String(token.value))
      if (this.peek()?.kind === 'op' && this.peek()?.value === ':') {
        this.take()
        const end = this.take()
        if (end.kind !== 'id') throw new Error('#REF!')
        return rangeValues(startRef, this.qualify(String(end.value), startRef), this.lookup, this.stack).flat() as unknown as FormulaResult
      }
      const named = this.lookup.names?.[String(token.value).toUpperCase()]
      return evaluateCell(named ?? startRef, this.lookup, this.stack, Boolean(named) || Boolean(parseAddress(cellPart(startRef))))
    }
    throw new Error('#VALUE!')
  }

  private argument(): FormulaResult[] {
    if (this.peek()?.kind === 'id') {
      const start = this.peek() as Token
      const after = this.tokens[this.index + 1]
      const rangeAt = after?.kind === 'op' && after.value === '!' ? this.tokens[this.index + 3] : after
      if (rangeAt?.kind === 'op' && rangeAt.value === ':') {
        this.take()
        const startRef = this.qualify(String(start.value))
        this.take()
        const end = this.take()
        if (end.kind !== 'id') throw new Error('#REF!')
        return rangeValues(startRef, this.qualify(String(end.value), startRef), this.lookup, this.stack)
      }
    }
    return [this.compare()]
  }

  private qualify(name: string, fallback = ''): string {
    if (this.peek()?.kind === 'op' && this.peek()?.value === '!') {
      this.take()
      const cell = this.take()
      if (cell.kind !== 'id') throw new Error('#REF!')
      return `${name}!${cell.value}`
    }
    const sheet = fallback.includes('!') ? fallback.slice(0, fallback.indexOf('!')) : ''
    return sheet && parseAddress(name) ? `${sheet}!${name}` : name
  }
}

export type RangeValues = FormulaResult[] & { width?: number; height?: number }

function cellPart(address: string): string {
  const bang = address.lastIndexOf('!')
  return bang >= 0 ? address.slice(bang + 1) : address
}

function sheetPart(address: string): string {
  const bang = address.lastIndexOf('!')
  return bang >= 0 ? address.slice(0, bang) : ''
}

function rangeValues(start: string, end: string, lookup: SheetLookup, stack: Set<string>): RangeValues {
  const a = parseAddress(cellPart(start))
  const b = parseAddress(cellPart(end))
  if (!a || !b) throw new Error('#REF!')
  const sheet = sheetPart(start) || sheetPart(end)
  const values: RangeValues = []
  for (let row = Math.min(a.row, b.row); row <= Math.max(a.row, b.row); row++) {
    for (let col = Math.min(a.col, b.col); col <= Math.max(a.col, b.col); col++) {
      const cell = addressOf(col, row)
      values.push(evaluateCell(sheet ? `${sheet}!${cell}` : cell, lookup, stack, true))
    }
  }
  values.width = Math.abs(b.col - a.col) + 1
  values.height = Math.abs(b.row - a.row) + 1
  return values
}

function num(value: FormulaResult): number {
  if (isFormulaError(value)) throw new Error(value.error)
  if (typeof value === 'number') return value
  if (typeof value === 'boolean') return value ? 1 : 0
  if (value == null || value === '') return 0
  const parsed = Number(String(value).replace(',', '.'))
  if (!Number.isFinite(parsed)) throw new Error('#VALUE!')
  return parsed
}

function textOf(value: FormulaResult): string {
  if (isFormulaError(value)) throw new Error(value.error)
  if (value == null) return ''
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE'
  return String(value)
}

function scalar(value: FormulaResult): string | number | boolean {
  if (isFormulaError(value)) throw new Error(value.error)
  if (value == null) return ''
  return value
}

function flat(args: FormulaResult[][]): FormulaResult[] {
  return args.flat()
}

function numbers(args: FormulaResult[][]): number[] {
  return flat(args)
    .filter((value) => value !== '' && value != null && !isFormulaError(value))
    .map((value) => num(value))
}

const PT_NAMES: Record<string, string> = {
  SOMA: 'SUM',
  MÉDIA: 'AVERAGE',
  MEDIA: 'AVERAGE',
  MÍNIMO: 'MIN',
  MINIMO: 'MIN',
  MÁXIMO: 'MAX',
  MAXIMO: 'MAX',
  'CONT.NÚM': 'COUNT',
  'CONT.NUM': 'COUNT',
  CONTAR: 'COUNTA',
  ARRED: 'ROUND',
  SE: 'IF',
  E: 'AND',
  OU: 'OR',
  NÃO: 'NOT',
  NAO: 'NOT',
  CONCATENAR: 'CONCATENATE',
  ESQUERDA: 'LEFT',
  DIREITA: 'RIGHT',
  'EXT.TEXTO': 'MID',
  'NÚM.CARACT': 'LEN',
  'NUM.CARACT': 'LEN',
  ARRUMAR: 'TRIM',
  MAIÚSCULA: 'UPPER',
  MAIUSCULA: 'UPPER',
  MINÚSCULA: 'LOWER',
  MINUSCULA: 'LOWER',
  VALOR: 'VALUE',
  HOJE: 'TODAY',
  AGORA: 'NOW',
  ANO: 'YEAR',
  MÊS: 'MONTH',
  MES: 'MONTH',
  DIA: 'DAY',
  PGTO: 'PMT',
  PROCV: 'VLOOKUP',
  PROCH: 'HLOOKUP',
  SEERRO: 'IFERROR',
  MED: 'MEDIAN',
  DESVPAD: 'STDEV',
  'CONT.SE': 'COUNTIF',
  SOMASE: 'SUMIF',
  ÍNDICE: 'INDEX',
  INDICE: 'INDEX',
  CORRESP: 'MATCH',
  VF: 'FV',
  VP: 'PV',
  DATA: 'DATE',
  MULT: 'PRODUCT',
  SOMARPRODUTO: 'SUMPRODUCT',
}

function callFunction(rawName: string, args: FormulaResult[][]): FormulaResult {
  const name = PT_NAMES[rawName.toUpperCase()] ?? rawName.toUpperCase()
  const values = flat(args)
  if (name === 'SUM') return numbers(args).reduce((sum, value) => sum + value, 0)
  if (name === 'AVERAGE') {
    const list = numbers(args)
    if (!list.length) throw new Error('#DIV/0!')
    return list.reduce((sum, value) => sum + value, 0) / list.length
  }
  if (name === 'MIN') return Math.min(...numbers(args))
  if (name === 'MAX') return Math.max(...numbers(args))
  if (name === 'COUNT') return numbers(args).length
  if (name === 'COUNTA') return values.filter((value) => value !== '' && value != null).length
  if (name === 'ROUND') return Math.round(num(values[0]) * 10 ** num(values[1] ?? 0)) / 10 ** num(values[1] ?? 0)
  if (name === 'ABS') return Math.abs(num(values[0]))
  if (name === 'INT') return Math.trunc(num(values[0]))
  if (name === 'SQRT') return Math.sqrt(num(values[0]))
  if (name === 'POWER') return num(values[0]) ** num(values[1])
  if (name === 'MOD') return num(values[0]) % num(values[1])
  if (name === 'IF') return truthy(values[0]) ? (values[1] ?? true) : (values[2] ?? false)
  if (name === 'AND') return values.every(truthy)
  if (name === 'OR') return values.some(truthy)
  if (name === 'NOT') return !truthy(values[0])
  if (name === 'CONCAT' || name === 'CONCATENATE') return values.map(textOf).join('')
  if (name === 'LEFT') return textOf(values[0]).slice(0, num(values[1] ?? 1))
  if (name === 'RIGHT') {
    const text = textOf(values[0])
    return text.slice(Math.max(0, text.length - num(values[1] ?? 1)))
  }
  if (name === 'MID') return textOf(values[0]).slice(num(values[1]) - 1, num(values[1]) - 1 + num(values[2]))
  if (name === 'LEN') return textOf(values[0]).length
  if (name === 'TRIM') return textOf(values[0]).trim().replace(/\s+/g, ' ')
  if (name === 'UPPER') return textOf(values[0]).toUpperCase()
  if (name === 'LOWER') return textOf(values[0]).toLowerCase()
  if (name === 'VALUE') return num(values[0])
  if (name === 'TODAY') {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  }
  if (name === 'NOW') return new Date().toISOString()
  if (name === 'YEAR' || name === 'MONTH' || name === 'DAY') {
    const date = new Date(textOf(values[0]))
    if (Number.isNaN(date.getTime())) throw new Error('#VALUE!')
    if (name === 'YEAR') return date.getFullYear()
    if (name === 'MONTH') return date.getMonth() + 1
    return date.getDate()
  }
  if (name === 'PMT') {
    const rate = num(values[0])
    const periods = num(values[1])
    const present = num(values[2])
    if (rate === 0) return -(present / periods)
    return -(present * rate) / (1 - (1 + rate) ** -periods)
  }
  if (name === 'VLOOKUP') {
    const needle = textOf(values[0])
    const table = args[1] ?? []
    const width = Math.max(1, (table as RangeValues).width ?? (table.length ? guessWidth(table) : 1))
    const col = num(args[2]?.[0] ?? 1) - 1
    for (let i = 0; i < table.length; i += width) {
      if (textOf(table[i]) === needle) return table[i + col] ?? { error: '#REF!' }
    }
    throw new Error('#N/A')
  }
  if (name === 'IFERROR') return isFormulaError(values[0]) ? (values[1] ?? '') : values[0]
  if (name === 'MEDIAN') {
    const list = numbers(args).slice().sort((a, b) => a - b)
    if (!list.length) throw new Error('#NUM!')
    const mid = Math.floor(list.length / 2)
    return list.length % 2 ? list[mid] : (list[mid - 1] + list[mid]) / 2
  }
  if (name === 'STDEV') {
    const list = numbers(args)
    if (list.length < 2) throw new Error('#DIV/0!')
    const mean = list.reduce((sum, value) => sum + value, 0) / list.length
    return Math.sqrt(list.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (list.length - 1))
  }
  if (name === 'COUNTIF') {
    const range = args[0] ?? []
    const criterion = textOf(args[1]?.[0] ?? '')
    return range.filter((value) => textOf(value) === criterion).length
  }
  if (name === 'SUMIF') {
    const range = args[0] ?? []
    const criterion = textOf(args[1]?.[0] ?? '')
    const sumRange = args[2] ?? range
    return range.reduce<number>((sum, value, index) => (textOf(value) === criterion ? sum + num(sumRange[index] ?? 0) : sum), 0)
  }
  if (name === 'INDEX') {
    const range = args[0] ?? []
    const row = num(args[1]?.[0] ?? 1)
    const width = Math.max(1, (range as RangeValues).width ?? guessWidth(range))
    const col = num(args[2]?.[0] ?? 1)
    return range[(row - 1) * width + (col - 1)] ?? { error: '#REF!' }
  }
  if (name === 'MATCH') {
    const needle = textOf(values[0])
    const range = args[1] ?? []
    const index = range.findIndex((value) => textOf(value) === needle)
    if (index < 0) throw new Error('#N/A')
    return index + 1
  }
  if (name === 'HLOOKUP') {
    const needle = textOf(values[0])
    const table = args[1] ?? []
    const width = Math.max(1, (table as RangeValues).width ?? (table.length ? guessWidth(table) : 1))
    const row = num(args[2]?.[0] ?? 1) - 1
    for (let col = 0; col < width; col++) {
      if (textOf(table[col]) === needle) return table[row * width + col] ?? { error: '#REF!' }
    }
    throw new Error('#N/A')
  }
  if (name === 'FV') {
    const rate = num(values[0])
    const periods = num(values[1])
    const payment = num(values[2])
    if (rate === 0) return -(payment * periods)
    return -(payment * ((1 + rate) ** periods - 1) / rate)
  }
  if (name === 'PV') {
    const rate = num(values[0])
    const periods = num(values[1])
    const payment = num(values[2])
    if (rate === 0) return -(payment * periods)
    return -(payment * (1 - (1 + rate) ** -periods) / rate)
  }
  if (name === 'DATE') {
    const year = num(values[0])
    const month = num(values[1])
    const day = num(values[2])
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  }
  if (name === 'ROUNDUP') {
    const digits = num(values[1] ?? 0)
    const factor = 10 ** digits
    return Math.ceil(num(values[0]) * factor) / factor
  }
  if (name === 'ROUNDDOWN') {
    const digits = num(values[1] ?? 0)
    const factor = 10 ** digits
    return Math.floor(num(values[0]) * factor) / factor
  }
  if (name === 'PRODUCT') return numbers(args).reduce((product, value) => product * value, 1)
  if (name === 'SUMPRODUCT') {
    const left = args[0] ?? []
    const right = args[1] ?? []
    return left.reduce<number>((sum, value, index) => sum + num(value) * num(right[index] ?? 0), 0)
  }
  throw new Error('#NAME?')
}

function guessWidth(values: FormulaResult[]): number {
  return Math.max(1, Math.round(Math.sqrt(values.length)))
}

function truthy(value: FormulaResult): boolean {
  if (isFormulaError(value)) throw new Error(value.error)
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  return Boolean(value)
}

export function evaluateCell(address: string, lookup: SheetLookup, stack = new Set<string>(), asAddress = false): FormulaResult {
  const key = address.toUpperCase()
  const isRef = asAddress || Boolean(parseAddress(cellPart(address)))
  const raw = isRef ? lookup.get(key) : address
  const source = isRef ? raw : address
  if (!source.startsWith('=')) {
    if (source === '') return ''
    const numeric = Number(source.replace(',', '.'))
    if (source.trim() !== '' && Number.isFinite(numeric) && /^-?\d+([.,]\d+)?$/.test(source.trim())) return numeric
    if (source === 'TRUE') return true
    if (source === 'FALSE') return false
    return source
  }
  const cellKey = (parseAddress(cellPart(address)) ? address : key).toUpperCase()
  if (stack.has(cellKey)) return { error: '#CIRC!' }
  stack.add(cellKey)
  try {
    const parser = new Parser(tokenize(source.slice(1)), lookup, stack)
    return parser.parse()
  } catch (error) {
    const message = error instanceof Error ? error.message : '#VALUE!'
    return { error: message.startsWith('#') ? message : '#VALUE!' }
  } finally {
    stack.delete(cellKey)
  }
}

export function displayResult(value: FormulaResult): string {
  if (isFormulaError(value)) return value.error
  if (value == null) return ''
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE'
  if (typeof value === 'number') return Number.isInteger(value) ? String(value) : String(Math.round(value * 1e10) / 1e10)
  return value
}

export function shiftFormula(formula: string, dCol: number, dRow: number): string {
  if (!formula.startsWith('=')) return formula
  return formula.replace(/\$?[A-Za-z]+\$?\d+/g, (token) => {
    const absCol = token.startsWith('$')
    const absRow = /\$\d+$/.test(token)
    const parsed = parseAddress(token)
    if (!parsed) return token
    const col = absCol ? parsed.col : parsed.col + dCol
    const row = absRow ? parsed.row : parsed.row + dRow
    if (col < 0 || row < 0) return '#REF!'
    return `${absCol ? '$' : ''}${columnName(col)}${absRow ? '$' : ''}${row + 1}`
  })
}
