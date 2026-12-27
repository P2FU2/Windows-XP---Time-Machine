import { useState, type ReactNode } from 'react'
import { ROOT_IDS } from '../shared/ids'
import { useVfs } from '../os/vfs/store'
import type { VfsNode } from '../shared/types'

export type OfficeTheme = 'azul' | 'prata' | 'preto'

export function OfficeChrome({
  theme,
  onTheme,
  tabs,
  tab,
  onTab,
  groups,
  status,
  children,
  onNew,
  onOpen,
  onSave,
  onSaveAs,
  onPrint,
  onExport,
  onUndo,
  onRedo,
  zoom,
  onZoom,
}: {
  theme: OfficeTheme
  onTheme: (theme: OfficeTheme) => void
  tabs: string[]
  tab: string
  onTab: (tab: string) => void
  groups: { name: string; body: ReactNode }[]
  status: ReactNode
  children: ReactNode
  onNew: () => void
  onOpen: () => void
  onSave: () => void
  onSaveAs: () => void
  onPrint: () => void
  onExport: () => void
  onUndo?: () => void
  onRedo?: () => void
  zoom?: number
  onZoom?: (zoom: number) => void
}) {
  const [menu, setMenu] = useState(false)
  return (
    <div className={`app-office theme-${theme}`}>
      <div className="office-qat">
        <button type="button" className="office-appbtn" onClick={() => setMenu((value) => !value)}>
          Oficina
        </button>
        <button type="button" onClick={onSave} title="Salvar">
          Salvar
        </button>
        <button type="button" onClick={onUndo} disabled={!onUndo} title="Desfazer">
          Desfazer
        </button>
        <button type="button" onClick={onRedo} disabled={!onRedo} title="Refazer">
          Refazer
        </button>
        <button type="button" onClick={onPrint} title="Imprimir">
          Imprimir
        </button>
        <span className="office-qat-note">Salvamento local</span>
        <select value={theme} onChange={(event) => onTheme(event.target.value as OfficeTheme)} aria-label="Tema da faixa">
          <option value="azul">Azul</option>
          <option value="prata">Prata</option>
          <option value="preto">Preto</option>
        </select>
      </div>
      {menu && (
        <div className="office-dialog" onMouseDown={() => setMenu(false)}>
          <div className="office-dialog-card office-filemenu" onMouseDown={(event) => event.stopPropagation()}>
            <button type="button" onClick={() => { onNew(); setMenu(false) }}>Novo</button>
            <button type="button" onClick={() => { onOpen(); setMenu(false) }}>Abrir</button>
            <button type="button" onClick={() => { onSave(); setMenu(false) }}>Salvar</button>
            <button type="button" onClick={() => { onSaveAs(); setMenu(false) }}>Salvar como</button>
            <button type="button" onClick={() => { onExport(); setMenu(false) }}>Exportar</button>
            <button type="button" onClick={() => { onPrint(); setMenu(false) }}>Imprimir</button>
          </div>
        </div>
      )}
      <div className="office-tabs">
        {tabs.map((item) => (
          <button key={item} type="button" className={item === tab ? 'active' : ''} onClick={() => onTab(item)}>
            {item}
          </button>
        ))}
      </div>
      <div className="office-ribbon">
        {groups.map((group) => (
          <div key={group.name} className="office-group">
            <div className="office-group-body">{group.body}</div>
            <div className="office-group-name">{group.name}</div>
          </div>
        ))}
      </div>
      {children}
      <div className="office-status">
        {status}
        {onZoom && (
          <label className="office-zoom">
            Zoom
            <input
              type="range"
              min={75}
              max={150}
              step={5}
              value={zoom ?? 100}
              onChange={(event) => onZoom(Number(event.target.value))}
            />
            <span>{zoom ?? 100}%</span>
          </label>
        )}
      </div>
    </div>
  )
}

export function FileDialog({
  title,
  mode,
  accept,
  initialName,
  onClose,
  onConfirm,
}: {
  title: string
  mode: 'open' | 'save'
  accept: (node: VfsNode) => boolean
  initialName: string
  onClose: () => void
  onConfirm: (folderId: string, name: string, node?: VfsNode) => void
}) {
  const children = useVfs((s) => s.children)
  const nodes = useVfs((s) => s.nodes)
  const [folderId, setFolderId] = useState<string>(ROOT_IDS.documents)
  const [name, setName] = useState(initialName)
  const [selected, setSelected] = useState<VfsNode | null>(null)
  const items = children(folderId)
  const folder = nodes[folderId]
  return (
    <div className="office-dialog">
      <div className="office-dialog-card">
        <strong>{title}</strong>
        <div>{folder?.name ?? 'Pasta'}</div>
        <ul>
          {folder?.parentId && (
            <li>
              <button type="button" onClick={() => setFolderId(folder.parentId!)}>..</button>
            </li>
          )}
          {items.map((node) => (
            <li key={node.id}>
              <button
                type="button"
                className={selected?.id === node.id ? 'active' : ''}
                onClick={() => {
                  if (node.kind === 'folder') setFolderId(node.id)
                  else if (accept(node)) {
                    setSelected(node)
                    setName(node.name)
                  }
                }}
              >
                {node.kind === 'folder' ? `[${node.name}]` : node.name}
              </button>
            </li>
          ))}
        </ul>
        {mode === 'save' && <input value={name} onChange={(event) => setName(event.target.value)} />}
        <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
          <button type="button" onClick={onClose}>Cancelar</button>
          <button
            type="button"
            onClick={() => {
              if (mode === 'open' && selected) onConfirm(folderId, selected.name, selected)
              if (mode === 'save' && name.trim()) onConfirm(folderId, name.trim())
            }}
          >
            {mode === 'open' ? 'Abrir' : 'Salvar'}
          </button>
        </div>
      </div>
    </div>
  )
}
