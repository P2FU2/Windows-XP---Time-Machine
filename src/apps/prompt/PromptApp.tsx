import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ROOT_IDS } from '../../shared/ids'
import { useClock } from '../../os/clock/store'
import { useVfs } from '../../os/vfs/store'
import type { AppLaunchContext } from '../types'
import { closePrompt, cmdPath, completeName, formatPrompt, runCommand, type CmdSession } from './commands'

const BANNER = ['Internet Time Machine [Versão 6.1]', '(C) Internet Time Machine', '']

export function PromptApp({ windowId, setTitle }: AppLaunchContext) {
  const nodes = useVfs((s) => s.nodes)
  const nowMs = useClock((s) => s.nowMs)
  const date = useClock.getState().currentDate()
  void nowMs
  const [cwd, setCwd] = useState<string>(ROOT_IDS.disk)
  const [promptFormat, setPromptFormat] = useState('$P$G')
  const [lines, setLines] = useState<string[]>(BANNER)
  const [input, setInput] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [historyIndex, setHistoryIndex] = useState(-1)
  const [color, setColor] = useState('#c0c0c0')
  const session = useRef<CmdSession>({
    cwd: ROOT_IDS.disk,
    promptFormat: '$P$G',
    color: '#c0c0c0',
    stack: [],
    env: {
      COMPUTERNAME: 'TIME-MACHINE',
      OS: 'Internet Time Machine',
      PROMPT: '$P$G',
      USERNAME: 'usuario',
    },
  })
  const screenRef = useRef<HTMLDivElement>(null)
  const path = cmdPath({ nodes, clipboard: null }, cwd)
  const prompt = formatPrompt(promptFormat, path, date)

  useEffect(() => {
    setTitle('Command Prompt')
  }, [setTitle])

  useEffect(() => {
    screenRef.current?.focus()
  }, [])

  useEffect(() => {
    const screen = screenRef.current
    if (screen) screen.scrollTop = screen.scrollHeight
  }, [input, lines])

  const submit = (raw: string) => {
    const result = runCommand(raw, session.current)
    if (result.promptFormat) {
      session.current.promptFormat = result.promptFormat
      setPromptFormat(result.promptFormat)
    }
    if (result.color) {
      session.current.color = result.color
      setColor(result.color)
    }
    if (result.title) setTitle(result.title)
    if (result.exit) {
      closePrompt(windowId)
      return
    }
    setLines((prev) => (result.clear ? [] : [...prev, `${prompt}${raw}`, ...result.lines]))
    if (raw.trim()) setHistory((prev) => [...prev, raw])
    setHistoryIndex(-1)
    setInput('')
    setCwd(session.current.cwd)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    event.stopPropagation()
    if (event.key === 'Enter') {
      event.preventDefault()
      submit(input)
      return
    }
    if (event.key === 'Backspace') {
      event.preventDefault()
      setInput((value) => value.slice(0, -1))
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      setInput('')
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (!history.length) return
      const next = historyIndex < 0 ? history.length - 1 : Math.max(0, historyIndex - 1)
      setHistoryIndex(next)
      setInput(history[next] ?? '')
      return
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (historyIndex < 0) return
      const next = historyIndex + 1
      if (next >= history.length) {
        setHistoryIndex(-1)
        setInput('')
        return
      }
      setHistoryIndex(next)
      setInput(history[next] ?? '')
      return
    }
    if (event.key === 'Tab') {
      event.preventDefault()
      const parts = input.split(/(\s+)/)
      const last = parts.at(-1) ?? ''
      const completed = completeName(session.current.cwd, last.replace(/"/g, ''))
      if (!completed) return
      parts[parts.length - 1] = completed
      setInput(parts.join(''))
      return
    }
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault()
      setInput((value) => value + event.key)
    }
  }

  return (
    <div
      ref={screenRef}
      className="app-prompt"
      tabIndex={0}
      style={{ color }}
      onKeyDown={onKeyDown}
      onClick={() => screenRef.current?.focus()}
    >
      <pre>
        {lines.join('\n')}
        {lines.length ? '\n' : ''}
        {prompt}
        {input}
        <span className="cmd-caret">_</span>
      </pre>
    </div>
  )
}
