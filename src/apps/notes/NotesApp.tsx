import { useEffect, useRef, useState } from 'react'
import type { AppLaunchContext } from '../types'
import { FileDialog, OfficeChrome, type OfficeTheme } from '../../office/OfficeChrome'
import { emptyNotebook, newId, type Notebook } from '../../office/models'
import { readImageFile, useOfficeShortcuts } from '../../office/shortcuts'
import { createOfficeFile, saveOfficeNode } from '../../office/storage'
import { useVfs } from '../../os/vfs/store'
import { setCloseGuard } from '../../os/window-manager/closeGuard'
import '../../office/office.css'

export function NotesApp({ payload, setTitle, windowId }: AppLaunchContext) {
  const [book, setBook] = useState<Notebook>(() => emptyNotebook())
  const [fileId, setFileId] = useState(payload.fileId ?? '')
  const [section, setSection] = useState(0)
  const [page, setPage] = useState(0)
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState('Início')
  const [theme, setTheme] = useState<OfficeTheme>('azul')
  const [dirty, setDirty] = useState(false)
  const [dialog, setDialog] = useState<'open' | 'save' | null>(null)
  const [zoom, setZoom] = useState(100)
  const imageInput = useRef<HTMLInputElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const saveRef = useRef<() => Promise<void>>(async () => undefined)
  const past = useRef<Notebook[]>([])
  const future = useRef<Notebook[]>([])
  const current = book.sections[section]?.pages[page]

  const remember = (next: Notebook) => {
    past.current = [...past.current.slice(-40), JSON.parse(JSON.stringify(book)) as Notebook]
    future.current = []
    setBook(next)
    setDirty(true)
  }

  const undo = () => {
    const prev = past.current.pop()
    if (!prev) return
    future.current.push(JSON.parse(JSON.stringify(book)) as Notebook)
    setBook(prev)
    setDirty(true)
  }

  const redo = () => {
    const next = future.current.pop()
    if (!next) return
    past.current.push(JSON.parse(JSON.stringify(book)) as Notebook)
    setBook(next)
    setDirty(true)
  }

  useEffect(() => {
    const node = payload.fileId ? useVfs.getState().nodes[payload.fileId] : undefined
    if (node?.content.trim().startsWith('{')) {
      setBook(JSON.parse(node.content) as Notebook)
      setFileId(node.id)
      setTitle(`${node.name} - Caderno`)
    } else setTitle('Caderno - Caderno')
  }, [payload.fileId, setTitle])

  useEffect(() => {
    setCloseGuard(windowId, () => !dirty || window.confirm('Há alterações não salvas. Fechar mesmo assim?'))
    return () => setCloseGuard(windowId, null)
  }, [dirty, windowId])

  const save = async (asName?: string, folderId?: string) => {
    let id = fileId
    if (!id || asName) {
      const created = createOfficeFile(folderId ?? '', asName ?? 'Caderno.cad', book)
      if (!created) return
      id = created.id
      setFileId(id)
    }
    await saveOfficeNode(id, book, new Blob([JSON.stringify(book)], { type: 'application/json' }), asName)
    setDirty(false)
    setTitle(`${asName ?? useVfs.getState().nodes[id]?.name ?? 'Caderno'} - Caderno`)
  }
  useEffect(() => {
    saveRef.current = () => save()
  })

  useEffect(() => {
    if (!dirty || !fileId) return
    const timer = window.setTimeout(() => void saveRef.current(), 1800)
    return () => window.clearTimeout(timer)
  }, [dirty, book, fileId])

  useOfficeShortcuts({ save: () => void saveRef.current(), print: () => window.print() })

  const updatePage = (patch: Partial<NonNullable<typeof current>>) => {
    if (!current) return
    remember({
      ...book,
      sections: book.sections.map((item, i) => i === section ? { ...item, pages: item.pages.map((entry, p) => p === page ? { ...entry, ...patch } : entry) } : item),
    })
  }

  const hits = book.sections.flatMap((item) => item.pages.filter((entry) => `${entry.title} ${entry.body} ${entry.category}`.toLowerCase().includes(query.toLowerCase())).map((entry) => entry.title))

  const groups = () => {
    if (tab === 'Inserir') {
      return [
        { name: 'Imagens', body: <button type="button" onClick={() => imageInput.current?.click()}>Imagem</button> },
        { name: 'Arquivos', body: <button type="button" onClick={() => fileInput.current?.click()}>Anexar</button> },
        { name: 'Tarefas', body: <button type="button" onClick={() => current && updatePage({ tasks: [...current.tasks, { id: newId('t'), text: 'Nova tarefa', done: false }] })}>Lista</button> },
      ]
    }
    if (tab === 'Exibir') {
      return [{ name: 'Pesquisa', body: <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Pesquisar" /> }]
    }
    return [
      { name: 'Caderno', body: <>
        <button type="button" onClick={() => remember({ ...book, sections: [...book.sections, { id: newId('sec'), name: `Seção ${book.sections.length + 1}`, pages: [{ id: newId('p'), title: 'Nova página', body: '', tasks: [], images: [], category: '', attachments: [] }] }] })}>Nova seção</button>
        <button type="button" onClick={() => {
          const name = window.prompt('Nome da seção', book.sections[section]?.name ?? '')
          if (!name) return
          remember({ ...book, sections: book.sections.map((item, i) => i === section ? { ...item, name } : item) })
        }}>Renomear seção</button>
      </> },
      { name: 'Páginas', body: <>
        <button type="button" onClick={() => {
          remember({ ...book, sections: book.sections.map((item, i) => i === section ? { ...item, pages: [...item.pages, { id: newId('p'), title: 'Nova página', body: '', tasks: [], images: [], category: '', attachments: [] }] } : item) })
          setPage(book.sections[section]?.pages.length ?? 0)
        }}>Nova página</button>
        <button type="button" onClick={() => {
          const pages = book.sections[section]?.pages ?? []
          if (pages.length < 2) return
          remember({ ...book, sections: book.sections.map((item, i) => i === section ? { ...item, pages: item.pages.filter((_, p) => p !== page) } : item) })
          setPage(Math.max(0, page - 1))
        }}>Excluir página</button>
      </> },
      { name: 'Categoria', body: <input value={current?.category ?? ''} onChange={(event) => updatePage({ category: event.target.value })} placeholder="Categoria" /> },
      { name: 'Pesquisa', body: <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Pesquisar" /> },
    ]
  }

  return (
    <>
      <OfficeChrome
        theme={theme}
        onTheme={setTheme}
        tabs={['Início', 'Inserir', 'Exibir']}
        tab={tab}
        onTab={setTab}
        groups={groups()}
        status={<span>{query ? `${hits.length} resultado(s)` : dirty ? 'Alterado' : 'Salvo'}</span>}
        onNew={() => { setBook(emptyNotebook()); setFileId('') }}
        onOpen={() => setDialog('open')}
        onSave={() => void save()}
        onSaveAs={() => setDialog('save')}
        onPrint={() => window.print()}
        onExport={() => void save()}
        onUndo={undo}
        onRedo={redo}
        zoom={zoom}
        onZoom={setZoom}
      >
        <div className="office-body" style={{ zoom: zoom / 100 }}>
          <nav className="notes-nav">
            {book.sections.map((item, i) => (
              <div key={item.id}>
                <strong style={{ display: 'block', padding: '6px 8px' }}>{item.name}</strong>
                {item.pages.map((entry, p) => (
                  <button key={entry.id} type="button" className={i === section && p === page ? 'active' : ''} onClick={() => { setSection(i); setPage(p) }}>{entry.title}</button>
                ))}
              </div>
            ))}
          </nav>
          <div className="office-page-wrap">
            {current && (
              <article className="office-page">
                <input value={current.title} onChange={(event) => updatePage({ title: event.target.value })} style={{ width: '100%', fontSize: 22, border: 0, marginBottom: 12 }} />
                <textarea value={current.body} onChange={(event) => updatePage({ body: event.target.value })} style={{ width: '100%', minHeight: 280, border: 0, resize: 'vertical' }} />
                {(current.images ?? []).map((src) => <img key={src.slice(0, 24)} src={src} alt="" className="office-image" />)}
                {(current.attachments ?? []).map((file) => <p key={file.id}><a href={file.data} download={file.name}>{file.name}</a></p>)}
                {current.tasks.map((task) => (
                  <label key={task.id} style={{ display: 'flex', gap: 6 }}>
                    <input type="checkbox" checked={task.done} onChange={(event) => updatePage({ tasks: current.tasks.map((item) => item.id === task.id ? { ...item, done: event.target.checked } : item) })} />
                    <input value={task.text} onChange={(event) => updatePage({ tasks: current.tasks.map((item) => item.id === task.id ? { ...item, text: event.target.value } : item) })} />
                  </label>
                ))}
              </article>
            )}
          </div>
        </div>
      </OfficeChrome>
      <input ref={imageInput} type="file" accept="image/*" hidden onChange={(event) => {
        const file = event.target.files?.[0]
        if (!file || !current) return
        void readImageFile(file).then((src) => updatePage({ images: [...(current.images ?? []), src] }))
        event.target.value = ''
      }} />
      <input ref={fileInput} type="file" hidden onChange={(event) => {
        const file = event.target.files?.[0]
        if (!file || !current) return
        if (file.size > 4 * 1024 * 1024) return
        const reader = new FileReader()
        reader.onload = () => updatePage({ attachments: [...(current.attachments ?? []), { id: newId('a'), name: file.name, data: String(reader.result ?? '') }] })
        reader.readAsDataURL(file)
        event.target.value = ''
      }} />
      {dialog === 'open' && <FileDialog title="Abrir" mode="open" initialName="" accept={(node) => node.name.endsWith('.cad') || node.mime.includes('caderno')} onClose={() => setDialog(null)} onConfirm={(_f, _n, node) => { if (node?.content.trim().startsWith('{')) { setBook(JSON.parse(node.content) as Notebook); setFileId(node.id) } setDialog(null) }} />}
      {dialog === 'save' && <FileDialog title="Salvar como" mode="save" initialName="Caderno.cad" accept={() => false} onClose={() => setDialog(null)} onConfirm={(folderId, name) => { void save(name, folderId); setDialog(null) }} />}
    </>
  )
}
