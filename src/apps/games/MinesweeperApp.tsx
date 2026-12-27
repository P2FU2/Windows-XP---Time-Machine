import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { loadScore, recordScore } from '../scores'
import { sounds } from '../../shared/audio'
import { MenuBar } from '../../os/menus/MenuBar'
import { useWindows } from '../../os/window-manager/store'
import type { AppLaunchContext } from '../types'

type LevelId = 'beginner' | 'intermediate' | 'expert'
type Status = 'play' | 'win' | 'lose'
type Face = 'smile' | 'press' | 'win' | 'lose'

interface Level {
  id: LevelId
  label: string
  w: number
  h: number
  mines: number
}

interface Cell {
  mine: boolean
  open: boolean
  flag: boolean
  mark: boolean
  n: number
}

const LEVELS: Record<LevelId, Level> = {
  beginner: { id: 'beginner', label: 'Iniciante', w: 9, h: 9, mines: 10 },
  intermediate: { id: 'intermediate', label: 'Intermediário', w: 16, h: 16, mines: 40 },
  expert: { id: 'expert', label: 'Avançado', w: 30, h: 16, mines: 99 },
}

const DIGITS: Record<string, string> = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abged',
  '3': 'abgcd',
  '4': 'fgbc',
  '5': 'afgcd',
  '6': 'afgedc',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abcdfg',
  '-': 'g',
}

function build(level: Level, safeIndex?: number): Cell[] {
  const cells: Cell[] = Array.from({ length: level.w * level.h }, () => ({
    mine: false,
    open: false,
    flag: false,
    mark: false,
    n: 0,
  }))
  let placed = 0
  while (placed < level.mines) {
    const i = Math.floor(Math.random() * cells.length)
    if (!cells[i].mine && i !== safeIndex) {
      cells[i].mine = true
      placed += 1
    }
  }
  for (let y = 0; y < level.h; y += 1) {
    for (let x = 0; x < level.w; x += 1) {
      let n = 0
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = x + dx
          const ny = y + dy
          if (nx >= 0 && ny >= 0 && nx < level.w && ny < level.h && cells[ny * level.w + nx].mine) n += 1
        }
      }
      cells[y * level.w + x].n = n
    }
  }
  return cells
}

function neighbors(level: Level, index: number): number[] {
  const x = index % level.w
  const y = Math.floor(index / level.w)
  const list: number[] = []
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      if (!dx && !dy) continue
      const nx = x + dx
      const ny = y + dy
      if (nx >= 0 && ny >= 0 && nx < level.w && ny < level.h) list.push(ny * level.w + nx)
    }
  }
  return list
}

function flood(level: Level, cells: Cell[], index: number): Cell[] {
  const next = cells.map((cell) => ({ ...cell }))
  const stack = [index]
  while (stack.length) {
    const i = stack.pop()!
    const cell = next[i]
    if (cell.open || cell.flag) continue
    cell.open = true
    cell.mark = false
    if (cell.n === 0 && !cell.mine) {
      neighbors(level, i).forEach((item) => stack.push(item))
    }
  }
  return next
}

function Digit({ ch }: { ch: string }) {
  const on = DIGITS[ch] ?? ''
  const seg = (id: string) => (on.includes(id) ? 'on' : '')
  return (
    <svg className="mine-digit" viewBox="0 0 13 23" aria-hidden="true">
      <polygon className={seg('a')} points="2.2,0.6 10.8,0.6 9.4,2.6 3.6,2.6" />
      <polygon className={seg('b')} points="10.6,1.4 12.2,3.2 12.2,10.2 10.6,11.4 9.6,10.2 9.6,3.4" />
      <polygon className={seg('c')} points="10.6,11.6 12.2,12.8 12.2,19.8 10.6,21.6 9.6,19.6 9.6,12.8" />
      <polygon className={seg('d')} points="3.6,20.4 9.4,20.4 10.8,22.4 2.2,22.4" />
      <polygon className={seg('e')} points="0.8,12.8 2.4,11.6 3.4,12.8 3.4,19.6 2.4,21.6 0.8,19.8" />
      <polygon className={seg('f')} points="0.8,3.2 2.4,1.4 3.4,3.4 3.4,10.2 2.4,11.4 0.8,10.2" />
      <polygon className={seg('g')} points="3.4,10.6 9.6,10.6 10.8,11.5 9.6,12.4 3.4,12.4 2.2,11.5" />
    </svg>
  )
}

function Led({ value }: { value: number }) {
  const negative = value < 0
  const raw = String(Math.min(999, Math.abs(value))).padStart(negative ? 2 : 3, '0')
  const text = `${negative ? '-' : ''}${raw}`.slice(-3)
  return (
    <span className="mine-led" aria-label={String(value)}>
      {text.split('').map((ch, index) => (
        <Digit key={`${ch}-${index}`} ch={ch} />
      ))}
    </span>
  )
}

