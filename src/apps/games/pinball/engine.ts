export interface Ball {
  x: number
  y: number
  vx: number
  vy: number
}

export interface PinballState {
  ball: Ball | null
  plunger: number
  leftUp: boolean
  rightUp: boolean
  score: number
  balls: number
  launched: boolean
  inLane: boolean
  gameOver: boolean
  message: string
}

export const TABLE = { w: 360, h: 620, r: 8 }

const BUMPERS = [
  { x: 120, y: 150, r: 22, pts: 100 },
  { x: 210, y: 130, r: 22, pts: 100 },
  { x: 165, y: 210, r: 22, pts: 150 },
]

export function newPinball(): PinballState {
  return {
    ball: { x: 332, y: 560, vx: 0, vy: 0 },
    plunger: 0,
    leftUp: false,
    rightUp: false,
    score: 0,
    balls: 3,
    launched: false,
    inLane: true,
    gameOver: false,
    message: 'Espaço para lançar. Z e / movem as palhetas.',
  }
}

function bounceWalls(ball: Ball, inLane: boolean): void {
  if (inLane) {
    ball.x = 332
    if (ball.y < 78) {
      ball.y = 78
      ball.vy = Math.abs(ball.vy) * 0.15
    }
    return
  }
  if (ball.x < TABLE.r + 10) {
    ball.x = TABLE.r + 10
    ball.vx = Math.abs(ball.vx) * 0.86
  }
  if (ball.x > TABLE.w - TABLE.r - 36) {
    ball.x = TABLE.w - TABLE.r - 36
    ball.vx = -Math.abs(ball.vx) * 0.86
  }
  if (ball.y < TABLE.r + 10) {
    ball.y = TABLE.r + 10
    ball.vy = Math.abs(ball.vy) * 0.82
  }
}

function hitBumpers(state: PinballState, ball: Ball): void {
  for (const bumper of BUMPERS) {
    const dx = ball.x - bumper.x
    const dy = ball.y - bumper.y
    const dist = Math.hypot(dx, dy)
    const min = bumper.r + TABLE.r
    if (dist > 0 && dist < min) {
      const nx = dx / dist
      const ny = dy / dist
      ball.x = bumper.x + nx * min
      ball.y = bumper.y + ny * min
      const dot = ball.vx * nx + ball.vy * ny
      ball.vx = (ball.vx - 2 * dot * nx) * 1.05 + nx * 180
      ball.vy = (ball.vy - 2 * dot * ny) * 1.05 + ny * 180
      state.score += bumper.pts
    }
  }
}

function flipperHit(ball: Ball, up: boolean, left: boolean): void {
  const pivotX = left ? 92 : 268
  const pivotY = 548
  const angle = up ? (left ? -0.55 : Math.PI + 0.55) : left ? 0.45 : Math.PI - 0.45
  const len = 62
  const tipX = pivotX + Math.cos(angle) * len
  const tipY = pivotY + Math.sin(angle) * len
  const dx = tipX - pivotX
  const dy = tipY - pivotY
  const t = Math.max(0, Math.min(1, ((ball.x - pivotX) * dx + (ball.y - pivotY) * dy) / (len * len)))
  const px = pivotX + dx * t
  const py = pivotY + dy * t
  const dist = Math.hypot(ball.x - px, ball.y - py)
  if (dist < TABLE.r + 8) {
    const nx = (ball.x - px) / (dist || 1)
    const ny = (ball.y - py) / (dist || 1)
    ball.x = px + nx * (TABLE.r + 8)
    ball.y = py + ny * (TABLE.r + 8)
    ball.vx += nx * 80 + (left ? 40 : -40)
    ball.vy = Math.min(ball.vy, up ? -420 : -80)
  }
}

function loseBall(state: PinballState): PinballState {
  const balls = state.balls - 1
  if (balls <= 0) {
    return {
      ...state,
      ball: null,
      balls: 0,
      launched: false,
      inLane: true,
      gameOver: true,
      message: 'Fim de jogo. F2 começa outra partida.',
    }
  }
  return {
    ...state,
    balls,
    launched: false,
    inLane: true,
    plunger: 0,
    ball: { x: 332, y: 560, vx: 0, vy: 0 },
    message: `Bola perdida. Restam ${balls}.`,
  }
}

export function stepPinball(state: PinballState, dt: number): PinballState {
  if (state.gameOver || !state.ball) return state
  const next: PinballState = { ...state, ball: { ...state.ball } }
  const ball = next.ball!
  if (!next.launched) {
    ball.x = 332
    ball.y = 560 - next.plunger * 18
    ball.vx = 0
    ball.vy = 0
    return next
  }
  const steps = 4
  const h = Math.min(0.02, dt) / steps
  for (let i = 0; i < steps; i += 1) {
    ball.vy += 520 * h
    ball.x += ball.vx * h
    ball.y += ball.vy * h
    if (next.inLane && ball.y <= 86) {
      next.inLane = false
      ball.x = 300
      ball.y = 86
      ball.vx = -220
      ball.vy = 40
    }
    bounceWalls(ball, next.inLane)
    if (!next.inLane) {
      hitBumpers(next, ball)
      flipperHit(ball, next.leftUp, true)
      flipperHit(ball, next.rightUp, false)
    }
  }
  if (ball.y > TABLE.h - 8) return loseBall(next)
  return next
}

export function launchBall(state: PinballState): PinballState {
  if (state.gameOver || state.launched || !state.ball) return state
  const power = 760 + state.plunger * 220
  return {
    ...state,
    launched: true,
    inLane: true,
    plunger: 0,
    ball: { ...state.ball, vx: 0, vy: -power },
    message: 'Em jogo.',
  }
}

export function bumpers() {
  return BUMPERS
}
