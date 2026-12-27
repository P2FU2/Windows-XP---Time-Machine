import { useEffect, useRef, useState } from 'react'
import type { AppLaunchContext } from '../types'
import { FileDialog, OfficeChrome, type OfficeTheme } from '../../office/OfficeChrome'
import { emptyDatabase, newId, type DatabaseDoc } from '../../office/models'
import { useOfficeShortcuts } from '../../office/shortcuts'
import { createOfficeFile, downloadBlob, saveOfficeNode } from '../../office/storage'
import { useVfs } from '../../os/vfs/store'
import { setCloseGuard } from '../../os/window-manager/closeGuard'
import '../../office/office.css'

export function DatabaseApp({ payload, setTitle, windowId }: AppLaunchContext) {
  const [db, setDb] = useState<DatabaseDoc>(() => emptyDatabase())
  const [fileId, setFileId] = useState(payload.fileId ?? '')
  const [tableIndex, setTableIndex] = useState(0)
  const [filter, setFilter] = useState('')
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState('Início')
  const [theme, setTheme] = useState<OfficeTheme>('azul')
  const [dirty, setDirty] = useState(false)
  const [dialog, setDialog] = useState<'open' | 'save' | 'form' | 'report' | null>(null)
  const [message, setMessage] = useState('')
  const [zoom, setZoom] = useState(100)
  const [selectedRow, setSelectedRow] = useState(0)
  const past = useRef<DatabaseDoc[]>([])
  const future = useRef<DatabaseDoc[]>([])
  const csvInput = useRef<HTMLInputElement>(null)
  const saveRef = useRef<() => Promise<void>>(async () => undefined)
  const table = db.tables[tableIndex]

  const remember = (next: DatabaseDoc) => {
    past.current = [...past.current.slice(-40), JSON.parse(JSON.stringify(db)) as DatabaseDoc]
    future.current = []
    setDb(next)
    setDirty(true)
  }

  const undo = () => {
    const prev = past.current.pop()
    if (!prev) return
    future.current.push(JSON.parse(JSON.stringify(db)) as DatabaseDoc)
    setDb(prev)
    setDirty(true)
  }

  const redo = () => {
    const next = future.current.pop()
    if (!next) return
    past.current.push(JSON.parse(JSON.stringify(db)) as DatabaseDoc)
    setDb(next)
    setDirty(true)
  }

  useEffect(() => {
    const node = payload.fileId ? useVfs.getState().nodes[payload.fileId] : undefined
    if (node?.content.trim().startsWith('{')) {
      setDb(JSON.parse(node.content) as DatabaseDoc)
      setFileId(node.id)
      setTitle(`${node.name} - Tabelas`)
    } else setTitle('Banco - Tabelas')
  }, [payload.fileId, setTitle])

  useEffect(() => {
    setCloseGuard(windowId, () => !dirty || window.confirm('Há alterações não salvas. Fechar mesmo assim?'))
    return () => setCloseGuard(windowId, null)
  }, [dirty, windowId])

  const save = async (asName?: string, folderId?: string) => {
    if (table) {
      for (const row of table.rows) {
        for (const field of table.fields) {
          if (field.required && !(row[field.id] ?? '').trim()) {
            setMessage(`O campo ${field.name} é obrigatório.`)
            return
          }
        }
      }
    }
    let id = fileId
    if (!id || asName) {
      const created = createOfficeFile(folderId ?? '', asName ?? 'Banco.tab', db)
      if (!created) return
      id = created.id
      setFileId(id)
    }
    await saveOfficeNode(id, db, new Blob([JSON.stringify(db)], { type: 'application/json' }), asName)
    setDirty(false)
    setMessage('Salvo')
  }
  useEffect(() => {
    saveRef.current = () => save()
  })

  useEffect(() => {
    if (!dirty || !fileId) return
    const timer = window.setTimeout(() => void saveRef.current(), 2200)
    return () => window.clearTimeout(timer)
  }, [dirty, db, fileId])

  useOfficeShortcuts({ save: () => void saveRef.current(), print: () => window.print() })

  const exportCsv = () => {
    if (!table) return
    const header = table.fields.map((field) => field.name).join(',')
    const rows = table.rows.map((row) => table.fields.map((field) => row[field.id] ?? '').join(','))
    downloadBlob(`${table.name}.csv`, new Blob([[header, ...rows].join('\n')], { type: 'text/csv' }))
  }

  const rows = table?.rows.filter((row) => {
    const text = Object.values(row).join(' ').toLowerCase()
    return (!filter || text.includes(filter.toLowerCase())) && (!query || text.includes(query.toLowerCase()))
  }) ?? []

  const groups = () => {
    if (tab === 'Criar') {
      return [
        { name: 'Tabelas', body: <button type="button" onClick={() => { remember({ ...db, tables: [...db.tables, { ...emptyDatabase().tables[0], id: newId('t'), name: `Tabela${db.tables.length + 1}`, rows: [] }] }); setTableIndex(db.tables.length) }}>Nova tabela</button> },
        { name: 'Campos', body: <button type="button" onClick={() => {
          if (!table) return
          remember({ ...db, tables: db.tables.map((item, index) => index === tableIndex ? { ...item, fields: [...item.fields, { id: newId('f'), name: `Campo${item.fields.length + 1}`, type: 'text', required: false, primary: false }] } : item) })
        }}>Novo campo</button> },
        { name: 'Relações', body: <button type="button" onClick={() => {
          if (db.tables.length < 2) return
          const from = db.tables[0]
          const to = db.tables[1]
          remember({ ...db, relations: [...db.relations, { id: newId('rel'), fromTable: from.id, fromField: from.fields[0]?.id ?? '', toTable: to.id, toField: to.fields[0]?.id ?? '' }] })
        }}>Relacionar</button> },
        { name: 'Formulário', body: <button type="button" onClick={() => setDialog('form')}>Abrir formulário</button> },
        { name: 'Relatório', body: <button type="button" onClick={() => setDialog('report')}>Abrir relatório</button> },
      ]
    }
    if (tab === 'Dados') {
      return [
        { name: 'Importar', body: <button type="button" onClick={() => csvInput.current?.click()}>CSV</button> },
        { name: 'Exportar', body: <button type="button" onClick={exportCsv}>CSV</button> },
        { name: 'Consulta', body: <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Consultar" /> },
      ]
    }
    if (tab === 'Ferramentas') {
      return [{ name: 'Validação', body: <button type="button" onClick={() => void save()}>Validar e salvar</button> }]
    }
    return [
      { name: 'Registros', body: <button type="button" onClick={() => {
        if (!table) return
        const row: Record<string, string> = {}
        for (const field of table.fields) row[field.id] = field.primary ? String(table.rows.length + 1) : ''
        remember({ ...db, tables: db.tables.map((item, index) => index === tableIndex ? { ...item, rows: [...item.rows, row] } : item) })
      }}>Novo</button> },
      { name: 'Edição', body: <button type="button" onClick={() => {
        if (!table || !table.rows.length) return
        remember({ ...db, tables: db.tables.map((item, index) => index === tableIndex ? { ...item, rows: item.rows.filter((_, i) => i !== selectedRow) } : item) })
        setSelectedRow(0)
      }}>Excluir</button> },
      { name: 'Filtro', body: <input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Filtrar" /> },
    ]
  }

  return (
    <>
      <OfficeChrome
        theme={theme}
        onTheme={setTheme}
        tabs={['Início', 'Criar', 'Dados', 'Ferramentas']}
        tab={tab}
        onTab={setTab}
        groups={groups()}
        status={<><span>{table?.rows.length ?? 0} registro(s)</span><span>{db.relations.length} relação(ões)</span><span>{message}</span></>}
        onNew={() => { setDb(emptyDatabase()); setFileId('') }}
        onOpen={() => setDialog('open')}
        onSave={() => void save()}
        onSaveAs={() => setDialog('save')}
        onPrint={() => window.print()}
        onExport={exportCsv}
        onUndo={undo}
        onRedo={redo}
        zoom={zoom}
        onZoom={setZoom}
      >
        <div className="office-body" style={{ zoom: zoom / 100 }}>
          <nav className="db-nav">
            {db.tables.map((item, index) => <button key={item.id} type="button" onClick={() => setTableIndex(index)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: 6, background: index === tableIndex ? '#cfe6e6' : 'transparent', border: 0 }}>{item.name}</button>)}
          </nav>
          <div className="office-page-wrap">
            {table && (
              <table className="db-grid">
                <thead><tr>{table.fields.map((field) => <th key={field.id}>{field.name}{field.primary ? ' *' : ''}</th>)}</tr></thead>
                <tbody>
                  {rows.map((row) => {
                    const rowIndex = table.rows.indexOf(row)
                    return (
                    <tr key={rowIndex} onClick={() => setSelectedRow(rowIndex)} style={{ background: selectedRow === rowIndex ? '#dce6f5' : undefined }}>
                      {table.fields.map((field) => (
                        <td key={field.id}>
                          <input
                            value={row[field.id] ?? ''}
                            onChange={(event) => {
                              const value = event.target.value
                              if (field.type === 'number' && value && Number.isNaN(Number(value))) return
                              setDb({ ...db, tables: db.tables.map((item, index) => index === tableIndex ? { ...item, rows: item.rows.map((entry, i) => i === rowIndex ? { ...entry, [field.id]: value } : entry) } : item) })
                              setDirty(true)
                            }}
                          />
                        </td>
                      ))}
                    </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </OfficeChrome>
      <input ref={csvInput} type="file" accept=".csv,text/csv" hidden onChange={(event) => {
        const file = event.target.files?.[0]
        if (!file || !table) return
        void file.text().then((text) => {
          const lines = text.split(/\r?\n/).filter(Boolean)
          const header = lines[0]?.split(',') ?? []
          const fields = header.map((name) => table.fields.find((field) => field.name === name) ?? { id: newId('f'), name, type: 'text' as const, required: false, primary: false })
          const imported = lines.slice(1).map((line) => {
            const values = line.split(',')
            const row: Record<string, string> = {}
            fields.forEach((field, index) => { row[field.id] = values[index] ?? '' })
            return row
          })
          setDb({ ...db, tables: db.tables.map((item, index) => index === tableIndex ? { ...item, fields, rows: [...item.rows, ...imported] } : item) })
          setDirty(true)
        })
        event.target.value = ''
      }} />
      {dialog === 'form' && table && (
        <div className="office-dialog"><div className="office-dialog-card">
          <strong>Formulário {table.name}</strong>
          {table.fields.map((field) => <label key={field.id} style={{ display: 'block' }}>{field.name}<input onBlur={(event) => {
            if (!table.rows.length) return
            const value = event.target.value
            setDb({ ...db, tables: db.tables.map((item, index) => index === tableIndex ? { ...item, rows: item.rows.map((row, i) => i === 0 ? { ...row, [field.id]: value } : row) } : item) })
            setDirty(true)
          }} defaultValue={table.rows[0]?.[field.id] ?? ''} /></label>)}
          <button type="button" onClick={() => setDialog(null)}>Fechar</button>
        </div></div>
      )}
      {dialog === 'report' && table && (
        <div className="office-dialog"><div className="office-dialog-card">
          <strong>Relatório {table.name}</strong>
          <p>{table.rows.length} registro(s)</p>
          <ul>{table.rows.map((row, index) => <li key={index}>{table.fields.map((field) => row[field.id]).join(' · ')}</li>)}</ul>
          <button type="button" onClick={() => window.print()}>Imprimir</button>
          <button type="button" onClick={() => setDialog(null)}>Fechar</button>
        </div></div>
      )}
      {dialog === 'open' && <FileDialog title="Abrir" mode="open" initialName="" accept={(node) => node.name.endsWith('.tab') || node.mime.includes('tabelas')} onClose={() => setDialog(null)} onConfirm={(_f, _n, node) => { if (node?.content.trim().startsWith('{')) { setDb(JSON.parse(node.content) as DatabaseDoc); setFileId(node.id) } setDialog(null) }} />}
      {dialog === 'save' && <FileDialog title="Salvar como" mode="save" initialName="Banco.tab" accept={() => false} onClose={() => setDialog(null)} onConfirm={(folderId, name) => { void save(name, folderId); setDialog(null) }} />}
    </>
  )
}
