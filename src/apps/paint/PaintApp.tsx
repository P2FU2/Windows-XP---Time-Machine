import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { ROOT_IDS, createId } from '../../shared/ids'
import { getRepositories } from '../../data/repositories'
import { useClock } from '../../os/clock/store'
import { useVfs } from '../../os/vfs/store'
import type { AppLaunchContext } from '../types'
import { MenuBar } from '../../os/menus/MenuBar'
import { useWindows } from '../../os/window-manager/store'
import { useSession } from '../../os/session/store'
import { uiPair } from '../../shared/ui'


type Tool =
  | 'free'
  | 'select'
  | 'eraser'
  | 'fill'
  | 'pick'
  | 'zoom'
  | 'pencil'
  | 'brush'
  | 'airbrush'
  | 'text'
  | 'line'
  | 'curve'
  | 'rect'
  | 'polygon'
  | 'ellipse'
  | 'roundrect'

type Point = { x: number; y: number }
type ShapeMode = 'outline' | 'fill' | 'both'

const TOOLS: { id: Tool; label: string }[] = [
  { id: 'free', label: 'Seleção de forma livre' },
  { id: 'select', label: 'Selecionar' },
  { id: 'eraser', label: 'Borracha' },
  { id: 'fill', label: 'Preencher com cor' },
  { id: 'pick', label: 'Selecionar cor' },
  { id: 'zoom', label: 'Lupa' },
  { id: 'pencil', label: 'Lápis' },
  { id: 'brush', label: 'Pincel' },
  { id: 'airbrush', label: 'Spray' },
  { id: 'text', label: 'Texto' },
  { id: 'line', label: 'Linha' },
  { id: 'curve', label: 'Curva' },
  { id: 'rect', label: 'Retângulo' },
  { id: 'polygon', label: 'Polígono' },
  { id: 'ellipse', label: 'Elipse' },
  { id: 'roundrect', label: 'Retângulo arredondado' },
]

const PALETTE = [
  '#000000', '#808080', '#800000', '#808000', '#008000', '#008080', '#000080', '#800080', '#808040', '#004040', '#0080ff', '#004080', '#8000ff', '#804000',
  '#ffffff', '#c0c0c0', '#ff0000', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#ff00ff', '#ffff80', '#00ff80', '#80ffff', '#8080ff', '#ff0080', '#ff8040',
]