function FaceIcon({ face }: { face: Face }) {
  return (
    <svg className="mine-face-icon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#ffff00" stroke="#000" />
      {face === 'win' ? (
        <>
          <path d="M5 10h5v3H5zm9 0h5v3h-5z" fill="#000" />
          <path d="M10 11.5h4" stroke="#000" />
          <path d="M7 15c1.6 2.4 8.4 2.4 10 0" fill="none" stroke="#000" />
        </>
      ) : face === 'lose' ? (
        <>
          <path d="M7 8l4 4m0-4l-4 4m6-4l4 4m0-4l-4 4" stroke="#000" />
          <path d="M8 17c1.4-2 6.6-2 8 0" fill="none" stroke="#000" />
        </>
      ) : face === 'press' ? (
        <>
          <circle cx="8.5" cy="10" r="1.2" fill="#000" />
          <circle cx="15.5" cy="10" r="1.2" fill="#000" />
          <circle cx="12" cy="16" r="2.1" fill="none" stroke="#000" />
        </>
      ) : (
        <>
          <circle cx="8.5" cy="10" r="1.2" fill="#000" />
          <circle cx="15.5" cy="10" r="1.2" fill="#000" />
          <path d="M7.5 14.5c1.5 2.6 7.5 2.6 9 0" fill="none" stroke="#000" />
        </>
      )}
    </svg>
  )
}

function FlagIcon() {
  return (
    <svg className="mine-glyph" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M5 2v11" stroke="#000" />
      <path d="M5 2.2l7 3.1-7 3.1z" fill="#f00" stroke="#000" strokeWidth="0.4" />
      <path d="M3.2 13.2h6.2v1.4H3.2z" fill="#000" />
    </svg>
  )
}

function MineIcon() {
  return (
    <svg className="mine-glyph" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 1.4v13.2M1.4 8h13.2M3.2 3.2l9.6 9.6M12.8 3.2L3.2 12.8" stroke="#000" />
      <circle cx="8" cy="8" r="4.1" fill="#000" />
      <rect x="6.1" y="5.6" width="1.6" height="1.6" fill="#fff" />
    </svg>
  )
}

function WrongFlagIcon() {
  return (
    <svg className="mine-glyph" viewBox="0 0 16 16" aria-hidden="true">
      <MineIcon />
      <path d="M3 3l10 10M13 3L3 13" stroke="#f00" strokeWidth="1.6" />
    </svg>
  )
}

