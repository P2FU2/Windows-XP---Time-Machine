import { useState, type MouseEvent } from 'react'
import { FavoriteIcon } from './FavoriteIcon'
import type { FavoriteItem } from './library'
import { folderFavorites, rootFavorites } from './systemFavorites'

interface FavoritesTreeProps {
  favorites: FavoriteItem[]
  date: string
  onOpen: (url: string, newWindow: boolean) => void
  onHover?: (url: string) => void
  onContext?: (event: MouseEvent, item: FavoriteItem) => void
}

export function FavoritesTree({ favorites, date, onOpen, onHover, onContext }: FavoritesTreeProps) {
  const [openFolders, setOpenFolders] = useState<Record<string, boolean>>({ 'fav-folder-system': true })

  const renderItems = (items: FavoriteItem[], depth: number) =>
    items.map((item) => {
      if (item.kind === 'folder') {
        const open = Boolean(openFolders[item.id])
        return (
          <div key={item.id}>
            <button
              type="button"
              className="ie-fav-folder"
              style={{ paddingLeft: 8 + depth * 12 }}
              onClick={() => setOpenFolders((current) => ({ ...current, [item.id]: !current[item.id] }))}
            >
              <FavoriteIcon url="" date={date} folder />
              <span>{item.title}</span>
            </button>
            {open && renderItems(folderFavorites(favorites, item.id), depth + 1)}
          </div>
        )
      }
      return (
        <button
          key={item.id}
          type="button"
          style={{ paddingLeft: 8 + depth * 12 }}
          onClick={(event) => onOpen(item.url, event.ctrlKey)}
          onContextMenu={(event) => onContext?.(event, item)}
          onMouseEnter={() => onHover?.(item.url)}
          onMouseLeave={() => onHover?.('')}
        >
          <FavoriteIcon url={item.url} date={date} />
          <span>{item.title}</span>
        </button>
      )
    })

  return <div className="ie-explorer-list">{renderItems(rootFavorites(favorites), 0)}</div>
}
