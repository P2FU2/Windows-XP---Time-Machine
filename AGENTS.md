# Agentes — Internet Time Machine

Leia estes arquivos antes de alterar o sistema:

- `SYSTEM_AUDIT.md`
- `APPLICATION_INVENTORY.md`
- `FEATURE_MATRIX.md`
- `DESIGN_AUDIT.md`
- `ASSET_INVENTORY.md`
- `REGRESSION_TESTS.md`
- `KNOWN_LIMITATIONS.md`
- `IMPLEMENTATION_ROADMAP.md`
- `docs/STATUS.md`
- `docs/ARCHITECTURE.md`

## Regras permanentes

- Responder e documentar em português.
- Não hospedar, baixar nem embutir jogos ou sites comerciais sem autorização.
- Não simular Chrome, Firefox ou Edge.
- Não redistribuir Windows, Office, MSN, Google ou ícones oficiais da Microsoft.
- Ícones originais em PNG; não usar emoji como ícone de aplicativo.
- Não declarar a suíte Oficina concluída enquanto a matriz tiver itens parciais ou não iniciados.
- Não reduzir o escopo em silêncio.
- Verificar interface no navegador, não só pelo código.
- Não criar commit sem pedido explícito.

## Stack

React 19 + TypeScript + Vite. Zustand. IndexedDB `internet-time-machine`. Sem backend de aplicativo. Proxies Vite em `server/`. Servidor de desenvolvimento: `http://localhost:5173/`.

## Como continuar

1. Ler `IMPLEMENTATION_ROADMAP.md`.
2. Reproduzir o item no navegador.
3. Corrigir de forma cirúrgica.
4. Atualizar a matriz com teste e resultado.
5. Rodar `npm test` e `npx tsc -b --pretty false`.
