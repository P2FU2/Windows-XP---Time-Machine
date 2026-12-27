import { useEffect, useMemo, useRef, useState } from 'react'
import type { AppLaunchContext } from '../types'
import { FileDialog, OfficeChrome, type OfficeTheme } from '../../office/OfficeChrome'
import { officeChannel } from '../../office/collab'
import {
  emptyWriter,
  newId,
  plainText,
  wordCount,
  type DocBlock,
  type WriterDoc,
} from '../../office/models'
import { docxToWriter, htmlToWriter, odtToWriter, rtfToWriter, writerToDocx, writerToHtml, writerToRtf } from '../../office/ooxml'
import { languageLabel, suggestWord, unknownWords } from '../../office/spell'
import { readImageFile, useOfficeShortcuts } from '../../office/shortcuts'
import { createOfficeFile, downloadBlob, listVersions, readNodeBlob, readRecovery, saveOfficeNode, saveRecovery, type OfficeVersion } from '../../office/storage'
import { useSession } from '../../os/session/store'
import { useVfs } from '../../os/vfs/store'
import { setCloseGuard } from '../../os/window-manager/closeGuard'
import '../../office/office.css'

const TABS = ['Início', 'Inserir', 'Layout', 'Referências', 'Correspondências', 'Revisão', 'Exibir']

function blockText(block: DocBlock): string {
  return block.runs.map((run) => run.text).join('')
}

function pagesOf(doc: WriterDoc): DocBlock[][] {
  const pages: DocBlock[][] = [[]]
  for (const block of doc.blocks) {
    if (block.type === 'pagebreak') {
      pages.push([])
      continue
    }
    pages[pages.length - 1]?.push(block)
  }
  return pages.length ? pages : [[]]
}

function normalize(doc: WriterDoc): WriterDoc {
  return {
    ...emptyWriter(doc.title),
    ...doc,
    footnotes: doc.footnotes ?? [],
    revisions: doc.revisions ?? [],
    language: doc.language ?? 'pt-BR',
    comments: doc.comments ?? [],
  }
}

