import { useEffect, useRef, useState } from 'react'
import type { AppLaunchContext } from '../types'
import { FileDialog, OfficeChrome, type OfficeTheme } from '../../office/OfficeChrome'
import { emptyDeck, newId, type Deck, type SlideObject } from '../../office/models'
import { deckToPptx, pptxToDeck } from '../../office/ooxml'
import { readImageFile, useOfficeShortcuts } from '../../office/shortcuts'
import { createOfficeFile, downloadBlob, readNodeBlob, saveOfficeNode } from '../../office/storage'
import { useVfs } from '../../os/vfs/store'
import { setCloseGuard } from '../../os/window-manager/closeGuard'
import '../../office/office.css'

const TABS = ['Início', 'Inserir', 'Design', 'Animações', 'Apresentação', 'Revisão', 'Exibir']

export function SlidesApp({ payload, setTitle, windowId }: AppLaunchContext) {
  const [deck, setDeck] = useState<Deck>(() => emptyDeck())
  const [fileId, setFileId] = useState(payload.fileId ?? '')
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState('')
  const [tab, setTab] = useState('Início')
  const [theme, setTheme] = useState<OfficeTheme>('azul')
  const [dirty, setDirty] = useState(false)
  const [dialog, setDialog] = useState<'open' | 'save' | 'print' | null>(null)
  const [present, setPresent] = useState(false)
  const [zoom, setZoom] = useState(100)
  const imageInput = useRef<HTMLInputElement>(null)
  const saveRef = useRef<() => Promise<void>>(async () => undefined)
  const past = useRef<Deck[]>([])
  const future = useRef<Deck[]>([])
  const drag = useRef<{ id: string; dx: number; dy: number; mode: 'move' | 'resize' } | null>(null)
  const slide = deck.slides[index] ?? deck.slides[0]

  const load = async (id: string) => {
    const node = useVfs.getState().nodes[id]
    if (!node) return
    if (node.content.trim().startsWith('{')) setDeck(JSON.parse(node.content) as Deck)
    else {
      const blob = await readNodeBlob(node)
      if (blob && node.name.toLowerCase().endsWith('.pptx')) setDeck(await pptxToDeck(blob, node.name))
    }
    setFileId(id)
    setDirty(false)
    setTitle(`${node.name} - Apresentação`)
  }

  useEffect(() => {
    if (payload.fileId) void load(payload.fileId)
    else setTitle('Apresentação - Apresentação')
  }, [payload.fileId])

  useEffect(() => {
    setCloseGuard(windowId, () => !dirty || window.confirm('Há alterações não salvas. Fechar mesmo assim?'))
    return () => setCloseGuard(windowId, null)
  }, [dirty, windowId])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'F5') { event.preventDefault(); setPresent(true) }
      if (!present) return
      if (event.key === 'Escape') setPresent(false)
      if (event.key === 'ArrowRight' || event.key === ' ') setIndex((value) => Math.min(deck.slides.length - 1, value + 1))
      if (event.key === 'ArrowLeft') setIndex((value) => Math.max(0, value - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [present, deck.slides.length])

  const remember = (next: Deck) => {
    past.current = [...past.current.slice(-40), JSON.parse(JSON.stringify(deck)) as Deck]
    future.current = []
    setDeck(next)
    setDirty(true)
  }

  const undo = () => {
    const prev = past.current.pop()
    if (!prev) return
    future.current.push(JSON.parse(JSON.stringify(deck)) as Deck)
    setDeck(prev)
    setDirty(true)
  }

  const redo = () => {
    const next = future.current.pop()
    if (!next) return
    past.current.push(JSON.parse(JSON.stringify(deck)) as Deck)
    setDeck(next)
    setDirty(true)
  }

  const updateSlide = (patch: Partial<typeof slide>, record = true) => {
    const next = { ...deck, slides: deck.slides.map((item, i) => (i === index ? { ...item, ...patch } : item)) }
    if (record) remember(next)
    else {
      setDeck(next)
      setDirty(true)
    }
  }

  const save = async (asName?: string, folderId?: string) => {
    let id = fileId
    if (!id || asName) {
      const created = createOfficeFile(folderId ?? '', asName ?? 'Apresentacao.pptx', deck)
      if (!created) return
      id = created.id
      setFileId(id)
    }
    await saveOfficeNode(id, deck, deckToPptx(deck), asName)
    setDirty(false)
    setTitle(`${asName ?? useVfs.getState().nodes[id]?.name ?? 'Apresentacao'} - Apresentação`)
  }
  useEffect(() => {
    saveRef.current = () => save()
  })

  useEffect(() => {
    if (!dirty || !fileId) return
    const timer = window.setTimeout(() => void saveRef.current(), 1800)
    return () => window.clearTimeout(timer)
  }, [dirty, deck, fileId])

  useOfficeShortcuts({ save: () => void saveRef.current(), print: () => window.print() })

  const patchObject = (id: string, patch: Partial<SlideObject>) => {
    updateSlide({ objects: slide.objects.map((item) => item.id === id ? { ...item, ...patch } : item) })
  }

  const canvas = (
    <div
      className={`slide-canvas ${slide.transition === 'fade' ? 'fade' : ''} ${slide.transition === 'push' ? 'push' : ''}`}
      style={{ background: slide.background }}
      onClick={() => present && setIndex((value) => Math.min(deck.slides.length - 1, value + 1))}
      onMouseMove={(event) => {
        if (!drag.current || present) return
        const box = event.currentTarget.getBoundingClientRect()
        const x = event.clientX - box.left
        const y = event.clientY - box.top
        if (drag.current.mode === 'move') updateSlide({ objects: slide.objects.map((item) => item.id === drag.current!.id ? { ...item, x: x - drag.current!.dx, y: y - drag.current!.dy } : item) }, false)
        else updateSlide({ objects: slide.objects.map((item) => item.id === drag.current!.id ? { ...item, w: Math.max(40, x - drag.current!.dx), h: Math.max(24, y - drag.current!.dy) } : item) }, false)
      }}
      onMouseUp={() => { drag.current = null }}
    >
      {slide.objects.map((object) => (
        <div
          key={object.id}
          className={`slide-obj ${selected === object.id ? 'selected' : ''} ${object.shape === 'triangle' ? 'triangle' : ''}`}
          style={{ left: object.x, top: object.y, width: object.w, height: object.h, background: object.fill, color: object.color, fontSize: object.fontSize, fontWeight: object.bold ? 700 : 400, borderRadius: object.shape === 'ellipse' ? '50%' : 0, transform: `rotate(${object.rotate ?? 0}deg)` }}
          onClick={(event) => { event.stopPropagation(); setSelected(object.id) }}
          onMouseDown={(event) => {
            if (present) return
            const box = event.currentTarget.getBoundingClientRect()
            drag.current = { id: object.id, dx: event.clientX - box.left, dy: event.clientY - box.top, mode: 'move' }
          }}
        >
          {object.type === 'image' && object.src ? <img src={object.src} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : object.type === 'table' ? (
            <table className="slide-table"><tbody>{(object.table ?? [['', ''], ['', '']]).map((line, rowIndex) => <tr key={rowIndex}>{line.map((cell, colIndex) => <td key={colIndex}>{present ? cell : <input value={cell} onChange={(event) => patchObject(object.id, { table: (object.table ?? []).map((entry, r) => entry.map((value, c) => r === rowIndex && c === colIndex ? event.target.value : value)) })} />}</td>)}</tr>)}</tbody></table>
          ) : object.type === 'chart' ? (
            <svg viewBox="0 0 160 90" width="100%" height="100%" role="img" aria-label="Gráfico">
              {(object.chart ?? [3, 5, 2, 6]).map((value, index, list) => {
                const max = Math.max(1, ...list)
                const h = (value / max) * 70
                return <rect key={index} x={12 + index * 36} y={80 - h} width={24} height={h} fill="#f4b183" />
              })}
            </svg>
          ) : present ? object.text : (
            <textarea value={object.text ?? ''} onChange={(event) => patchObject(object.id, { text: event.target.value })} style={{ width: '100%', height: '100%', border: 0, background: 'transparent', color: 'inherit', font: 'inherit', resize: 'none' }} />
          )}
          {selected === object.id && !present && (
            <span
              className="slide-handle"
              onMouseDown={(event) => {
                event.stopPropagation()
                drag.current = { id: object.id, dx: object.x, dy: object.y, mode: 'resize' }
              }}
            />
          )}
        </div>
      ))}
    </div>
  )

  const groups = () => {
    if (tab === 'Início') return [
      { name: 'Slides', body: <>
        <button type="button" onClick={() => { remember({ ...deck, slides: [...deck.slides, { ...emptyDeck().slides[0], id: newId('sl'), objects: emptyDeck().slides[0].objects.map((object) => ({ ...object, id: newId('o'), text: 'Novo slide' })) }] }); setIndex(deck.slides.length) }}>Novo slide</button>
        <button type="button" onClick={() => { if (deck.slides.length < 2) return; remember({ ...deck, slides: deck.slides.filter((_, i) => i !== index) }); setIndex(Math.max(0, index - 1)) }}>Excluir slide</button>
        <button type="button" onClick={() => {
          const copy = { ...slide, id: newId('sl'), objects: slide.objects.map((object) => ({ ...object, id: newId('o') })) }
          const slides = [...deck.slides]
          slides.splice(index + 1, 0, copy)
          remember({ ...deck, slides })
          setIndex(index + 1)
        }}>Duplicar slide</button>
      </> },
      { name: 'Fonte', body: <button type="button" onClick={() => updateSlide({ objects: slide.objects.map((object) => object.id === selected ? { ...object, bold: !object.bold } : object) })}>N</button> },
      { name: 'Organizar', body: <>
        <button type="button" onClick={() => selected && patchObject(selected, { rotate: ((slide.objects.find((item) => item.id === selected)?.rotate ?? 0) + 15) % 360 })}>Girar</button>
        <button type="button" onClick={() => selected && updateSlide({ objects: slide.objects.filter((item) => item.id !== selected) })}>Excluir objeto</button>
        <button type="button" onClick={() => selected && patchObject(selected, { x: 40 })}>Esquerda</button>
        <button type="button" onClick={() => selected && patchObject(selected, { x: 360 })}>Centro</button>
        <button type="button" onClick={() => selected && patchObject(selected, { x: 680 })}>Direita</button>
      </> },
    ]
    if (tab === 'Inserir') return [
      { name: 'Texto', body: <button type="button" onClick={() => updateSlide({ objects: [...slide.objects, { id: newId('o'), type: 'text', x: 80, y: 260, w: 400, h: 60, text: 'Texto', fill: 'transparent', color: '#ffffff', fontSize: 20 }] })}>Caixa de texto</button> },
      { name: 'Formas', body: <>
        <button type="button" onClick={() => updateSlide({ objects: [...slide.objects, { id: newId('o'), type: 'shape', shape: 'rect', x: 120, y: 280, w: 160, h: 90, text: '', fill: '#f4b183', color: '#000', fontSize: 14 }] })}>Retângulo</button>
        <button type="button" onClick={() => updateSlide({ objects: [...slide.objects, { id: newId('o'), type: 'shape', shape: 'ellipse', x: 320, y: 280, w: 120, h: 120, text: '', fill: '#9dc3e6', color: '#000', fontSize: 14 }] })}>Elipse</button>
        <button type="button" onClick={() => updateSlide({ objects: [...slide.objects, { id: newId('o'), type: 'shape', shape: 'triangle', x: 460, y: 280, w: 120, h: 100, text: '', fill: '#c5e0b4', color: '#000', fontSize: 14 }] })}>Triângulo</button>
      </> },
      { name: 'Layout', body: <>
        <button type="button" onClick={() => updateSlide({ objects: [
          { id: newId('o'), type: 'text', x: 60, y: 40, w: 840, h: 70, text: 'Título', fill: 'transparent', color: '#ffffff', fontSize: 32, bold: true },
          { id: newId('o'), type: 'text', x: 60, y: 140, w: 840, h: 280, text: 'Conteúdo', fill: 'transparent', color: '#ffffff', fontSize: 20 },
        ] })}>Título e texto</button>
        <button type="button" onClick={() => updateSlide({ objects: [
          { id: newId('o'), type: 'text', x: 80, y: 180, w: 800, h: 90, text: 'Título da apresentação', fill: 'transparent', color: '#ffffff', fontSize: 36, bold: true },
        ] })}>Só título</button>
      </> },
      { name: 'Imagens', body: <button type="button" onClick={() => imageInput.current?.click()}>Imagem</button> },
      { name: 'Tabela', body: <button type="button" onClick={() => updateSlide({ objects: [...slide.objects, { id: newId('o'), type: 'table', x: 80, y: 160, w: 360, h: 140, text: '', fill: '#ffffff', color: '#111', fontSize: 14, table: [['Título', 'Valor'], ['Item', '0']] }] })}>Tabela 2×2</button> },
      { name: 'Gráfico', body: <button type="button" onClick={() => updateSlide({ objects: [...slide.objects, { id: newId('o'), type: 'chart', x: 480, y: 160, w: 280, h: 160, text: '', fill: 'transparent', color: '#111', fontSize: 14, chart: [3, 5, 2, 6] }] })}>Colunas</button> },
    ]
    if (tab === 'Design') return [
      { name: 'Temas', body: <>
        <button type="button" onClick={() => remember({ ...deck, slides: deck.slides.map((item) => ({ ...item, background: '#1f4e79' })) })}>Azul</button>
        <button type="button" onClick={() => remember({ ...deck, slides: deck.slides.map((item) => ({ ...item, background: '#f4f1ea' })) })}>Claro</button>
        <button type="button" onClick={() => remember({ ...deck, slides: deck.slides.map((item) => ({ ...item, background: '#222' })) })}>Escuro</button>
      </> },
    ]
    if (tab === 'Animações') return [
      { name: 'Transição', body: <button type="button" onClick={() => updateSlide({ transition: slide.transition === 'none' ? 'fade' : slide.transition === 'fade' ? 'push' : 'none' })}>{slide.transition}</button> },
    ]
    if (tab === 'Apresentação') return [
      { name: 'Iniciar', body: <>
        <button type="button" onClick={() => { setIndex(0); setPresent(true) }}>Do começo</button>
        <button type="button" onClick={() => setPresent(true)}>Do slide atual</button>
      </> },
    ]
    if (tab === 'Revisão') return [
      { name: 'Comentários', body: <button type="button" onClick={() => updateSlide({ notes: `${slide.notes}\nComentário: ${window.prompt('Comentário') ?? ''}` })}>Anotar</button> },
    ]
    return [{ name: 'Modos', body: <span>{index + 1} / {deck.slides.length}</span> }]
  }

  return (
    <>
      <OfficeChrome theme={theme} onTheme={setTheme} tabs={TABS} tab={tab} onTab={setTab} groups={groups()} status={<span>{dirty ? 'Alterado' : 'Salvo'}</span>} onNew={() => { setDeck(emptyDeck()); setFileId(''); setIndex(0) }} onOpen={() => setDialog('open')} onSave={() => void save()} onSaveAs={() => setDialog('save')} onPrint={() => setDialog('print')} onExport={() => downloadBlob('apresentacao.pptx', deckToPptx(deck))} onUndo={undo} onRedo={redo} zoom={zoom} onZoom={setZoom}>
        <div className="office-body">
          <div className="slide-thumbs">
            {deck.slides.map((item, i) => <button key={item.id} type="button" className={i === index ? 'active' : ''} onClick={() => setIndex(i)}><span className="slide-mini" style={{ background: item.background }} />{i + 1}. {item.objects[0]?.text || 'Slide'}</button>)}
          </div>
          <div className="slide-stage" style={{ zoom: zoom / 100 }}>
            {canvas}
            <div className="slide-notes"><textarea value={slide.notes} onChange={(event) => updateSlide({ notes: event.target.value })} placeholder="Notas do apresentador" /></div>
          </div>
        </div>
      </OfficeChrome>
      <input ref={imageInput} type="file" accept="image/*" hidden onChange={(event) => {
        const file = event.target.files?.[0]
        if (!file) return
        void readImageFile(file).then((src) => updateSlide({ objects: [...slide.objects, { id: newId('o'), type: 'image', x: 180, y: 140, w: 280, h: 180, text: '', fill: 'transparent', color: '#fff', fontSize: 14, src }] }))
        event.target.value = ''
      }} />
      {present && <div className="present-layer">{canvas}</div>}
      {dialog === 'open' && <FileDialog title="Abrir" mode="open" initialName="" accept={(node) => /\.(pptx|odp)$/i.test(node.name) || node.mime.includes('apresentacao')} onClose={() => setDialog(null)} onConfirm={(_f, _n, node) => { if (node) void load(node.id); setDialog(null) }} />}
      {dialog === 'save' && <FileDialog title="Salvar como" mode="save" initialName="Apresentacao.pptx" accept={() => false} onClose={() => setDialog(null)} onConfirm={(folderId, name) => { void save(name, folderId); setDialog(null) }} />}
      {dialog === 'print' && (
        <div className="office-dialog"><div className="office-dialog-card">
          <strong>Visualização de impressão</strong>
          {deck.slides.map((item, i) => <p key={item.id}>{i + 1}. {item.objects.map((object) => object.text).filter(Boolean).join(' · ') || 'Slide'}</p>)}
          <button type="button" onClick={() => window.print()}>Imprimir</button>
          <button type="button" onClick={() => setDialog(null)}>Fechar</button>
        </div></div>
      )}
    </>
  )
}
