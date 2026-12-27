import { useEffect, useRef, useState } from 'react'
import { loadScore, recordScore } from '../scores'
import { sounds } from '../../shared/audio'
import { MenuBar } from '../../os/menus/MenuBar'
import { useWindows } from '../../os/window-manager/store'
import type { AppLaunchContext } from '../types'
import { bumpers, launchBall, newPinball, stepPinball, TABLE, type PinballState } from './pinball/engine'
import './xp-games.css'

function draw(ctx: CanvasRenderingContext2D, state: PinballState) {
  ctx.clearRect(0, 0, TABLE.w, TABLE.h)
  ctx.fillStyle = '#0d2248'
  ctx.fillRect(0, 0, TABLE.w, TABLE.h)
  ctx.strokeStyle = '#d4b24a'
  ctx.lineWidth = 4
  ctx.strokeRect(8, 8, TABLE.w - 36, TABLE.h - 16)
  ctx.fillStyle = '#16356a'
  ctx.fillRect(TABLE.w - 28, 70, 20, TABLE.h - 90)
  ctx.fillStyle = '#f2d36b'
  ctx.font = 'bold 16px Tahoma'
  ctx.fillText('CADETE ESPACIAL', 78, 36)
  for (const bumper of bumpers()) {
    ctx.beginPath()
    ctx.fillStyle = '#d43b32'
    ctx.arc(bumper.x, bumper.y, bumper.r, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#ffe08a'
    ctx.stroke()
  }
  const drawFlipper = (left: boolean, up: boolean) => {
    const pivotX = left ? 92 : 268
    const pivotY = 548
    const angle = up ? (left ? -0.55 : Math.PI + 0.55) : left ? 0.45 : Math.PI - 0.45
    ctx.save()
    ctx.translate(pivotX, pivotY)
    ctx.rotate(angle)
    ctx.fillStyle = '#f0c83c'
    ctx.fillRect(0, -7, 62, 14)
    ctx.restore()
  }
  drawFlipper(true, state.leftUp)
  drawFlipper(false, state.rightUp)
  if (state.ball) {
    ctx.beginPath()
    ctx.fillStyle = '#e8e8e8'
    ctx.arc(state.ball.x, state.ball.y, TABLE.r, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#666'
    ctx.stroke()
  }
  ctx.fillStyle = '#9ad0ff'
  ctx.fillRect(TABLE.w - 26, 560 - state.plunger * 18, 16, 10)
}

export function PinballApp({ windowId }: AppLaunchContext) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stateRef = useRef<PinballState>(newPinball())
  const [hud, setHud] = useState(stateRef.current)
  const [about, setAbout] = useState(false)
  const recorded = useRef(false)

  const reset = () => {
    stateRef.current = newPinball()
    recorded.current = false
    setHud(stateRef.current)
    sounds.gameClick()
  }

  useEffect(() => {
    void loadScore('pinball')
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let frame = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000)
      last = now
      const prevScore = stateRef.current.score
      stateRef.current = stepPinball(stateRef.current, dt)
      if (stateRef.current.score > prevScore) sounds.gameClick()
      draw(ctx, stateRef.current)
      setHud({ ...stateRef.current, ball: stateRef.current.ball ? { ...stateRef.current.ball } : null })
      if (stateRef.current.gameOver && !recorded.current) {
        recorded.current = true
        void recordScore('pinball', stateRef.current.score, stateRef.current.score > 0)
      }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.key === 'F2') {
        event.preventDefault()
        reset()
      }
      if (event.key === 'z' || event.key === 'Z' || event.key === 'ArrowLeft') stateRef.current = { ...stateRef.current, leftUp: true }
      if (event.key === '/' || event.key === 'ArrowRight' || event.key === 'm' || event.key === 'M') stateRef.current = { ...stateRef.current, rightUp: true }
      if (event.key === ' ' || event.key === 'ArrowDown') {
        event.preventDefault()
        if (!stateRef.current.launched) stateRef.current = { ...stateRef.current, plunger: Math.min(1, stateRef.current.plunger + 0.18) }
      }
    }
    const up = (event: KeyboardEvent) => {
      if (event.key === 'z' || event.key === 'Z' || event.key === 'ArrowLeft') stateRef.current = { ...stateRef.current, leftUp: false }
      if (event.key === '/' || event.key === 'ArrowRight' || event.key === 'm' || event.key === 'M') stateRef.current = { ...stateRef.current, rightUp: false }
      if ((event.key === ' ' || event.key === 'ArrowDown') && !stateRef.current.launched) {
        stateRef.current = launchBall(stateRef.current)
        sounds.card()
      }
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])

  return (
    <div className="app-xp-game app-pinball">
      <MenuBar
        menus={[
          {
            label: 'Jogo',
            items: [
              { label: 'Novo jogo', shortcut: 'F2', onClick: reset },
              { separator: true, label: '' },
              { label: 'Sair', onClick: () => useWindows.getState().close(windowId) },
            ],
          },
          { label: 'Ajuda', items: [{ label: 'Sobre Pinball...', onClick: () => setAbout(true) }] },
        ]}
      />
      <div className="xp-felt">
        <canvas ref={canvasRef} width={TABLE.w} height={TABLE.h} />
      </div>
      <div className="xp-status">
        <span>{hud.message}</span>
        <span>Pontos: {hud.score}  Bolas: {hud.balls}</span>
      </div>
      {about && (
        <div className="xp-dialog" role="dialog" aria-label="Sobre Pinball">
          <p>Pinball</p>
          <p>Mesa original Cadete Espacial. Segure espaço para puxar a mola, Z e / para as palhetas.</p>
          <button type="button" onClick={() => setAbout(false)}>OK</button>
        </div>
      )}
    </div>
  )
}