export function WriterApp({ payload, setTitle, windowId }: AppLaunchContext) {
  const user = useSession((s) => s.user)
  const [doc, setDoc] = useState<WriterDoc>(() => emptyWriter())
  const [fileId, setFileId] = useState(payload.fileId ?? '')
  const [tab, setTab] = useState('Início')
  const [theme, setTheme] = useState<OfficeTheme>('azul')
  const [dirty, setDirty] = useState(false)
  const [dialog, setDialog] = useState<'open' | 'save' | 'find' | 'versions' | 'spell' | 'export' | null>(null)
  const [find, setFind] = useState('')
  const [replace, setReplace] = useState('')
  const [active, setActive] = useState(0)
  const [zoom, setZoom] = useState(100)
  const [versions, setVersions] = useState<OfficeVersion[]>([])
  const [status, setStatus] = useState('Pronto')
  const [mergeField, setMergeField] = useState('Nome')
  const imageInput = useRef<HTMLInputElement>(null)
  const saveRef = useRef<() => Promise<void>>(async () => undefined)
  const past = useRef<WriterDoc[]>([])
  const future = useRef<WriterDoc[]>([])

  const mark = (next: WriterDoc) => {
    past.current = [...past.current.slice(-40), JSON.parse(JSON.stringify(doc)) as WriterDoc]
    future.current = []
    setDoc(next)
    setDirty(true)
  }

  const markQuiet = (next: WriterDoc) => {
    setDoc(next)
    setDirty(true)
  }

  const undo = () => {
    const prev = past.current.pop()
    if (!prev) return
    future.current.push(JSON.parse(JSON.stringify(doc)) as WriterDoc)
    setDoc(prev)
    setDirty(true)
  }

  const redo = () => {
    const next = future.current.pop()
    if (!next) return
    past.current.push(JSON.parse(JSON.stringify(doc)) as WriterDoc)
    setDoc(next)
    setDirty(true)
  }

  const loadDoc = async (id: string) => {
    const node = useVfs.getState().nodes[id]
    if (!node) return
    const recovered = await readRecovery(id)
    if (recovered) {
      setDoc(normalize(JSON.parse(recovered) as WriterDoc))
      setStatus('Documento recuperado')
    } else if (node.content.trim().startsWith('{')) {
      setDoc(normalize(JSON.parse(node.content) as WriterDoc))
    } else {
      const blob = await readNodeBlob(node)
      const name = node.name.toLowerCase()
      if (blob && name.endsWith('.docx')) setDoc(normalize(await docxToWriter(blob, node.name)))
      else if (blob && name.endsWith('.odt')) setDoc(normalize(await odtToWriter(blob, node.name)))
      else if (blob && (name.endsWith('.html') || name.endsWith('.htm'))) setDoc(normalize(htmlToWriter(await blob.text(), node.name)))
      else if (blob && name.endsWith('.rtf')) setDoc(normalize(rtfToWriter(await blob.text(), node.name)))
      else setDoc(normalize(htmlToWriter(node.content || (blob ? await blob.text() : ''), node.name)))
    }
    setFileId(id)
    setDirty(false)
    setTitle(`${node.name} - Redator`)
  }

  useEffect(() => {
    if (payload.fileId) void loadDoc(payload.fileId)
    else setTitle('Documento - Redator')
  }, [payload.fileId])

  const save = async (asName?: string, folderId?: string) => {
    let id = fileId
    if (!id || asName) {
      const created = createOfficeFile(folderId ?? useVfs.getState().nodes[fileId]?.parentId ?? '', asName ?? 'Documento.docx', doc)
      if (!created) return
      id = created.id
      setFileId(id)
    }
    const node = useVfs.getState().nodes[id]
    const name = (asName ?? node?.name ?? 'Documento.docx').toLowerCase()
    const blob = name.endsWith('.html')
      ? new Blob([writerToHtml(doc)], { type: 'text/html' })
      : name.endsWith('.rtf')
        ? new Blob([writerToRtf(doc)], { type: 'application/rtf' })
        : name.endsWith('.txt')
          ? new Blob([plainText(doc)], { type: 'text/plain' })
          : writerToDocx(doc)
    await saveOfficeNode(id, doc, blob, asName)
    officeChannel(id)?.postMessage({ content: JSON.stringify(doc), windowId })
    setDirty(false)
    setTitle(`${useVfs.getState().nodes[id]?.name ?? 'Documento'} - Redator`)
    setStatus('Salvo')
  }
  useEffect(() => {
    saveRef.current = () => save()
  })

  useEffect(() => {
    setCloseGuard(windowId, () => !dirty || window.confirm('Salvar as alterações antes de fechar?') && (void saveRef.current(), true))
    return () => setCloseGuard(windowId, null)
  }, [dirty, windowId])

  useEffect(() => {
    if (!dirty) return
    const timer = window.setTimeout(() => {
      if (fileId) void saveRecovery(fileId, JSON.stringify(doc))
      if (fileId) void saveRef.current()
    }, 1800)
    return () => window.clearTimeout(timer)
  }, [dirty, doc, fileId])

  useEffect(() => {
    const channel = officeChannel(fileId)
    if (!channel) return
    channel.onmessage = (event: MessageEvent<{ content: string; windowId: string }>) => {
      if (event.data.windowId === windowId) return
      setDoc(normalize(JSON.parse(event.data.content) as WriterDoc))
      setStatus('Atualizado por outra janela')
    }
    return () => channel.close()
  }, [fileId, windowId])

  const updateBlock = (index: number, patch: Partial<DocBlock>) => {
    const blocks = doc.blocks.map((block, i) => (i === index ? { ...block, ...patch } : block))
    mark({ ...doc, blocks })
  }

  const formatRun = (patch: Partial<DocBlock['runs'][0]>) => {
    const block = doc.blocks[active]
    if (!block) return
    const next = { ...doc, blocks: doc.blocks.map((item, i) => (i === active ? { ...item, runs: item.runs.map((run) => ({ ...run, ...patch })) } : item)) }
    if (doc.trackChanges) next.revisions = [...doc.revisions, { id: newId('r'), author: user.nickname || user.name, text: `Formatação em ${blockText(block).slice(0, 40)}`, createdAt: Date.now() }]
    mark(next)
  }

  const counts = useMemo(() => wordCount(doc), [doc])
  const misspelled = useMemo(() => unknownWords(plainText(doc), doc.language), [doc])

  useOfficeShortcuts({
    save: () => void saveRef.current(),
    bold: () => formatRun({ bold: !doc.blocks[active]?.runs[0]?.bold }),
    italic: () => formatRun({ italic: !doc.blocks[active]?.runs[0]?.italic }),
    underline: () => formatRun({ underline: !doc.blocks[active]?.runs[0]?.underline }),
    find: () => setDialog('find'),
    print: () => window.print(),
  })

  const groups = () => {
    if (tab === 'Início') {
      return [
        { name: 'Área de transferência', body: <button type="button" onClick={() => void navigator.clipboard.writeText(plainText(doc))}>Copiar</button> },
        {
          name: 'Fonte',
          body: (
            <>
              <button type="button" onClick={() => formatRun({ bold: !doc.blocks[active]?.runs[0]?.bold })}>N</button>
              <button type="button" onClick={() => formatRun({ italic: !doc.blocks[active]?.runs[0]?.italic })}>I</button>
              <button type="button" onClick={() => formatRun({ underline: !doc.blocks[active]?.runs[0]?.underline })}>S</button>
              <button type="button" onClick={() => formatRun({ strike: !doc.blocks[active]?.runs[0]?.strike })}>abc</button>
              <button type="button" onClick={() => formatRun({ superscript: !doc.blocks[active]?.runs[0]?.superscript, subscript: false })}>x²</button>
              <button type="button" onClick={() => formatRun({ subscript: !doc.blocks[active]?.runs[0]?.subscript, superscript: false })}>x₂</button>
              <select value={doc.blocks[active]?.runs[0]?.font ?? 'Calibri'} onChange={(event) => formatRun({ font: event.target.value })}>
                {['Calibri', 'Cambria', 'Times New Roman', 'Arial', 'Tahoma', 'Courier New'].map((font) => <option key={font}>{font}</option>)}
              </select>
              <select value={doc.blocks[active]?.runs[0]?.size ?? 12} onChange={(event) => formatRun({ size: Number(event.target.value) })}>
                {[10, 11, 12, 14, 16, 18, 22, 28].map((size) => <option key={size}>{size}</option>)}
              </select>
              <input type="color" value={doc.blocks[active]?.runs[0]?.color ?? '#000000'} onChange={(event) => formatRun({ color: event.target.value })} aria-label="Cor da fonte" />
              <input type="color" value={doc.blocks[active]?.runs[0]?.highlight ?? '#fff2a8'} onChange={(event) => formatRun({ highlight: event.target.value })} aria-label="Realce" />
            </>
          ),
        },
        {
          name: 'Parágrafo',
          body: (
            <>
              <button type="button" onClick={() => updateBlock(active, { align: 'left' })}>Esq</button>
              <button type="button" onClick={() => updateBlock(active, { align: 'center' })}>Centro</button>
              <button type="button" onClick={() => updateBlock(active, { align: 'right' })}>Dir</button>
              <button type="button" onClick={() => updateBlock(active, { align: 'justify' })}>Just</button>
              <button type="button" onClick={() => updateBlock(active, { type: 'list', list: 'bullet' })}>Marcadores</button>
              <button type="button" onClick={() => updateBlock(active, { type: 'list', list: 'number' })}>Números</button>
              <button type="button" onClick={() => updateBlock(active, { indent: (doc.blocks[active]?.indent ?? 0) + 1 })}>Recuo</button>
              <button type="button" onClick={() => updateBlock(active, { spacing: (doc.blocks[active]?.spacing ?? 8) + 4 })}>Espaço</button>
            </>
          ),
        },
        {
          name: 'Estilos',
          body: (
            <>
              <button type="button" onClick={() => updateBlock(active, { type: 'paragraph', list: undefined })}>Normal</button>
              <button type="button" onClick={() => updateBlock(active, { type: 'heading', level: 1 })}>Título 1</button>
              <button type="button" onClick={() => updateBlock(active, { type: 'heading', level: 2 })}>Título 2</button>
              <button type="button" onClick={() => updateBlock(active, { type: 'heading', level: 3 })}>Título 3</button>
            </>
          ),
        },
        { name: 'Edição', body: <button type="button" onClick={() => setDialog('find')}>Localizar</button> },
      ]
    }
    if (tab === 'Inserir') {
      return [
        { name: 'Páginas', body: <>
          <button type="button" onClick={() => mark({ ...doc, blocks: [...doc.blocks, { id: newId('b'), type: 'paragraph', runs: [{ text: '' }] }] })}>Novo parágrafo</button>
          <button type="button" onClick={() => mark({ ...doc, blocks: [...doc.blocks, { id: newId('b'), type: 'pagebreak', runs: [{ text: '' }] }] })}>Quebra de página</button>
        </> },
        { name: 'Tabelas', body: <button type="button" onClick={() => mark({ ...doc, blocks: [...doc.blocks, { id: newId('b'), type: 'table', runs: [{ text: '' }], table: [['', '', ''], ['', '', ''], ['', '', '']] }] })}>Tabela 3×3</button> },
        { name: 'Ilustrações', body: <button type="button" onClick={() => imageInput.current?.click()}>Imagem</button> },
        { name: 'Links', body: <button type="button" onClick={() => formatRun({ link: window.prompt('Endereço') ?? '' })}>Hiperlink</button> },
        {
          name: 'Cabeçalho',
          body: (
            <>
              <button type="button" onClick={() => mark({ ...doc, header: window.prompt('Cabeçalho', doc.header) ?? doc.header })}>Cabeçalho</button>
              <button type="button" onClick={() => mark({ ...doc, footer: window.prompt('Rodapé', doc.footer) ?? doc.footer })}>Rodapé</button>
              <button type="button" onClick={() => mark({ ...doc, pageNumbers: !doc.pageNumbers })}>Número de página</button>
            </>
          ),
        },
        { name: 'Símbolos', body: <button type="button" onClick={() => {
          const symbol = window.prompt('Símbolo', '§') ?? ''
          if (!symbol) return
          const block = doc.blocks[active]
          if (!block) return
          updateBlock(active, { runs: [{ ...block.runs[0], text: `${blockText(block)}${symbol}` }] })
        }}>Símbolo</button> },
      ]
    }
    if (tab === 'Layout') {
      return [
        { name: 'Margens', body: <button type="button" onClick={() => mark({ ...doc, marginMm: doc.marginMm === 25 ? 15 : 25 })}>{doc.marginMm} mm</button> },
        { name: 'Orientação', body: <button type="button" onClick={() => mark({ ...doc, orientation: doc.orientation === 'portrait' ? 'landscape' : 'portrait' })}>{doc.orientation === 'portrait' ? 'Retrato' : 'Paisagem'}</button> },
        { name: 'Tamanho', body: <button type="button" onClick={() => mark({ ...doc, paper: doc.paper === 'A4' ? 'Letter' : 'A4' })}>{doc.paper}</button> },
        { name: 'Colunas', body: <button type="button" onClick={() => mark({ ...doc, columns: doc.columns === 1 ? 2 : 1 })}>{doc.columns} coluna(s)</button> },
        { name: 'Plano de fundo', body: <button type="button" onClick={() => mark({ ...doc, watermark: window.prompt('Marca-d\'água', doc.watermark) ?? doc.watermark })}>Marca-d'água</button> },
      ]
    }
    if (tab === 'Referências') {
      return [
        {
          name: 'Sumário',
          body: (
            <button
              type="button"
              onClick={() => {
                const headings = doc.blocks.filter((block) => block.type === 'heading').map((block) => blockText(block))
                mark({ ...doc, blocks: [{ id: newId('b'), type: 'heading', level: 1, runs: [{ text: 'Sumário', bold: true }] }, ...headings.map((text) => ({ id: newId('b'), type: 'paragraph' as const, runs: [{ text }] })), ...doc.blocks.filter((block) => blockText(block) !== 'Sumário')] })
              }}
            >
              Inserir sumário
            </button>
          ),
        },
        { name: 'Notas', body: <button type="button" onClick={() => {
          const text = window.prompt('Nota de rodapé') ?? ''
          if (!text) return
          mark({ ...doc, footnotes: [...doc.footnotes, { id: newId('fn'), text }], blocks: [...doc.blocks, { id: newId('b'), type: 'footnote', runs: [{ text: `${doc.footnotes.length + 1}. ${text}`, italic: true }] }] })
        }}>Nota de rodapé</button> },
      ]
    }
    if (tab === 'Correspondências') {
      return [
        { name: 'Campos', body: <>
          <input value={mergeField} onChange={(event) => setMergeField(event.target.value)} />
          <button type="button" onClick={() => {
            const block = doc.blocks[active]
            if (!block) return
            updateBlock(active, { runs: [{ ...block.runs[0], text: `${blockText(block)}«${mergeField}»` }] })
          }}>Inserir campo</button>
        </> },
        { name: 'Concluir', body: <button type="button" onClick={() => {
          const csv = window.prompt('Cole o CSV com cabeçalho') ?? ''
          const [header, ...rows] = csv.split(/\r?\n/).filter(Boolean)
          if (!header) return
          const keys = header.split(',')
          const generated = rows.map((row) => {
            const values = row.split(',')
            return plainText(doc).replace(/«([^»]+)»/g, (_, key: string) => values[keys.indexOf(key)] ?? '')
          })
          mark({ ...doc, blocks: generated.map((text) => ({ id: newId('b'), type: 'paragraph' as const, runs: [{ text }] })) })
        }}>Mesclar CSV</button> },
      ]
    }
    if (tab === 'Revisão') {
      return [
        { name: 'Revisão de texto', body: <button type="button" onClick={() => setDialog('spell')}>Ortografia</button> },
        { name: 'Idioma', body: <button type="button" onClick={() => mark({ ...doc, language: doc.language === 'pt-BR' ? 'en-US' : 'pt-BR' })}>{languageLabel(doc.language)}</button> },
        { name: 'Comentários', body: <button type="button" onClick={() => mark({ ...doc, comments: [...doc.comments, { id: newId('c'), author: user.nickname || user.name, text: window.prompt('Comentário') ?? '', createdAt: Date.now(), blockId: doc.blocks[active]?.id ?? '' }] })}>Novo comentário</button> },
        { name: 'Controle', body: <button type="button" onClick={() => mark({ ...doc, trackChanges: !doc.trackChanges })}>{doc.trackChanges ? 'Parar controle' : 'Controlar alterações'}</button> },
        { name: 'Versões', body: <button type="button" onClick={() => { if (fileId) void listVersions(fileId).then((items) => { setVersions(items); setDialog('versions') }) }}>Histórico</button> },
      ]
    }
    return [
      { name: 'Zoom', body: <button type="button" onClick={() => setZoom((value) => (value === 100 ? 125 : 100))}>{zoom}%</button> },
      { name: 'Mostrar', body: <span>{counts.words} palavras</span> },
      { name: 'Navegação', body: <span>{doc.blocks.filter((block) => block.type === 'heading').length} título(s)</span> },
    ]
  }

  return (
    <>
      <OfficeChrome
        theme={theme}
        onTheme={setTheme}
        tabs={TABS}
        tab={tab}
        onTab={setTab}
        groups={groups()}
        status={<><span>{dirty ? 'Alterado' : 'Salvo'}</span><span>{counts.words} palavras</span><span>{status}</span></>}
        onNew={() => { setDoc(emptyWriter()); setFileId(''); setDirty(false); setTitle('Documento - Redator') }}
        onOpen={() => setDialog('open')}
        onSave={() => void save()}
        onSaveAs={() => setDialog('save')}
        onPrint={() => window.print()}
        onExport={() => setDialog('export')}
        onUndo={undo}
        onRedo={redo}
        zoom={zoom}
        onZoom={setZoom}
      >
        <div className="office-body">
          <div className="office-page-wrap">
            <div className="office-ruler" aria-hidden="true">
              {Array.from({ length: 17 }, (_, index) => <span key={index}>{index}</span>)}
            </div>
            {pagesOf(doc).map((pageBlocks, pageIndex) => (
            <article key={`page-${pageIndex}`} className={`office-page ${doc.orientation === 'landscape' ? 'landscape' : ''} ${doc.columns === 2 ? 'columns-2' : ''}`} style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top center', padding: `${doc.marginMm}mm` }}>
              {doc.watermark && <div className="office-watermark">{doc.watermark}</div>}
              <div className="office-header">{doc.header}</div>
              <div className="office-blocks">
                {pageBlocks.map((block) => {
                  const index = doc.blocks.findIndex((item) => item.id === block.id)
                  if (block.type === 'image') return <img key={block.id} className="office-image" src={block.src} alt={block.alt ?? ''} onClick={() => setActive(index)} />
                  if (block.type === 'table') {
                    return (
                      <table key={block.id} className="office-table" onClick={() => setActive(index)}>
                        <tbody>
                          {(block.table ?? []).map((row, rowIndex) => (
                            <tr key={rowIndex}>
                              {row.map((cell, colIndex) => (
                                <td key={colIndex}>
                                  <input
                                    value={cell}
                                    onChange={(event) => {
                                      const table = (block.table ?? []).map((line, r) => line.map((value, c) => (r === rowIndex && c === colIndex ? event.target.value : value)))
                                      updateBlock(index, { table })
                                    }}
                                  />
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )
                  }
                  return (
                    <div
                      key={block.id}
                      className={`office-block ${block.type === 'heading' ? `heading-${block.level ?? 1}` : ''}`}
                      contentEditable
                      suppressContentEditableWarning
                      style={{
                        textAlign: block.align,
                        marginLeft: (block.indent ?? 0) * 24,
                        marginBottom: block.spacing ?? 8,
                        fontFamily: block.runs[0]?.font,
                        fontSize: block.runs[0]?.size,
                        fontWeight: block.runs[0]?.bold || block.type === 'heading' ? 700 : 400,
                        fontStyle: block.runs[0]?.italic ? 'italic' : 'normal',
                        textDecoration: `${block.runs[0]?.underline ? 'underline' : ''} ${block.runs[0]?.strike ? 'line-through' : ''}`,
                        color: block.runs[0]?.color,
                        background: block.runs[0]?.highlight,
                        verticalAlign: block.runs[0]?.superscript ? 'super' : block.runs[0]?.subscript ? 'sub' : undefined,
                      }}
                      onFocus={() => setActive(index)}
                      onInput={(event) => {
                        const text = event.currentTarget.textContent ?? ''
                        const next = { ...doc, blocks: doc.blocks.map((item, i) => (i === index ? { ...item, runs: [{ ...item.runs[0], text }] } : item)) }
                        if (doc.trackChanges) next.revisions = [...doc.revisions, { id: newId('r'), author: user.nickname || user.name, text: text.slice(0, 80), createdAt: Date.now() }]
                        markQuiet(next)
                      }}
                    >
                      {block.list === 'bullet' ? `• ${blockText(block)}` : block.list === 'number' ? `${index + 1}. ${blockText(block)}` : blockText(block)}
                    </div>
                  )
                })}
              </div>
              {pageIndex === pagesOf(doc).length - 1 && doc.footnotes.length > 0 && <div className="office-footnotes">{doc.footnotes.map((note, index) => <p key={note.id}>{index + 1}. {note.text}</p>)}</div>}
              <div className="office-footer">{doc.footer}{doc.pageNumbers ? `  ${pageIndex + 1}` : ''}</div>
            </article>
            ))}
          </div>
          {(doc.comments.length > 0 || doc.revisions.length > 0) && (
            <aside className="office-side">
              <strong>Comentários</strong>
              {doc.comments.map((comment) => <p key={comment.id}><b>{comment.author}</b>: {comment.text}</p>)}
              {doc.trackChanges && doc.revisions.slice(-8).map((revision) => <p key={revision.id}><b>{revision.author}</b>: {revision.text}</p>)}
            </aside>
          )}
        </div>
      </OfficeChrome>
      <input ref={imageInput} type="file" accept="image/*" hidden onChange={(event) => {
        const file = event.target.files?.[0]
        if (!file) return
        void readImageFile(file).then((src) => mark({ ...doc, blocks: [...doc.blocks, { id: newId('b'), type: 'image', runs: [{ text: '' }], src, alt: file.name }] })).catch((error: Error) => setStatus(error.message))
        event.target.value = ''
      }} />
      {dialog === 'open' && (
        <FileDialog title="Abrir" mode="open" initialName="" accept={(node) => /\.(docx|txt|html|htm|rtf|odt)$/i.test(node.name) || node.mime.includes('redator')} onClose={() => setDialog(null)} onConfirm={(_folder, _name, node) => { if (node) void loadDoc(node.id); setDialog(null) }} />
      )}
      {dialog === 'save' && (
        <FileDialog title="Salvar como" mode="save" initialName="Documento.docx" accept={() => false} onClose={() => setDialog(null)} onConfirm={(folderId, name) => { void save(name, folderId); setDialog(null) }} />
      )}
      {dialog === 'find' && (
        <div className="office-dialog"><div className="office-dialog-card">
          <input value={find} onChange={(event) => setFind(event.target.value)} placeholder="Localizar" />
          <input value={replace} onChange={(event) => setReplace(event.target.value)} placeholder="Substituir" />
          <button type="button" onClick={() => {
            const index = doc.blocks.findIndex((block) => blockText(block).toLowerCase().includes(find.toLowerCase()))
            if (index >= 0) setActive(index)
          }}>Localizar próximo</button>
          <button type="button" onClick={() => mark({ ...doc, blocks: doc.blocks.map((block) => ({ ...block, runs: block.runs.map((run) => ({ ...run, text: run.text.replaceAll(find, replace) })) })) })}>Substituir tudo</button>
          <button type="button" onClick={() => setDialog(null)}>Fechar</button>
        </div></div>
      )}
      {dialog === 'spell' && (
        <div className="office-dialog"><div className="office-dialog-card">
          <strong>Palavras fora do dicionário</strong>
          <ul>{misspelled.map((word) => <li key={word}>{word}{suggestWord(word)[0] ? ` → ${suggestWord(word)[0]}` : ''}</li>)}</ul>
          <button type="button" onClick={() => setDialog(null)}>Fechar</button>
        </div></div>
      )}
      {dialog === 'versions' && (
        <div className="office-dialog"><div className="office-dialog-card">
          <ul>{versions.map((version) => <li key={version.id}><button type="button" onClick={() => { setDoc(normalize(JSON.parse(version.content) as WriterDoc)); setDirty(true); setDialog(null) }}>{version.label}</button></li>)}</ul>
          <button type="button" onClick={() => setDialog(null)}>Fechar</button>
        </div></div>
      )}
      {dialog === 'export' && (
        <div className="office-dialog"><div className="office-dialog-card">
          <button type="button" onClick={() => { downloadBlob('documento.docx', writerToDocx(doc)); setDialog(null) }}>DOCX</button>
          <button type="button" onClick={() => { downloadBlob('documento.html', new Blob([writerToHtml(doc)], { type: 'text/html' })); setDialog(null) }}>HTML</button>
          <button type="button" onClick={() => { downloadBlob('documento.rtf', new Blob([writerToRtf(doc)], { type: 'application/rtf' })); setDialog(null) }}>RTF</button>
          <button type="button" onClick={() => { downloadBlob('documento.txt', new Blob([plainText(doc)], { type: 'text/plain' })); setDialog(null) }}>TXT</button>
          <button type="button" onClick={() => { window.print(); setDialog(null) }}>PDF pela impressão</button>
          <button type="button" onClick={() => setDialog(null)}>Cancelar</button>
        </div></div>
      )}
    </>
  )
}
