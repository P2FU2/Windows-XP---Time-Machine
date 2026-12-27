export type CategoryIconId =
  | 'appearance'
  | 'network'
  | 'programs'
  | 'sounds'
  | 'performance'
  | 'hardware'
  | 'accounts'
  | 'regional'
  | 'accessibility'

export type AppletIconId =
  | 'hardware'
  | 'apps'
  | 'updates'
  | 'taskbar'
  | 'security'
  | 'network'
  | 'netsetup'
  | 'wireless'
  | 'account'
  | 'game'
  | 'datetime'
  | 'speech'
  | 'admin'
  | 'firewall'
  | 'fonts'
  | 'printers'
  | 'mouse'
  | 'internet'
  | 'accessibility'
  | 'power'
  | 'folder'
  | 'modem'
  | 'regional'
  | 'scanners'
  | 'system'
  | 'sounds'
  | 'tasks'
  | 'keyboard'
  | 'display'
  | 'cardspace'

const CPL = '/icons/xp/cpl'

export function CategoryIcon({ id }: { id: CategoryIconId }) {
  return <img className="cpl-cat-icon" src={`${CPL}/cat-${id}.png`} width={48} height={48} alt="" draggable={false} />
}

export function AppletIcon({ id, size = 32 }: { id: AppletIconId; size?: number }) {
  const src = `${CPL}/${id}.png`
  return <img className="cpl-applet-icon" src={src} width={size} height={size} alt="" draggable={false} />
}

export function PaneGlyph({ kind }: { kind: 'switch' | 'update' | 'help' | 'task' }) {
  const src =
    kind === 'switch'
      ? `${CPL}/switch.png`
      : kind === 'update'
        ? '/icons/xp/cpl/update-pane.png'
        : kind === 'help'
          ? '/icons/xp/help.png'
          : '/icons/xp/cpl/folder.png'
  return <img className="cpl-pane-icon" src={src} width={16} height={16} alt="" draggable={false} />
}
