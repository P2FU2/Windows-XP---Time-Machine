import { create } from 'zustand'
import { getDb } from '../../data/db'
import { GOOGLE_URL, HOME_URL } from './archive'
import { favoriteUrlKey, isSystemFavorite, mergeSystemFavorites } from './systemFavorites'

export interface FavoriteItem {
  id: string
  title: string
  url: string
  kind?: 'folder' | 'link'
  folderId?: string | null
  system?: boolean
}

export interface HistoryItem {
  title: string
  url: string
  visitedAt: string
}

interface BrowserLibraryState {
  ready: boolean
  favorites: FavoriteItem[]
  history: HistoryItem[]
  homePage: string
  load: () => Promise<void>
  addFavorite: (title: string, url: string) => void
  renameFavorite: (id: string, title: string) => void
  removeFavorite: (id: string) => void
  addHistory: (title: string, url: string, visitedAt: string) => void
  clearHistory: () => void
  setHomePage: (url: string) => void
}

const LIBRARY_KEY = 'browser-library'

export const DEFAULT_FAVORITES: FavoriteItem[] = [
  { id: 'fav-google', title: 'Google', url: GOOGLE_URL },
  { id: 'fav-geocities', title: 'GeoCities', url: 'http://geocities.com/' },
]

function favoriteId(): string {
  return `fav_${Math.random().toString(36).slice(2, 9)}`
}

function persistLibrary(state: Pick<BrowserLibraryState, 'favorites' | 'history' | 'homePage'>): void {
  void getDb().then((db) =>
    db.put('kv', { favorites: state.favorites, history: state.history, homePage: state.homePage }, LIBRARY_KEY),
  )
}

function withSystemFavorites(favorites: FavoriteItem[]): FavoriteItem[] {
  return mergeSystemFavorites(favorites)
}

export const useBrowserLibrary = create<BrowserLibraryState>((set, get) => ({
  ready: false,
  favorites: withSystemFavorites(DEFAULT_FAVORITES),
  history: [],
  homePage: HOME_URL,
  load: async () => {
    if (get().ready) return
    try {
      const stored = (await (await getDb()).get('kv', LIBRARY_KEY)) as
        | { favorites?: FavoriteItem[]; history?: HistoryItem[]; homePage?: string }
        | undefined
      const favorites = withSystemFavorites(stored?.favorites?.length ? stored.favorites : DEFAULT_FAVORITES)
      set({
        ready: true,
        favorites,
        history: stored?.history ?? [],
        homePage: stored?.homePage || HOME_URL,
      })
      persistLibrary({ favorites, history: stored?.history ?? [], homePage: stored?.homePage || HOME_URL })
    } catch {
      set({ ready: true, favorites: withSystemFavorites(get().favorites) })
    }
  },
  addFavorite: (title, url) => {
    const cleanUrl = url.trim()
    if (!cleanUrl) return
    const current = get().favorites
    if (current.some((item) => item.kind !== 'folder' && favoriteUrlKey(item.url) === favoriteUrlKey(cleanUrl))) return
    const favorites = withSystemFavorites([...current, { id: favoriteId(), title: title.trim() || cleanUrl, url: cleanUrl }])
    set({ favorites })
    persistLibrary({ ...get(), favorites })
  },
  renameFavorite: (id, title) => {
    const target = get().favorites.find((item) => item.id === id)
    if (!target || isSystemFavorite(target)) return
    const favorites = get().favorites.map((item) => (item.id === id ? { ...item, title: title.trim() || item.title } : item))
    set({ favorites })
    persistLibrary({ ...get(), favorites })
  },
  removeFavorite: (id) => {
    const target = get().favorites.find((item) => item.id === id)
    if (!target || isSystemFavorite(target)) return
    const favorites = withSystemFavorites(get().favorites.filter((item) => item.id !== id))
    set({ favorites })
    persistLibrary({ ...get(), favorites })
  },
  addHistory: (title, url, visitedAt) => {
    if (!url || url === 'about:blank') return
    const history = [{ title: title.trim() || url, url, visitedAt }, ...get().history.filter((item) => item.url !== url)].slice(0, 80)
    set({ history })
    persistLibrary({ ...get(), history })
  },
  clearHistory: () => {
    set({ history: [] })
    persistLibrary({ ...get(), history: [] })
  },
  setHomePage: (url) => {
    const homePage = url.trim() || HOME_URL
    set({ homePage })
    persistLibrary({ ...get(), homePage })
  },
}))
