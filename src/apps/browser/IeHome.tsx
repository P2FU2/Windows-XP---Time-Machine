import { useState } from 'react'
import { useClock } from '../../os/clock/store'
import { FavoriteIcon } from './FavoriteIcon'
import { useBrowserLibrary } from './library'
import { folderFavorites, personalLinkFavorites } from './systemFavorites'

interface IeHomeProps {
  query: string
  onQuery: (value: string) => void
  onSearch: () => void
  onOpen: (url: string) => void
}

export function IeHome({ query, onQuery, onSearch, onOpen }: IeHomeProps) {
  const favorites = useBrowserLibrary((s) => s.favorites)
  const date = useClock((s) => s.currentDateString())
  const [systemOpen, setSystemOpen] = useState(false)
  const personal = personalLinkFavorites(favorites)
  const systemFolder = favorites.find((item) => item.id === 'fav-folder-system')
  return (
    <div className="ie-home">
      <header className="ie-home-hero">
        <strong>Internet Explorer</strong>
        <span>Your home on the Web</span>
      </header>
      <div className="ie-home-grid">
        <section className="ie-home-box ie-home-search">
          <h2>Search the Web</h2>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              onSearch()
            }}
          >
            <input
              value={query}
              onChange={(event) => onQuery(event.target.value)}
              placeholder="Type your search here"
              aria-label="Type your search here"
            />
            <button type="submit">Search</button>
          </form>
        </section>
        <section className="ie-home-box ie-home-tips">
          <h2>Tips</h2>
          <ul>
            <li>Type a search in the Address bar and press Enter.</li>
            <li>
              Press <strong>Ctrl+D</strong> to add the current page to Favorites.
            </li>
            <li>
              Use <strong>Back</strong> and <strong>Forward</strong> to revisit pages.
            </li>
          </ul>
        </section>
        <section className="ie-home-box ie-home-favbox">
          <h2>Favorite Websites</h2>
          <ul className="ie-home-favs">
            {personal.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => onOpen(item.url)}>
                  <FavoriteIcon url={item.url} date={date} />
                  {item.title}
                </button>
              </li>
            ))}
            {systemFolder && (
              <li>
                <button type="button" onClick={() => setSystemOpen((value) => !value)}>
                  <FavoriteIcon url="" date={date} folder />
                  {systemFolder.title}
                </button>
                {systemOpen && (
                  <ul className="ie-home-favs ie-home-favs-nested">
                    {folderFavorites(favorites, systemFolder.id).map((item) =>
                      item.kind === 'folder' ? (
                        <li key={item.id}>
                          <strong>{item.title}</strong>
                          <ul className="ie-home-favs ie-home-favs-nested">
                            {folderFavorites(favorites, item.id).map((child) => (
                              <li key={child.id}>
                                <button type="button" onClick={() => onOpen(child.url)}>
                                  <FavoriteIcon url={child.url} date={date} />
                                  {child.title}
                                </button>
                              </li>
                            ))}
                          </ul>
                        </li>
                      ) : (
                        <li key={item.id}>
                          <button type="button" onClick={() => onOpen(item.url)}>
                            <FavoriteIcon url={item.url} date={date} />
                            {item.title}
                          </button>
                        </li>
                      ),
                    )}
                  </ul>
                )}
              </li>
            )}
          </ul>
        </section>
      </div>
      <p className="ie-home-copy">© 2003 Microsoft Corporation. All rights reserved.</p>
    </div>
  )
}
