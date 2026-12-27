import { useState } from 'react'

interface BuscaHomeProps {
  query: string
  onQuery: (value: string) => void
  onSearch: () => void
  onLucky: () => void
}

const TABS = ['Web', 'Imagens', 'Grupos', 'Notícias', 'Compras'] as const

export function BuscaHome({ query, onQuery, onSearch, onLucky }: BuscaHomeProps) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Web')
  const [scope, setScope] = useState<'web' | 'br'>('web')
  const [advanced, setAdvanced] = useState(false)
  const [prefs, setPrefs] = useState(false)
  const [extra, setExtra] = useState('')

  const runSearch = () => {
    const suffix = [tab !== 'Web' ? tab : '', scope === 'br' ? 'Brasil' : '', extra.trim()].filter(Boolean).join(' ')
    if (suffix && !query.includes(suffix)) onQuery(`${query} ${suffix}`.trim())
    window.setTimeout(onSearch, 0)
  }

  return (
    <div className="busca-classic">
      <div className="busca-classic-top">
        {TABS.map((item) => (
          <button key={item} type="button" className={tab === item ? 'active' : ''} onClick={() => { setTab(item); if (query.trim()) runSearch() }}>
            {item}
          </button>
        ))}
        <span className="busca-classic-more">mais »</span>
        <span className="busca-classic-right">
          <button type="button" onClick={() => setAdvanced((value) => !value)}>Pesquisa avançada</button>
          <button type="button" onClick={() => setPrefs((value) => !value)}>Preferências</button>
          <button type="button" onClick={() => window.alert('A pesquisa usa o arquivo histórico deste computador. Não há conta Google remota.')}>Ferramentas de idioma</button>
          <button type="button" onClick={() => window.alert('A Busca desta simulação não usa contas remotas.')}>Entrar</button>
        </span>
      </div>
      <div className="busca-classic-home">
        <div className="busca-classic-logo" aria-label="Google">
          <span className="c1">G</span>
          <span className="c2">o</span>
          <span className="c3">o</span>
          <span className="c4">g</span>
          <span className="c5">l</span>
          <span className="c2">e</span>
        </div>
        <div className="busca-classic-form">
          <input
            type="search"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && runSearch()}
            aria-label="Pesquisar"
          />
          <div className="busca-classic-side">
            <button type="button" onClick={() => setAdvanced((value) => !value)}>Pesquisa avançada</button>
            <button type="button" onClick={() => setPrefs((value) => !value)}>Preferências</button>
          </div>
        </div>
        {advanced && (
          <p className="busca-classic-scope">
            Termo adicional:{' '}
            <input value={extra} onChange={(event) => setExtra(event.target.value)} aria-label="Termo adicional" />
          </p>
        )}
        {prefs && <p className="busca-classic-scope">As preferências ficam neste computador. A aba e o âmbito alteram a pesquisa.</p>}
        <div className="busca-classic-actions">
          <button type="button" onClick={runSearch}>
            Pesquisa Google
          </button>
          <button type="button" onClick={onLucky}>
            Estou com sorte
          </button>
        </div>
        <p className="busca-classic-scope">
          Pesquisa:{' '}
          <input id="busca-scope-web" type="radio" name="busca-scope" checked={scope === 'web'} onChange={() => setScope('web')} />
          <label htmlFor="busca-scope-web">a Web</label>{' '}
          <input id="busca-scope-br" type="radio" name="busca-scope" checked={scope === 'br'} onChange={() => setScope('br')} />
          <label htmlFor="busca-scope-br">páginas do Brasil</label>
        </p>
      </div>
      <div className="busca-classic-foot">
        <div className="busca-classic-foot-links">
          <button type="button" onClick={() => window.alert('Os programas de publicidade não fazem parte desta simulação.')}>Programas de publicidade</button>
          <span> - </span>
          <button type="button" onClick={() => window.alert('As soluções para empresas não fazem parte desta simulação.')}>Soluções para empresas</button>
          <span> - </span>
          <button type="button" onClick={() => window.alert('Busca da simulação, correspondente histórico do Google entre 2001 e 2009.')}>Sobre o Google</button>
          <span> - </span>
          <button type="button" onClick={() => { setScope('br'); runSearch() }}>Ir para Google Brasil</button>
        </div>
        <p>©2001 Google</p>
      </div>
    </div>
  )
}