export function MinesweeperApp({ windowId }: AppLaunchContext) {
  const root = useRef<HTMLDivElement>(null)
  const [levelId, setLevelId] = useState<LevelId>('expert')
  const level = LEVELS[levelId]
  const [cells, setCells] = useState(() => build(LEVELS.expert))
  const [status, setStatus] = useState<Status>('play')
  const [best, setBest] = useState<number | null>(null)
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [marks, setMarks] = useState(true)
  const [pressing, setPressing] = useState(false)
  const [boom, setBoom] = useState<number | null>(null)
  const flags = useMemo(() => cells.filter((cell) => cell.flag).length, [cells])

  useEffect(() => {
    void loadScore('minesweeper').then((score) => setBest(score?.best ?? null))
  }, [])

  useEffect(() => {
    if (status !== 'play' || startedAt === null) return
    const timer = window.setInterval(() => setElapsed(Math.min(999, Math.round((Date.now() - startedAt) / 1000))), 250)
    return () => window.clearInterval(timer)
  }, [startedAt, status])

  useLayoutEffect(() => {
    const node = root.current
    const win = useWindows.getState().windows.find((item) => item.id === windowId)
    if (!node || !win || win.maximized) return
    const frame = node.closest('.os-window') as HTMLElement | null
    const body = node.closest('.win-body') as HTMLElement | null
    if (!frame || !body) return
    const chromeW = frame.offsetWidth - body.clientWidth
    const chromeH = frame.offsetHeight - body.clientHeight
    const width = Math.ceil(node.scrollWidth + chromeW)
    const height = Math.ceil(node.scrollHeight + chromeH)
    if (Math.abs(win.width - width) > 1 || Math.abs(win.height - height) > 1) {
      useWindows.getState().resize(windowId, { x: win.x, y: win.y, width, height })
    }
  }, [levelId, windowId])

  const startLevel = (nextId: LevelId) => {
    const next = LEVELS[nextId]
    setLevelId(nextId)
    setCells(build(next))
    setStatus('play')
    setStartedAt(null)
    setElapsed(0)
    setPressing(false)
    setBoom(null)
  }

  const reset = () => startLevel(levelId)

  const finishWin = (next: Cell[], started: number | null) => {
    sounds.gameWin()
    setCells(next.map((cell) => (cell.mine ? { ...cell, flag: true, mark: false } : cell)))
    setStatus('win')
    const seconds = Math.round((Date.now() - (started ?? Date.now())) / 1000)
    void recordScore('minesweeper', seconds, true, false).then((score) => setBest(score.best))
  }

  const lose = (board: Cell[], index: number) => {
    sounds.gameExplode()
    setBoom(index)
    setCells(board.map((cell) => ({ ...cell, open: cell.open || cell.mine })))
    setStatus('lose')
    void recordScore('minesweeper', 0, false)
  }

  const reveal = (index: number) => {
    if (status !== 'play' || cells[index].flag || cells[index].open) return
    let board = cells
    let started = startedAt
    if (startedAt === null) {
      board = build(level, index)
      started = Date.now()
      setStartedAt(started)
    }
    if (board[index].mine) {
      lose(board, index)
      return
    }
    sounds.gameClick()
    const next = flood(level, board, index)
    setCells(next)
    if (next.every((cell) => cell.mine || cell.open)) finishWin(next, started)
  }

  const chord = (index: number) => {
    if (status !== 'play' || !cells[index].open || cells[index].n === 0) return
    const around = neighbors(level, index)
    const flagged = around.filter((item) => cells[item].flag).length
    if (flagged !== cells[index].n) return
    let next = cells
    let started = startedAt
    for (const item of around) {
      if (next[item].flag || next[item].open) continue
      if (next[item].mine) {
        lose(next, item)
        return
      }
      next = flood(level, next, item)
    }
    sounds.gameClick()
    setCells(next)
    if (next.every((cell) => cell.mine || cell.open)) finishWin(next, started)
  }

  const cycleFlag = (index: number) => {
    if (status !== 'play' || cells[index].open) return
    sounds.gameFlag()
    setCells(
      cells.map((item, i) => {
        if (i !== index) return item
        if (!item.flag && !item.mark) return { ...item, flag: true }
        if (item.flag) return { ...item, flag: false, mark: marks }
        return { ...item, mark: false }
      }),
    )
  }

  const face: Face = status === 'lose' ? 'lose' : status === 'win' ? 'win' : pressing ? 'press' : 'smile'

  return (
    <div
      ref={root}
      className="app-game mine-xp"
      onContextMenu={(event) => {
        event.preventDefault()
        event.stopPropagation()
      }}
      onPointerUp={() => setPressing(false)}
      onPointerLeave={() => setPressing(false)}
    >
      <MenuBar
        menus={[
          {
            label: 'Jogo',
            items: [
              { label: 'Novo', shortcut: 'F2', onClick: reset },
              { separator: true, label: '' },
              { label: 'Iniciante', checked: levelId === 'beginner', onClick: () => startLevel('beginner') },
              { label: 'Intermediário', checked: levelId === 'intermediate', onClick: () => startLevel('intermediate') },
              { label: 'Avançado', checked: levelId === 'expert', onClick: () => startLevel('expert') },
              { separator: true, label: '' },
              { label: 'Marcas (?)', checked: marks, onClick: () => setMarks((value) => !value) },
              { separator: true, label: '' },
              { label: 'Sair', onClick: () => useWindows.getState().close(windowId) },
            ],
          },
          {
            label: 'Ajuda',
            items: [
              { label: 'Sobre o Campo minado', onClick: () => window.alert(`Campo minado\n${level.label}. Recorde: ${best ?? '-'}s`) },
            ],
          },
        ]}
      />
      <div className="mine-frame">
        <div className="mine-panel">
          <Led value={level.mines - flags} />
          <button type="button" className="mine-face" onClick={reset} aria-label="Novo jogo">
            <FaceIcon face={face} />
          </button>
          <Led value={elapsed} />
        </div>
        <div
          className="mine-grid"
          style={{ gridTemplateColumns: `repeat(${level.w}, 16px)` }}
          onPointerDown={() => {
            if (status === 'play') setPressing(true)
          }}
        >
          {cells.map((cell, index) => {
            const lostMine = status === 'lose' && cell.mine && !cell.flag
            const wrong = status === 'lose' && cell.flag && !cell.mine
            const open = cell.open || lostMine
            return (
              <button
                key={index}
                type="button"
                className={`${open ? 'open' : ''} ${boom === index ? 'boom' : ''} ${cell.mark && !open ? 'mark' : ''} n${open && !cell.mine ? cell.n : 0}`}
                onClick={() => reveal(index)}
                onDoubleClick={() => chord(index)}
                onContextMenu={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  cycleFlag(index)
                }}
                onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
                  if (event.buttons === 3) {
                    event.preventDefault()
                    chord(index)
                  }
                }}
              >
                {wrong ? <WrongFlagIcon /> : open && cell.mine ? <MineIcon /> : cell.flag && !open ? <FlagIcon /> : cell.mark && !open ? '?' : open ? cell.n || '' : ''}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