function hexToRgba(color: string): [number, number, number, number] {
  return [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16), 255]
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((value) => value.toString(16).padStart(2, '0')).join('')}`
}

function ToolIcon({ id }: { id: Tool }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" shapeRendering="crispEdges">
      {id === 'free' && <path d="M4 7c0-3 3-5 6-4 2 1 3 3 2 5s-3 3-5 3-4-1-4-3 1-2 1-1" fill="none" stroke="#1a3f8b" strokeDasharray="1.2 1" />}
      {id === 'select' && <rect x="2.5" y="3.5" width="11" height="9" fill="none" stroke="#1a3f8b" strokeDasharray="1.2 1" />}
      {id === 'eraser' && (
        <>
          <path d="M3 10.5 8 4.5l5 3.2-5 6H5.2z" fill="#f4b6c8" stroke="#8a3048" />
          <path d="M8 4.5 13 7.7" stroke="#fff" />
        </>
      )}
      {id === 'fill' && (
        <>
          <path d="M3.5 8.5 8 4l4.2 4.2-4.5 4.6H3.5z" fill="#d8d8d8" stroke="#333" />
          <path d="M8 4.2 11.8 8H8z" fill="#2f7fd4" />
          <path d="M12.4 10.2c.8 1.4.8 2.4 0 3.2" fill="none" stroke="#2f7fd4" />
        </>
      )}
      {id === 'pick' && (
        <>
          <path d="M10.2 2.2 13.8 5.8 7.2 12.4H3.6V8.8z" fill="#efefef" stroke="#333" />
          <path d="M10.4 2.4 13.6 5.6" stroke="#c04040" strokeWidth="1.4" />
        </>
      )}
      {id === 'zoom' && (
        <>
          <circle cx="6.6" cy="6.6" r="3.6" fill="#d7ecff" stroke="#1a3f8b" />
          <path d="M9.4 9.4 13.6 13.6" stroke="#333" strokeWidth="1.6" />
        </>
      )}
      {id === 'pencil' && (
        <>
          <path d="M2.6 13.2 4 9.2 11.2 2l2.8 2.8-7.2 7.2z" fill="#f2d15a" stroke="#333" />
          <path d="M2.6 13.2 4.8 12.4 3.4 11z" fill="#333" />
          <path d="M11.2 2 14 4.8" stroke="#c9a227" />
        </>
      )}
      {id === 'brush' && (
        <>
          <path d="M10.6 1.8 14.2 5.4 8.4 11.2 5.6 10.2 6.6 7.4z" fill="#c4a06a" stroke="#333" />
          <path d="M5.4 10.4c-.2 2.2 1.8 3.2 3.4 2.2" fill="#3a2a18" />
        </>
      )}
      {id === 'airbrush' && (
        <>
          <rect x="2.5" y="6.2" width="6.2" height="7.2" fill="#b7c4d4" stroke="#333" />
          <rect x="4.2" y="4.2" width="2.8" height="2.2" fill="#8a97a8" stroke="#333" />
          <path d="M8.7 8.2h2.6M11.2 6.4v3.6" stroke="#333" />
          <circle cx="13.4" cy="5.2" r="0.7" fill="#333" />
          <circle cx="14.4" cy="8.2" r="0.7" fill="#333" />
          <circle cx="13.4" cy="11.2" r="0.7" fill="#333" />
        </>
      )}
      {id === 'text' && <text x="3.2" y="12.6" fontSize="12" fontFamily="Times New Roman, serif" fontWeight="700" fill="#000">A</text>}
      {id === 'line' && <path d="M2.5 13.2 13.5 2.8" stroke="#000" strokeWidth="1.3" />}
      {id === 'curve' && <path d="M2 12.2c2.4-7.4 5.2 3.6 7.4-1.2 1.4-3 2.8-4.6 4.6-6.2" fill="none" stroke="#000" />}
      {id === 'rect' && <rect x="2.5" y="4" width="11" height="8" fill="none" stroke="#000" />}
      {id === 'polygon' && <path d="M2.8 12.2 5.4 3.8 13.2 6.2 11.4 13z" fill="none" stroke="#000" />}
      {id === 'ellipse' && <ellipse cx="8" cy="8" rx="5.4" ry="3.8" fill="none" stroke="#000" />}
      {id === 'roundrect' && <rect x="2.5" y="4" width="11" height="8" rx="2.2" fill="none" stroke="#000" />}
    </svg>
  )
}

function TransIcon({ clear }: { clear: boolean }) {
  return (
    <svg viewBox="0 0 22 18" aria-hidden="true">
      <rect x="1" y="1" width="20" height="16" fill={clear ? '#fff' : '#2f7fd4'} stroke="#333" />
      <path d="M1 12h20v5H1z" fill="#3d9a3d" />
      <circle cx="16" cy="5" r="2" fill="#f2d15a" />
      {clear && <path d="M3 4h6v5H3z" fill="#fff" stroke="#888" strokeDasharray="1 1" />}
    </svg>
  )
}

export function PaintApp({ payload, windowId, setTitle }: AppLaunchContext) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const drawing = useRef(false)
  const start = useRef<Point>({ x: 0, y: 0 })
  const last = useRef<Point>({ x: 0, y: 0 })
  const snapshot = useRef<ImageData | null>(null)
  const undoStack = useRef<ImageData[]>([])
  const poly = useRef<Point[]>([])
  const sprayTimer = useRef<number>(0)
  const language = useSession((s) => s.settings.language)
  const pt = language === 'pt'
  const untitled = uiPair(language, "sem título", "untitled")
  const helpStatus = uiPair(language, "Para obter Ajuda, clique em Tópicos da Ajuda no menu Ajuda.", "For Help, click Help Topics on the Help Menu.")
  const [tool, setTool] = useState<Tool>('pencil')
  const [fg, setFg] = useState('#000000')
  const [bg, setBg] = useState('#ffffff')
  const [size, setSize] = useState(2)
  const [fontFamily, setFontFamily] = useState('Arial')
  const [fontSize, setFontSize] = useState(18)
  const [fontBold, setFontBold] = useState(false)
  const [fontItalic, setFontItalic] = useState(false)
  const [fontUnderline, setFontUnderline] = useState(false)
  const [shapeMode, setShapeMode] = useState<ShapeMode>('outline')
  const [transparent, setTransparent] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [fileName, setFileName] = useState(untitled)
  const [coords, setCoords] = useState('')
  const [notice, setNotice] = useState('')
  const [canvasSize, setCanvasSize] = useState({ width: 420, height: 310 })
  const resizing = useRef<{ dir: string; x: number; y: number; w: number; h: number } | null>(null)
  const keep = useRef<ImageData | null>(null)

  const ctxOf = () => canvasRef.current?.getContext('2d') ?? null

  const pushUndo = () => {
    const canvas = canvasRef.current
    const ctx = ctxOf()
    if (!canvas || !ctx) return
    undoStack.current = [...undoStack.current.slice(-19), ctx.getImageData(0, 0, canvas.width, canvas.height)]
  }

  const restoreSnapshot = () => {
    const ctx = ctxOf()
    if (ctx && snapshot.current) ctx.putImageData(snapshot.current, 0, 0)
  }

  const remember = () => {
    const canvas = canvasRef.current
    const ctx = ctxOf()
    if (!canvas || !ctx) return
    keep.current = ctx.getImageData(0, 0, canvas.width, canvas.height)
  }

  useEffect(() => {
    setTitle(`${fileName} - Paint`)
  }, [fileName, setTitle])

  useEffect(() => {
    if (fileName === 'sem título' || fileName === 'untitled') setFileName(untitled)
  }, [fileName, untitled])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    keep.current = ctx.getImageData(0, 0, canvas.width, canvas.height)
    if (!payload.fileId) return
    const node = useVfs.getState().nodes[payload.fileId]
    if (!node) return
    setFileName(node.name.replace(/\.[^.]+$/, '') || node.name)
    if (!node.blobId) return
    void useVfs.getState().blobUrl(node.blobId).then((url) => {
      if (!url) return
      const image = new Image()
      image.onload = () => {
        canvas.width = image.width
        canvas.height = image.height
        setCanvasSize({ width: image.width, height: image.height })
        ctx.drawImage(image, 0, 0)
        keep.current = ctx.getImageData(0, 0, canvas.width, canvas.height)
      }
      image.src = url
    })
  }, [payload.fileId])

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || !keep.current) return
    if (keep.current.width !== canvas.width || keep.current.height !== canvas.height) return
    ctx.putImageData(keep.current, 0, 0)
  }, [canvasSize.width, canvasSize.height])

  const pos = (event: PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    }
  }

  const paintColor = (event: PointerEvent<HTMLCanvasElement>) => (event.button === 2 ? bg : fg)

  const flood = (x: number, y: number, color: string) => {
    const canvas = canvasRef.current
    const ctx = ctxOf()
    if (!canvas || !ctx) return
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const data = image.data
    const startIndex = (Math.floor(y) * canvas.width + Math.floor(x)) * 4
    const target = [data[startIndex], data[startIndex + 1], data[startIndex + 2], data[startIndex + 3]]
    const fill = hexToRgba(color)
    if (target.every((value, i) => value === fill[i])) return
    const stack: Point[] = [{ x: Math.floor(x), y: Math.floor(y) }]
    while (stack.length) {
      const point = stack.pop()!
      if (point.x < 0 || point.y < 0 || point.x >= canvas.width || point.y >= canvas.height) continue
      const i = (point.y * canvas.width + point.x) * 4
      if (data[i] !== target[0] || data[i + 1] !== target[1] || data[i + 2] !== target[2]) continue
      data[i] = fill[0]
      data[i + 1] = fill[1]
      data[i + 2] = fill[2]
      data[i + 3] = 255
      stack.push({ x: point.x + 1, y: point.y }, { x: point.x - 1, y: point.y }, { x: point.x, y: point.y + 1 }, { x: point.x, y: point.y - 1 })
    }
    ctx.putImageData(image, 0, 0)
    remember()
  }

  const spray = (x: number, y: number, color: string) => {
    const ctx = ctxOf()
    if (!ctx) return
    ctx.fillStyle = color
    for (let i = 0; i < 18; i += 1) {
      const angle = Math.random() * Math.PI * 2
      const radius = Math.random() * (size * 4)
      ctx.fillRect(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, 1, 1)
    }
  }

  const strokePath = (from: Point, to: Point, color: string, width: number) => {
    const ctx = ctxOf()
    if (!ctx) return
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(from.x, from.y)
    ctx.lineTo(to.x, to.y)
    ctx.stroke()
  }

  const drawShape = (from: Point, to: Point, color: string, fillColor: string) => {
    const ctx = ctxOf()
    if (!ctx) return
    const x = Math.min(from.x, to.x)
    const y = Math.min(from.y, to.y)
    const w = Math.abs(to.x - from.x)
    const h = Math.abs(to.y - from.y)
    ctx.lineWidth = size
    ctx.strokeStyle = color
    ctx.fillStyle = fillColor
    ctx.beginPath()
    if (tool === 'line') {
      ctx.moveTo(from.x, from.y)
      ctx.lineTo(to.x, to.y)
      ctx.stroke()
      return
    }
    if (tool === 'curve') {
      ctx.moveTo(from.x, from.y)
      ctx.quadraticCurveTo((from.x + to.x) / 2, from.y - h, to.x, to.y)
      ctx.stroke()
      return
    }
    if (tool === 'rect' || tool === 'select' || tool === 'free') ctx.rect(x, y, w, h)
    if (tool === 'roundrect') ctx.roundRect(x, y, w, h, 12)
    if (tool === 'ellipse') ctx.ellipse(x + w / 2, y + h / 2, Math.max(1, w / 2), Math.max(1, h / 2), 0, 0, Math.PI * 2)
    if (tool === 'select' || tool === 'free') {
      ctx.setLineDash([3, 2])
      ctx.strokeStyle = '#000'
      ctx.stroke()
      ctx.setLineDash([])
      return
    }
    if (shapeMode !== 'outline') ctx.fill()
    if (shapeMode !== 'fill') ctx.stroke()
  }

  const clearCanvas = () => {
    const canvas = canvasRef.current
    const ctx = ctxOf()
    if (!canvas || !ctx) return
    pushUndo()
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    remember()
  }

  const undo = () => {
    const canvas = canvasRef.current
    const ctx = ctxOf()
    const previous = undoStack.current.pop()
    if (!canvas || !ctx || !previous) return
    canvas.width = previous.width
    canvas.height = previous.height
    setCanvasSize({ width: previous.width, height: previous.height })
    ctx.putImageData(previous, 0, 0)
    keep.current = previous
  }

  const invert = () => {
    const canvas = canvasRef.current
    const ctx = ctxOf()
    if (!canvas || !ctx) return
    pushUndo()
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
    for (let i = 0; i < image.data.length; i += 4) {
      image.data[i] = 255 - image.data[i]
      image.data[i + 1] = 255 - image.data[i + 1]
      image.data[i + 2] = 255 - image.data[i + 2]
    }
    ctx.putImageData(image, 0, 0)
    remember()
  }

  const flip = (horizontal: boolean) => {
    const canvas = canvasRef.current
    const ctx = ctxOf()
    if (!canvas || !ctx) return
    pushUndo()
    const copy = document.createElement('canvas')
    copy.width = canvas.width
    copy.height = canvas.height
    copy.getContext('2d')?.drawImage(canvas, 0, 0)
    ctx.save()
    ctx.setTransform(horizontal ? -1 : 1, 0, 0, horizontal ? 1 : -1, horizontal ? canvas.width : 0, horizontal ? 0 : canvas.height)
    ctx.drawImage(copy, 0, 0)
    ctx.restore()
    remember()
  }

  const applyCanvasSize = (width: number, height: number) => {
    const canvas = canvasRef.current
    const ctx = ctxOf()
    if (!canvas || !ctx) return
    const nextW = Math.max(40, Math.round(width))
    const nextH = Math.max(40, Math.round(height))
    if (nextW === canvas.width && nextH === canvas.height) return
    const copy = document.createElement('canvas')
    copy.width = canvas.width
    copy.height = canvas.height
    copy.getContext('2d')?.drawImage(canvas, 0, 0)
    canvas.width = nextW
    canvas.height = nextH
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, nextW, nextH)
    ctx.drawImage(copy, 0, 0)
    keep.current = ctx.getImageData(0, 0, nextW, nextH)
    setCanvasSize({ width: nextW, height: nextH })
  }

  const resizeCanvas = (width: number, height: number) => {
    pushUndo()
    applyCanvasSize(width, height)
  }

  useEffect(() => {
    const move = (event: globalThis.PointerEvent) => {
      const state = resizing.current
      if (!state) return
      const dx = Math.round((event.clientX - state.x) / zoom)
      const dy = Math.round((event.clientY - state.y) / zoom)
      let width = state.w
      let height = state.h
      if (state.dir.includes('e')) width = state.w + dx
      if (state.dir.includes('s')) height = state.h + dy
      applyCanvasSize(width, height)
    }
    const up = () => {
      if (!resizing.current) return
      resizing.current = null
      remember()
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  }, [zoom])

  const save = async () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const data = canvas.toDataURL('image/png')
    const blobId = createId('blob')
    await getRepositories().blobs.put({ id: blobId, data })
    const name = fileName === untitled ? `${untitled}.png` : `${fileName}.png`
    const created = useVfs.getState().mkfile(ROOT_IDS.pictures, name, useClock.getState().currentDateString(), '')
    if (!created) return
    const node = useVfs.getState().nodes[created.id]
    if (!node) return
    useVfs.setState({
      nodes: {
        ...useVfs.getState().nodes,
        [created.id]: { ...node, blobId, mime: 'image/png', size: data.length },
      },
    })
    setFileName(created.name.replace(/\.[^.]+$/, ''))
    setNotice(pt ? `Figura salva em Minhas imagens como ${created.name}.` : `Picture saved in My Pictures as ${created.name}.`)
  }

  const openFile = (file: File) => {
    const canvas = canvasRef.current
    const ctx = ctxOf()
    if (!canvas || !ctx) return
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      pushUndo()
      canvas.width = image.width
      canvas.height = image.height
      setCanvasSize({ width: image.width, height: image.height })
      ctx.drawImage(image, 0, 0)
      keep.current = ctx.getImageData(0, 0, canvas.width, canvas.height)
      setFileName(file.name.replace(/\.[^.]+$/, ''))
      URL.revokeObjectURL(url)
    }
    image.src = url
  }

  const onDown = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    const ctx = ctxOf()
    if (!canvas || !ctx) return
    canvas.setPointerCapture(event.pointerId)
    const point = pos(event)
    const color = paintColor(event)
    setCoords(`${Math.round(point.x)}, ${Math.round(point.y)}px`)
    if (tool === 'fill') {
      pushUndo()
      flood(point.x, point.y, color)
      return
    }
    if (tool === 'pick') {
      const pixel = ctx.getImageData(Math.floor(point.x), Math.floor(point.y), 1, 1).data
      const hex = rgbToHex(pixel[0], pixel[1], pixel[2])
      if (event.button === 2) setBg(hex)
      else setFg(hex)
      return
    }
    if (tool === 'zoom') {
      setZoom((value) => (event.button === 2 ? Math.max(1, value / 2) : Math.min(8, value * 2)))
      return
    }
    if (tool === 'text') {
      const value = window.prompt('Texto')
      if (!value) return
      pushUndo()
      ctx.fillStyle = color
      ctx.font = `${fontItalic ? 'italic ' : ''}${fontBold ? 'bold ' : ''}${fontSize}px ${fontFamily}`
      ctx.fillText(value, point.x, point.y)
      if (fontUnderline) {
        const width = ctx.measureText(value).width
        ctx.fillRect(point.x, point.y + 2, width, 1)
      }
      remember()
      return
    }
    pushUndo()
    drawing.current = true
    start.current = point
    last.current = point
    snapshot.current = ctx.getImageData(0, 0, canvas.width, canvas.height)
    if (tool === 'pencil' || tool === 'brush' || tool === 'eraser') {
      strokePath(point, { x: point.x + 0.1, y: point.y }, tool === 'eraser' ? bg : color, tool === 'pencil' ? 1 : size * (tool === 'eraser' ? 4 : 2))
    }
    if (tool === 'airbrush') {
      spray(point.x, point.y, color)
      sprayTimer.current = window.setInterval(() => spray(last.current.x, last.current.y, color), 30)
    }
    if (tool === 'polygon') {
      poly.current = [...poly.current, point]
    }
  }

  const onMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const point = pos(event)
    setCoords(`${Math.round(point.x)}, ${Math.round(point.y)}px`)
    if (!drawing.current) return
    const color = event.buttons === 2 ? bg : fg
    if (tool === 'pencil' || tool === 'brush' || tool === 'eraser') {
      strokePath(last.current, point, tool === 'eraser' ? bg : color, tool === 'pencil' ? 1 : size * (tool === 'eraser' ? 4 : 2))
      last.current = point
      return
    }
    if (tool === 'airbrush') {
      last.current = point
      return
    }
    if (tool === 'polygon') return
    restoreSnapshot()
    drawShape(start.current, point, color, event.buttons === 2 ? fg : bg)
  }

  const onUp = (event: PointerEvent<HTMLCanvasElement>) => {
    if (sprayTimer.current) {
      window.clearInterval(sprayTimer.current)
      sprayTimer.current = 0
    }
    if (!drawing.current) return
    const point = pos(event)
    const color = event.button === 2 ? bg : fg
    if (tool === 'polygon') {
      restoreSnapshot()
      const ctx = ctxOf()
      if (ctx && poly.current.length > 1) {
        ctx.strokeStyle = color
        ctx.lineWidth = size
        ctx.beginPath()
        ctx.moveTo(poly.current[0].x, poly.current[0].y)
        poly.current.slice(1).forEach((item) => ctx.lineTo(item.x, item.y))
        ctx.stroke()
      }
      drawing.current = false
      remember()
      return
    }
    if (tool !== 'pencil' && tool !== 'brush' && tool !== 'eraser' && tool !== 'airbrush') {
      restoreSnapshot()
      drawShape(start.current, point, color, event.button === 2 ? fg : bg)
    }
    drawing.current = false
    remember()
  }

  const finishPolygon = () => {
    const ctx = ctxOf()
    if (!ctx || poly.current.length < 3) {
      poly.current = []
      return
    }
    restoreSnapshot()
    ctx.beginPath()
    ctx.moveTo(poly.current[0].x, poly.current[0].y)
    poly.current.slice(1).forEach((item) => ctx.lineTo(item.x, item.y))
    ctx.closePath()
    ctx.fillStyle = bg
    ctx.strokeStyle = fg
    ctx.lineWidth = size
    if (shapeMode !== 'outline') ctx.fill()
    if (shapeMode !== 'fill') ctx.stroke()
    poly.current = []
    remember()
  }

  return (
    <div className="app-paint paint-xp">
      <MenuBar
        menus={[
          {
            label: 'Arquivo',
            items: [
              {
                label: 'Novo',
                onClick: () => {
                  clearCanvas()
                  setFileName(untitled)
                  setNotice('')
                },
              },
              { label: 'Abrir...', onClick: () => fileRef.current?.click() },
              { label: 'Salvar', onClick: () => void save() },
              { separator: true, label: '' },
              { label: 'Sair', onClick: () => useWindows.getState().close(windowId) },
            ],
          },
          {
            label: 'Editar',
            items: [
              { label: 'Desfazer', onClick: undo },
              { separator: true, label: '' },
              { label: 'Limpar imagem', onClick: clearCanvas },
            ],
          },
          {
            label: 'Exibir',
            items: [
              { label: 'Tamanho normal', onClick: () => setZoom(1) },
              { label: 'Ampliar', onClick: () => setZoom((value) => Math.min(8, value * 2)) },
            ],
          },
          {
            label: 'Imagem',
            items: [
              { label: 'Inverter cores', onClick: invert },
              { label: 'Inverter horizontalmente', onClick: () => flip(true) },
              { label: 'Inverter verticalmente', onClick: () => flip(false) },
              {
                label: 'Atributos...',
                onClick: () => {
                  const width = Number(window.prompt('Largura', String(canvasSize.width)))
                  const height = Number(window.prompt('Altura', String(canvasSize.height)))
                  if (width && height) resizeCanvas(width, height)
                },
              },
              { label: 'Limpar imagem', onClick: clearCanvas },
            ],
          },
          {
            label: 'Cores',
            items: [
              {
                label: 'Editar cores...',
                onClick: () => {
                  const next = window.prompt('Cor principal (#RRGGBB)', fg)
                  if (next && /^#[0-9a-fA-F]{6}$/.test(next)) setFg(next)
                },
              },
            ],
          },
          {
            label: 'Ajuda',
            items: [
              { label: 'Tópicos da Ajuda', onClick: () => window.alert('Use a caixa de ferramentas à esquerda, a paleta abaixo e o botão direito para a cor de fundo.') },
              { label: 'Sobre o Paint', onClick: () => window.alert('Paint\nEditor de imagens do Retro XP.') },
            ],
          },
        ]}
      />
      <div className="paint-main">
        <aside className="paint-tools">
          <div className="paint-tool-grid">
            {TOOLS.map((item) => (
              <button
                key={item.id}
                type="button"
                title={item.label}
                className={tool === item.id ? 'active' : ''}
                onClick={() => {
                  setTool(item.id)
                  poly.current = []
                  setNotice('')
                }}
              >
                <ToolIcon id={item.id} />
              </button>
            ))}
          </div>
          <div className="paint-options">
            {(tool === 'brush' || tool === 'eraser' || tool === 'airbrush' || tool === 'line' || tool === 'curve') &&
              [1, 2, 3, 4].map((value) => (
                <button key={value} type="button" className={size === value ? 'active' : ''} onClick={() => setSize(value)}>
                  <i style={{ height: value * 2 }} />
                </button>
              ))}
            {(tool === 'rect' || tool === 'ellipse' || tool === 'roundrect' || tool === 'polygon') &&
              (['outline', 'both', 'fill'] as ShapeMode[]).map((mode) => (
                <button key={mode} type="button" className={shapeMode === mode ? 'active' : ''} onClick={() => setShapeMode(mode)}>
                  {mode === 'outline' ? '□' : mode === 'both' ? '▣' : '■'}
                </button>
              ))}
            {tool === 'zoom' &&
              [1, 2, 6, 8].map((value) => (
                <button key={value} type="button" className={zoom === value ? 'active' : ''} onClick={() => setZoom(value)}>
                  {value}x
                </button>
              ))}
          </div>
          <div className="paint-trans">
            <button
              type="button"
              title={uiPair(language, "Fundo opaco", "Opaque background")}
              className={!transparent ? 'active' : ''}
              onClick={() => setTransparent(false)}
            >
              <TransIcon clear={false} />
            </button>
            <button
              type="button"
              title={uiPair(language, "Fundo transparente", "Transparent background")}
              className={transparent ? 'active' : ''}
              onClick={() => setTransparent(true)}
            >
              <TransIcon clear />
            </button>
          </div>
        </aside>
        <div className="paint-stage" onPointerLeave={() => setCoords('')}>
          <div
            className="paint-canvas-wrap"
            style={{ width: canvasSize.width * zoom + 6, height: canvasSize.height * zoom + 6 }}
          >
            <canvas
              ref={canvasRef}
              width={canvasSize.width}
              height={canvasSize.height}
              style={{ width: canvasSize.width * zoom, height: canvasSize.height * zoom }}
              onContextMenu={(event) => event.preventDefault()}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onDoubleClick={finishPolygon}
            />
            {(['e', 's', 'se'] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                className={`paint-handle ${dir}`}
                aria-label={uiPair(language, "Redimensionar tela", "Resize canvas")}
                onPointerDown={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  pushUndo()
                  resizing.current = {
                    dir,
                    x: event.clientX,
                    y: event.clientY,
                    w: canvasSize.width,
                    h: canvasSize.height,
                  }
                }}
              />
            ))}
          </div>
        </div>
      </div>
      <div className="paint-colors">
        <div className="paint-fgbg">
          <span className="paint-bg" style={{ background: bg }} />
          <span className="paint-fg" style={{ background: fg }} />
        </div>
        <div className="paint-palette">
          {PALETTE.map((color) => (
            <button
              key={color}
              type="button"
              title={color}
              style={{ background: color }}
              onClick={() => setFg(color)}
              onContextMenu={(event) => {
                event.preventDefault()
                setBg(color)
              }}
            />
          ))}
        </div>
      </div>
      {tool === 'text' && (
        <div className="paint-fonts">
          <strong>Fontes</strong>
          <select value={fontFamily} onChange={(event) => setFontFamily(event.target.value)}>
            <option>Arial</option>
            <option>Tahoma</option>
            <option>Courier New</option>
          </select>
          <select value={fontSize} onChange={(event) => setFontSize(Number(event.target.value))}>
            <option value={10}>10</option>
            <option value={12}>12</option>
            <option value={18}>18</option>
            <option value={24}>24</option>
          </select>
          <button type="button" className={fontBold ? 'active' : ''} onClick={() => setFontBold((value) => !value)}>
            N
          </button>
          <button type="button" className={fontItalic ? 'active' : ''} onClick={() => setFontItalic((value) => !value)}>
            I
          </button>
          <button type="button" className={fontUnderline ? 'active' : ''} onClick={() => setFontUnderline((value) => !value)}>
            S
          </button>
        </div>
      )}
      <div className="paint-status status-bar">
        <p className="status-bar-field">{notice || helpStatus}</p>
        {coords ? <p className="status-bar-field paint-coords">{coords}</p> : null}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) openFile(file)
          event.target.value = ''
        }}
      />
    </div>
  )
}
