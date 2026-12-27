import { useEffect, useMemo, useState } from 'react'

export function SnakeGame() {
  const [snake, setSnake] = useState([{ x: 4, y: 4 }])
  const [dir, setDir] = useState({ x: 1, y: 0 })
  const [food, setFood] = useState({ x: 8, y: 6 })
  const [dead, setDead] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp') setDir({ x: 0, y: -1 })
      if (e.key === 'ArrowDown') setDir({ x: 0, y: 1 })
      if (e.key === 'ArrowLeft') setDir({ x: -1, y: 0 })
      if (e.key === 'ArrowRight') setDir({ x: 1, y: 0 })
    }
    window.addEventListener('keydown', onKey)
    const timer = window.setInterval(() => {
      setSnake((body) => {
        if (dead) return body
        const head = { x: body[0].x + dir.x, y: body[0].y + dir.y }
        if (head.x < 0 || head.y < 0 || head.x > 11 || head.y > 11 || body.some((p) => p.x === head.x && p.y === head.y)) {
          setDead(true)
          return body
        }
        const next = [head, ...body]
        if (head.x === food.x && head.y === food.y) setFood({ x: Math.floor(Math.random() * 12), y: Math.floor(Math.random() * 12) })
        else next.pop()
        return next
      })
    }, 180)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.clearInterval(timer)
    }
  }, [dead, dir, food])
  return (
    <div>
      <p>{dead ? 'Fim de jogo' : 'Cobra — use as setas'}</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 16px)' }}>
        {Array.from({ length: 144 }, (_, i) => {
          const x = i % 12
          const y = Math.floor(i / 12)
          const on = snake.some((p) => p.x === x && p.y === y)
          const eat = food.x === x && food.y === y
          return <i key={i} style={{ width: 16, height: 16, background: on ? '#3d8a1d' : eat ? '#c43022' : '#dfead2', display: 'block' }} />
        })}
      </div>
    </div>
  )
}

export function BreakoutGame() {
  const [paddle, setPaddle] = useState(80)
  const [ball, setBall] = useState({ x: 90, y: 120, dx: 2, dy: -2 })
  const [bricks, setBricks] = useState(() => Array.from({ length: 24 }, (_, i) => i))
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setPaddle((v) => Math.max(0, v - 16))
      if (e.key === 'ArrowRight') setPaddle((v) => Math.min(160, v + 16))
    }
    window.addEventListener('keydown', onKey)
    const timer = window.setInterval(() => {
      setBall((b) => {
        let { x, y, dx, dy } = b
        x += dx
        y += dy
        if (x < 0 || x > 190) dx *= -1
        if (y < 0) dy *= -1
        if (y > 150 && x > paddle && x < paddle + 40) dy = -Math.abs(dy)
        const col = Math.floor(x / 32)
        const row = Math.floor(y / 16)
        const id = row * 8 + col
        if (row >= 0 && row < 3) setBricks((list) => list.filter((item) => item !== id))
        return { x, y, dx, dy }
      })
    }, 30)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.clearInterval(timer)
    }
  }, [paddle])
  return (
    <div style={{ position: 'relative', width: 200, height: 170, background: '#102033' }}>
      {bricks.map((id) => (
        <i key={id} style={{ position: 'absolute', left: (id % 8) * 24, top: Math.floor(id / 8) * 14, width: 22, height: 12, background: '#f4d35e' }} />
      ))}
      <i style={{ position: 'absolute', left: ball.x, top: ball.y, width: 8, height: 8, background: '#fff', borderRadius: 8 }} />
      <i style={{ position: 'absolute', left: paddle, top: 158, width: 40, height: 8, background: '#7ad0ff' }} />
    </div>
  )
}

export function TicTacToeGame() {
  const [cells, setCells] = useState<(string | null)[]>(Array(9).fill(null))
  const [turn, setTurn] = useState('X')
  const winner = useMemo(() => {
    const lines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
    for (const [a, b, c] of lines) if (cells[a] && cells[a] === cells[b] && cells[a] === cells[c]) return cells[a]
    return cells.every(Boolean) ? 'empate' : null
  }, [cells])
  return (
    <div>
      <p>{winner ? `Resultado: ${winner}` : `Vez de ${turn}`}</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 48px)' }}>
        {cells.map((cell, i) => (
          <button
            key={i}
            type="button"
            style={{ height: 48 }}
            onClick={() => {
              if (cell || winner) return
              const next = cells.slice()
              next[i] = turn
              setCells(next)
              setTurn(turn === 'X' ? 'O' : 'X')
            }}
          >
            {cell}
          </button>
        ))}
      </div>
    </div>
  )
}

export function PongGame() {
  const [y, setY] = useState(60)
  const [ball, setBall] = useState({ x: 100, y: 70, dx: 3, dy: 2 })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp') setY((v) => Math.max(0, v - 12))
      if (e.key === 'ArrowDown') setY((v) => Math.min(120, v + 12))
    }
    window.addEventListener('keydown', onKey)
    const timer = window.setInterval(() => {
      setBall((b) => {
        let { x, y: by, dx, dy } = b
        x += dx
        by += dy
        if (by < 0 || by > 150) dy *= -1
        if (x < 16 && by > y && by < y + 36) dx = Math.abs(dx)
        if (x > 184) dx = -Math.abs(dx)
        if (x < 0) return { x: 100, y: 70, dx: 3, dy: 2 }
        return { x, y: by, dx, dy }
      })
    }, 30)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.clearInterval(timer)
    }
  }, [y])
  return (
    <div style={{ position: 'relative', width: 200, height: 160, background: '#000' }}>
      <i style={{ position: 'absolute', left: 8, top: y, width: 8, height: 36, background: '#fff' }} />
      <i style={{ position: 'absolute', left: 184, top: 60, width: 8, height: 36, background: '#fff' }} />
      <i style={{ position: 'absolute', left: ball.x, top: ball.y, width: 8, height: 8, background: '#fff' }} />
    </div>
  )
}

