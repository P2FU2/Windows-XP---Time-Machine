# Auditoria da suíte de produtividade

Auditoria feita no repositório antes de criar telas da suíte. A solução se adapta à stack atual.

## Stack

| Item | Estado encontrado |
| --- | --- |
| Linguagens | TypeScript, TSX, CSS |
| Frontend | React 19.3, Vite 8.4, Zustand 5 |
| Backend | Não há servidor de aplicação. Plugins Vite em `server/` fazem proxy de navegação, download, mídia, correio e Tour |
| Estado | Zustand: sessão, janelas, VFS, mundo, downloads, Clippy |
| Rotas | SPA única. Não há React Router. A navegação é o shell do sistema |
| Banco | IndexedDB `internet-time-machine` via `idb`, stores `kv`, `users`, `files`, `blobs`, `scores` |
| Autenticação | Perfil local criado no setup. Sem contas remotas e sem multiusuário |
| Arquivos | VFS em memória, persistido no IndexedDB. Blobs grandes em OPFS/IndexedDB |
| Uploads | Arrastar para o File Transfer ou para o Explorer; `importLocal` / `importBlob` |
| Downloads | `downloadJobs` grava o arquivo em `C:\Downloads` |
| Janelas | `src/os/window-manager`. Abrir, focar, minimizar, maximizar, redimensionar, Alt+Tab |
| Barra e Iniciar | `Taskbar.tsx`, `XpStartMenu.tsx` |
| Área de trabalho | `Desktop.tsx`, ícones posicionados no VFS |
| Aplicativos | `registry.tsx` + `launchApp`. Contrato `AppLaunchContext` |
| Extensões | `associations.ts`. Duplo clique passa por `openVfsFile` |
| Área de transferência | Clipboard do VFS para arquivos; Notepad usa clipboard do sistema com fallback local |
| Temas | `data-os`, `data-theme`, XP.css, `era.css`, `xp-bridge.css` |
| Ícones | PNG em `public/icons/xp` |
| Persistência | `persistApp` / `schedulePersist` |
| Service Worker | Não existe |
| Testes | Vitest + Testing Library + fake-indexeddb |
| Build | `tsc -b && vite build` |

## Fluxo real

1. `main.tsx` monta o React e bloqueia o menu nativo.
2. `App.tsx` chama `hydrateApp()`, que lê IndexedDB, migra atalhos e entra em boot.
3. No desktop, `launchApp` cria uma `WindowRecord`.
4. `WindowLayer` renderiza `getApp(id).render(ctx)`.
5. Um arquivo aberto por duplo clique chega ao app em `payload.fileId`.
6. O Notepad lê `node.content` e grava com `saveContent`.
7. Fechar a janela consulta `closeGuard`.
8. Mudanças do VFS disparam persistência.

Não existe editor de documentos, planilha, apresentação, caderno ou banco de dados. `.txt` abre no Bloco de notas. Documentos recentes do menu Iniciar também abrem no Bloco de notas.

## Matriz de reutilização

| Componente | Responsabilidade | Reutilizar | Alteração necessária | Dependências | Risco |
| --- | --- | --- | --- | --- | --- |
| `registry` / `launchApp` | Registrar e abrir apps | Sim | Novos `AppId` | tipos, i18n, ícones | Baixo |
| Gerenciador de janelas | Ciclo de vida | Sim | Apps não singleton, vários documentos | store | Baixo |
| `closeGuard` | Impedir fechar sem salvar | Sim | Cada editor registra o guarda | window id | Médio se o guarda ficar preso |
| VFS | Criar, ler, gravar, pastas | Sim | Gravar conteúdo e blob do documento | IndexedDB | Médio: `saveContent` mede `content.length` |
| `openVfsFile` | Abrir pelo tipo | Sim | Encaminhar extensões da suíte | associations | Médio: fallback atual é o Bloco de notas |
| Associações | Abrir com | Sim | Novos apps e extensões | kv | Baixo |
| Explorer | Navegar e duplo clique | Sim | Ícones de arquivo | `fileIconId` | Baixo |
| Menu Iniciar | Programas e recentes | Sim | Grupo Escritório; recentes pelo tipo | `openVfsFile` | Médio: recentes hoje abrem no Bloco de notas |
| Downloads | Trazer arquivo da rede | Sim | Reconhecer docx/xlsx/pptx/csv/odt | jobs | Baixo |
| MenuBar | Menus clássicos | Parcial | A suíte de 2007 usa faixa, não só menu | sons | Baixo |
| Notepad | Texto simples | Sim, permanece | Não substituir | VFS | Não regredir |
| Temas XP | Azul, oliva, prata | Sim | Faixa acompanha o tema da janela | CSS | Baixo |
| IndexedDB kv | Preferências | Sim | Versões, recuperação, comentários | `getDb` | Baixo |
| Backend | Colaboração remota | Não existe | Documentar bloqueio | — | Alto se fingir colaboração |
| Service Worker | Offline | Não existe | O app já é local-first | — | Baixo |

## Decisão de bibliotecas

| Biblioteca | Licença | Decisão |
| --- | --- | --- |
| Tiptap / ProseMirror / Lexical | MIT | Não entram agora. O editor usa um modelo próprio de blocos, gravado no VFS |
| Univer | Apache-2.0 no núcleo | Não entra. A interface é contemporânea e o pacote é grande para o shell atual |
| HyperFormula | GPL-3.0 ou comercial | Não entra. Copyleft incompatível com a distribuição atual do projeto |
| ExcelJS | MIT | Não entra nesta etapa. Leitura e escrita XLSX ficam no subconjunto OOXML do projeto |
| Mammoth | BSD-2 | Não entra nesta etapa. DOCX é lido pelo XML interno |
| ONLYOFFICE / Collabora | AGPL / MPL, exigem servidor | Não entram. Não há backend |
| Yjs / Hocuspocus | MIT | Não entram sem servidor de sincronização |
| ZIP interno | código do projeto | Reutilizado para ler OOXML. A escrita ZIP fica em `src/office/zip.ts` |

## Limite de infraestrutura

Colaboração entre pessoas diferentes, link público e permissão no servidor dependem do backend ainda pendente em `docs/STATUS.md`. Nesta instalação a suíte grava localmente, guarda versões, comentários e recuperação, e sincroniza janelas do mesmo navegador por `BroadcastChannel`. Isso não é colaboração remota.
