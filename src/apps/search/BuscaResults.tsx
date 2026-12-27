import { looksLikeAddress, type ArchiveHit } from '../browser/archive'

interface BuscaResultsProps {
  query: string
  results: ArchiveHit[]
  searching?: boolean
  allowModernWeb: boolean
  onQuery: (value: string) => void
  onSearch: () => void
  onOpen: (url: string) => void
  onAllowModernWeb: (value: boolean) => void
  onOpenModern: () => void
}

export function BuscaResults({
  query,
  results,
  searching = false,
  allowModernWeb,
  onQuery,
  onSearch,
  onOpen,
  onAllowModernWeb,
  onOpenModern,
}: BuscaResultsProps) {
  const canOpenModern = looksLikeAddress(query)
  return (
    <div className="busca busca-in-browser">
      <div className="busca-results-bar">
        <strong>Google</strong>
        <input
          type="search"
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && onSearch()}
          aria-label="Pesquisar"
        />
        <button type="button" onClick={onSearch}>
          Pesquisar
        </button>
      </div>
      <p className="busca-results-meta">
        {searching
          ? 'Pesquisando capturas completas no arquivo desta data...'
          : results.length > 0
            ? `${results.length} página${results.length === 1 ? '' : 's'} antiga${results.length === 1 ? '' : 's'} no índice desta data.`
            : `Nenhuma página antiga encontrada para “${query}”.`}
      </p>
      {results.map((item) => (
        <article key={item.id} className="result">
          <a
            href={item.url}
            onClick={(event) => {
              event.preventDefault()
              onOpen(item.url)
            }}
          >
            {item.title}
          </a>
          <span className="badge">{item.category === 'Arquivo' ? 'captura completa' : item.kind === 'historical' ? 'histórico' : item.kind === 'reconstructed' ? 'reconstruído' : 'ficcional'}</span>
          <div className="url">{item.url}</div>
          <p>{item.description}</p>
        </article>
      ))}
      {!searching && results.length === 0 && (
        <div className="busca-modern-gate">
          <div className="field-row">
            <input
              id="allow-modern-web"
              type="checkbox"
              checked={allowModernWeb}
              onChange={(event) => onAllowModernWeb(event.target.checked)}
            />
            <label htmlFor="allow-modern-web">Autorizar sites atuais</label>
          </div>
          {allowModernWeb ? (
            canOpenModern ? (
              <p>
                A web atual está autorizada.{' '}
                <button type="button" onClick={onOpenModern}>
                  Abrir este endereço como site atual
                </button>
              </p>
            ) : (
              <p>A web atual está autorizada. Digite um endereço atual na barra, por exemplo exemplo.com.</p>
            )
          ) : (
            <p>Sem essa autorização, o navegador mostra somente páginas antigas do arquivo desta data.</p>
          )}
        </div>
      )}
    </div>
  )
}