export function SimonGame() {
  const colors = ['#c43022', '#3d8a1d', '#0054e3', '#f4d35e']
  const [seq, setSeq] = useState<number[]>([0])
  const [step, setStep] = useState(0)
  const [flash, setFlash] = useState<number | null>(null)
  const play = () => {
    seq.forEach((value, i) => window.setTimeout(() => { setFlash(value); window.setTimeout(() => setFlash(null), 280) }, i * 500))
  }
  return (
    <div>
      <button type="button" onClick={play}>Mostrar sequência</button>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 64px)', gap: 6, marginTop: 8 }}>
        {colors.map((color, i) => (
          <button
            key={color}
            type="button"
            style={{ height: 64, background: flash === i ? '#fff' : color }}
            onClick={() => {
              if (seq[step] !== i) {
                setSeq([Math.floor(Math.random() * 4)])
                setStep(0)
                return
              }
              if (step + 1 === seq.length) {
                setSeq([...seq, Math.floor(Math.random() * 4)])
                setStep(0)
              } else setStep(step + 1)
            }}
          />
        ))}
      </div>
    </div>
  )
}

export function HangmanGame() {
  const word = 'NOSTALGIA'
  const [guess, setGuess] = useState<string[]>([])
  const missed = guess.filter((l) => !word.includes(l)).length
  return (
    <div>
      <p>{word.split('').map((l) => (guess.includes(l) ? l : '_')).join(' ')}</p>
      <p>Erros: {missed}/6</p>
      {'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((letter) => (
        <button key={letter} type="button" disabled={guess.includes(letter) || missed >= 6} onClick={() => setGuess([...guess, letter])}>
          {letter}
        </button>
      ))}
    </div>
  )
}

export function WhackGame() {
  const [hole, setHole] = useState(0)
  const [score, setScore] = useState(0)
  useEffect(() => {
    const timer = window.setInterval(() => setHole(Math.floor(Math.random() * 9)), 700)
    return () => window.clearInterval(timer)
  }, [])
  return (
    <div>
      <p>Pontos: {score}</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 48px)' }}>
        {Array.from({ length: 9 }, (_, i) => (
          <button key={i} type="button" style={{ height: 48 }} onClick={() => i === hole && setScore(score + 1)}>
            {i === hole ? '●' : ''}
          </button>
        ))}
      </div>
    </div>
  )
}

export function TetrisGame() {
  const [board, setBoard] = useState(() => Array.from({ length: 12 }, () => Array(8).fill(0)))
  const [x, setX] = useState(3)
  const [y, setY] = useState(0)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setX((v) => Math.max(0, v - 1))
      if (e.key === 'ArrowRight') setX((v) => Math.min(6, v + 1))
    }
    window.addEventListener('keydown', onKey)
    const timer = window.setInterval(() => {
      setY((current) => {
        if (current >= 10) {
          setBoard((grid) => {
            const next = grid.map((row) => row.slice())
            next[current][x] = 1
            next[current][x + 1] = 1
            return next.filter((row) => row.some((cell) => cell === 0)).concat([]).length < 12
              ? [Array(8).fill(0), ...next.filter((row) => row.some((cell) => cell === 0))]
              : next
          })
          setX(3)
          return 0
        }
        return current + 1
      })
    }, 400)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.clearInterval(timer)
    }
  }, [x])
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 16px)' }}>
      {board.flatMap((row, ry) =>
        row.map((cell, rx) => (
          <i key={`${rx}-${ry}`} style={{ width: 16, height: 16, background: cell || (ry === y && (rx === x || rx === x + 1)) ? '#3d8ad6' : '#123', display: 'block' }} />
        )),
      )}
    </div>
  )
}

export function ConnectFourGame() {
  const [grid, setGrid] = useState(() => Array.from({ length: 6 }, () => Array(7).fill(0)))
  const [turn, setTurn] = useState(1)
  const drop = (col: number) => {
    const next = grid.map((row) => row.slice())
    for (let row = 5; row >= 0; row -= 1) {
      if (!next[row][col]) {
        next[row][col] = turn
        setGrid(next)
        setTurn(turn === 1 ? 2 : 1)
        return
      }
    }
  }
  return (
    <div>
      <p>Vez do jogador {turn}</p>
      <div style={{ display: 'flex', gap: 4 }}>
        {Array.from({ length: 7 }, (_, col) => (
          <button key={col} type="button" onClick={() => drop(col)}>↓</button>
        ))}
      </div>
      {grid.map((row, i) => (
        <div key={i} style={{ display: 'flex', gap: 4 }}>
          {row.map((cell, j) => (
            <i key={j} style={{ width: 22, height: 22, borderRadius: 22, background: cell === 1 ? '#c43022' : cell === 2 ? '#f4d35e' : '#24527a', display: 'block' }} />
          ))}
        </div>
      ))}
    </div>
  )
}

export function LightsOutGame() {
  const [cells, setCells] = useState(() => Array.from({ length: 9 }, () => Math.random() > 0.5))
  const toggle = (i: number) => {
    setCells((prev) => prev.map((value, index) => {
      const near = index === i || index === i - 1 || index === i + 1 || index === i - 3 || index === i + 3
      return near ? !value : value
    }))
  }
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 40px)' }}>
      {cells.map((on, i) => (
        <button key={i} type="button" style={{ height: 40, background: on ? '#f4d35e' : '#333' }} onClick={() => toggle(i)} />
      ))}
    </div>
  )
}
