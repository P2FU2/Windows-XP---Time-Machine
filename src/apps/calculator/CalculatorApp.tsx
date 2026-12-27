import { useEffect, useRef, useState } from 'react'
import type { AppLaunchContext } from '../types'
import { MenuBar } from '../../os/menus/MenuBar'
import { hideClippy, summonClippy } from '../../os/clippy/store'
import { useSession } from '../../os/session/store'
import { useWindows } from '../../os/window-manager/store'
import { uiPair } from '../../shared/ui'


type Op = '+' | '-' | '*' | '/'

const STD_W = 248
const STD_H = 248
const SCI_W = 412
const SCI_H = 276

function apply(op: Op, left: number, right: number): number {
  if (op === '+') return left + right
  if (op === '-') return left - right
  if (op === '*') return left * right
  return right === 0 ? NaN : left / right
}

function formatValue(value: number): string {
  if (!Number.isFinite(value)) return 'NaN'
  const text = Number(value.toPrecision(12)).toString()
  return text
}

function shown(display: string, error: string | null): string {
  if (error) return error
  if (display.includes('.') || display.includes('e') || display.includes('E')) return display
  return `${display}.`
}

export function CalculatorApp({ windowId }: Partial<AppLaunchContext> = {}) {
  const session = useSession()
  const language = session.settings.language
  const [display, setDisplay] = useState('0')
  const [acc, setAcc] = useState<number | null>(null)
  const [op, setOp] = useState<Op | null>(null)
  const [fresh, setFresh] = useState(true)
  const [memory, setMemory] = useState(0)
  const [sci, setSci] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const state = useRef({ display, acc, op, fresh, memory, error })
  state.current = { display, acc, op, fresh, memory, error }

  const fail = (message: string) => {
    setError(message)
    setDisplay('0')
    setAcc(null)
    setOp(null)
    setFresh(true)
  }

  const clearAll = () => {
    setDisplay('0')
    setAcc(null)
    setOp(null)
    setFresh(true)
    setError(null)
  }

  const clearEntry = () => {
    setDisplay('0')
    setFresh(true)
    setError(null)
  }

  const inputDigit = (digit: string) => {
    if (state.current.error) clearAll()
    setDisplay((prev) => {
      if (state.current.fresh || prev === '0') return digit
      if (prev.replace('-', '').replace('.', '').length >= 16) return prev
      return prev + digit
    })
    setFresh(false)
    setError(null)
  }

  const inputDot = () => {
    if (state.current.error) clearAll()
    setDisplay((prev) => {
      if (state.current.fresh) return '0.'
      return prev.includes('.') ? prev : `${prev}.`
    })
    setFresh(false)
    setError(null)
  }

  const backspace = () => {
    if (state.current.error) {
      clearAll()
      return
    }
    if (state.current.fresh) return
    setDisplay((prev) => {
      const next = prev.length <= 1 || (prev.length === 2 && prev.startsWith('-')) ? '0' : prev.slice(0, -1)
      return next === '-' ? '0' : next
    })
  }

  const commitOp = (next: Op) => {
    if (state.current.error) return
    const current = Number(state.current.display)
    if (state.current.acc !== null && state.current.op && !state.current.fresh) {
      const result = apply(state.current.op, state.current.acc, current)
      if (!Number.isFinite(result)) {
        fail(uiPair(language, "Não é possível dividir por zero.", "Cannot divide by zero."))
        return
      }
      setAcc(result)
      setDisplay(formatValue(result))
    } else {
      setAcc(current)
    }
    setOp(next)
    setFresh(true)
  }

  const equals = () => {
    if (state.current.error) return
    if (state.current.acc === null || !state.current.op) return
    const result = apply(state.current.op, state.current.acc, Number(state.current.display))
    if (!Number.isFinite(result)) {
      fail(uiPair(language, "Não é possível dividir por zero.", "Cannot divide by zero."))
      return
    }
    setDisplay(formatValue(result))
    setAcc(null)
    setOp(null)
    setFresh(true)
  }

  const unary = (kind: 'sqrt' | 'inv' | 'neg' | 'pct' | 'sin' | 'cos' | 'tan' | 'log' | 'ln' | 'sq') => {
    if (state.current.error) return
    const n = Number(state.current.display)
    let result = n
    if (kind === 'sqrt') {
      if (n < 0) {
        fail(uiPair(language, "Entrada inválida para a função.", "Invalid input for function."))
        return
      }
      result = Math.sqrt(n)
    }
    if (kind === 'inv') {
      if (n === 0) {
        fail(uiPair(language, "Não é possível dividir por zero.", "Cannot divide by zero."))
        return
      }
      result = 1 / n
    }
    if (kind === 'neg') result = -n
    if (kind === 'pct') result = state.current.acc !== null ? (state.current.acc * n) / 100 : 0
    if (kind === 'sin') result = Math.sin(n)
    if (kind === 'cos') result = Math.cos(n)
    if (kind === 'tan') result = Math.tan(n)
    if (kind === 'log') result = Math.log10(n)
    if (kind === 'ln') result = Math.log(n)
    if (kind === 'sq') result = n * n
    if (!Number.isFinite(result)) {
      fail(uiPair(language, "Resultado indefinido.", "Result is undefined."))
      return
    }
    setDisplay(formatValue(result))
    setFresh(true)
  }

  const press = (key: string) => {
    if (/^[0-9]$/.test(key)) inputDigit(key)
    else if (key === '.') inputDot()
    else if (key === '+' || key === '-' || key === '*' || key === '/') commitOp(key)
    else if (key === '=') equals()
    else if (key === 'Backspace') backspace()
    else if (key === 'CE') clearEntry()
    else if (key === 'C') clearAll()
    else if (key === 'MC') setMemory(0)
    else if (key === 'MR') {
      setDisplay(formatValue(state.current.memory))
      setFresh(true)
      setError(null)
    } else if (key === 'MS') setMemory(Number(state.current.display))
    else if (key === 'M+') setMemory((value) => value + Number(state.current.display))
    else if (key === 'sqrt') unary('sqrt')
    else if (key === '%') unary('pct')
    else if (key === '1/x') unary('inv')
    else if (key === '+/-') unary('neg')
    else if (key === 'sin' || key === 'cos' || key === 'tan' || key === 'log' || key === 'ln') unary(key)
    else if (key === 'x²') unary('sq')
    else if (key === 'π') {
      setDisplay(formatValue(Math.PI))
      setFresh(true)
    } else if (key === 'e') {
      setDisplay(formatValue(Math.E))
      setFresh(true)
    }
  }

  const setMode = (next: boolean) => {
    setSci(next)
    if (!windowId) return
    const win = useWindows.getState().windows.find((item) => item.id === windowId)
    if (!win || win.maximized) return
    useWindows.getState().resize(windowId, {
      x: win.x,
      y: win.y,
      width: next ? SCI_W : STD_W,
      height: next ? SCI_H : STD_H,
    })
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (useWindows.getState().focused()?.appId !== 'calculator') return
      const key = event.key
      if (key === 'Enter' || key === '=') {
        event.preventDefault()
        press('=')
      } else if (key === 'Escape') press('C')
      else if (key === 'Delete') press('CE')
      else if (key === 'Backspace') {
        event.preventDefault()
        press('Backspace')
      } else if ('0123456789.+-*/'.includes(key) && key.length === 1) press(key)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const key = (label: string, tone: 'red' | 'blue' | 'blank' = 'blue', span = 1) => (
    <button
      key={label || 'blank'}
      type="button"
      className={`calc-key ${tone}${span > 1 ? ' wide' : ''}`}
      style={span > 1 ? { gridColumn: `span ${span}` } : undefined}
      disabled={tone === 'blank'}
      onClick={() => label && press(label)}
    >
      {label}
    </button>
  )

  return (
    <div className={`app-calc ${sci ? 'sci' : ''}`}>
      <MenuBar
        menus={[
          {
            label: uiPair(language, "Editar", "Edit"),
            items: [
              { label: uiPair(language, "Copiar", "Copy"), onClick: () => void navigator.clipboard?.writeText(shown(display, error)) },
              {
                label: uiPair(language, "Colar", "Paste"),
                onClick: () => {
                  void navigator.clipboard?.readText().then((text) => {
                    const value = Number(text.replace(',', '.').trim())
                    if (!Number.isFinite(value)) return
                    setDisplay(formatValue(value))
                    setFresh(true)
                    setError(null)
                  })
                },
              },
            ],
          },
          {
            label: uiPair(language, "Exibir", "View"),
            items: [
              { label: uiPair(language, "Padrão", "Standard"), onClick: () => setMode(false) },
              { label: uiPair(language, "Científica", "Scientific"), onClick: () => setMode(true) },
            ],
          },
          {
            label: uiPair(language, "Ajuda", "Help"),
            items: [
              { label: uiPair(language, "Tópicos da Ajuda", "Help Topics"), onClick: () => summonClippy() },
              { label: uiPair(language, "Mostrar o Assistente do Office", "Show the Office Assistant"), onClick: () => summonClippy() },
              { label: uiPair(language, "Ocultar o Assistente do Office", "Hide the Office Assistant"), onClick: () => hideClippy() },
              { label: uiPair(language, "Sobre a Calculadora", "About Calculator"), onClick: () => window.alert(uiPair(language, "Calculadora do Windows XP.", "Windows XP Calculator.")) },
            ],
          },
        ]}
      />
      <div className="calc-screen">
        <span className="calc-mem">{memory !== 0 ? 'M' : ''}</span>
        <div className="calc-display">{shown(display, error)}</div>
      </div>
      {sci && (
        <div className="calc-sci-row">
          {['sin', 'cos', 'tan', 'log', 'ln', 'x²', 'π', 'e'].map((label) => key(label, 'blue'))}
        </div>
      )}
      <div className="calc-keys">
        {key('', 'blank')}
        {key('Backspace', 'red', 3)}
        {key('CE', 'red')}
        {key('C', 'red')}
        {key('MC', 'red')}
        {key('7')}
        {key('8')}
        {key('9')}
        {key('/', 'red')}
        {key('sqrt')}
        {key('MR', 'red')}
        {key('4')}
        {key('5')}
        {key('6')}
        {key('*', 'red')}
        {key('%')}
        {key('MS', 'red')}
        {key('1')}
        {key('2')}
        {key('3')}
        {key('-', 'red')}
        {key('1/x')}
        {key('M+', 'red')}
        {key('0')}
        {key('+/-')}
        {key('.')}
        {key('+', 'red')}
        {key('=', 'red')}
      </div>
    </div>
  )
}
