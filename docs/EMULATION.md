# Emulação e jogos retrô

O desktop continua em React 19, TypeScript e Vite. O gerenciador de janelas Zustand, o VFS e o IndexedDB permanecem iguais. A biblioteca e o jogador entram como dois aplicativos: `emu-library` e `emu-player`.

A referência técnica é o Emupedia: catálogo JSON, motores carregados sob demanda, conteúdo separado do emulador e execução isolada.

## Camadas

1. O código dos emuladores e da integração fica neste repositório, em `public/emulation/engines/` e `src/emulation/`.
2. `public/emulation/catalog.json` cadastra nome, ano, plataforma, motor, formato, limitações e caminho do conteúdo.
3. `storage.baseUrl` aponta para a pasta local `public/emulation/content/` ou para um bucket remoto, como Cloudflare R2, quando houver arquivos autorizados.
4. Capas só aparecem quando o usuário importa a própria imagem junto com o arquivo do jogo.
5. `public/emulation/licenses.json` registra licença, origem e arquivos de cada integração.
6. `public/emulation/runtime/player.html` sobe o motor dentro de um iframe.
7. `src/apps/emulation/` abre a biblioteca e o jogador no gerenciador de janelas.
8. Arquivos enviados pelo usuário, URLs cadastradas, capas importadas e saves ficam no IndexedDB (`kv` e `blobs`).

## Motores

| Motor | Uso | Isolamento |
| --- | --- | --- |
| JS-DOS | MS-DOS | iframe + `emulators.dosboxDirect` |
| EmulatorJS | NES, SNES, GBA e outros núcleos presentes | iframe + `loader.js` |
| Ruffle | SWF | iframe + `RufflePlayer` |
| v86 | PC e firmware aberto | iframe + `V86` |
| WebAssembly / WebGL | páginas portadas | iframe da página |
| wc3-wasm | Warcraft III com dados da cópia do usuário | iframe do cliente hospedado |
| WebXash / Xash3D | Half-Life e Counter-Strike com arquivos da instalação | iframe do motor hospedado |
| DiabloWeb, OpenLara, Most Wanted | portes previstos | adaptador; o motor só entra com licença conferida |
| Iframe | apps que permitem incorporação | iframe com sandbox |
| Streaming | preparação WebRTC | iframe do adaptador |

O catálogo escolhe o ambiente (`runtime` e `engine`). A extensão do arquivo continua só como pista na importação avulsa.

O iframe é destruído ao fechar a janela (`about:blank`), o que libera memória do motor.

## Biblioteca extensível

A Biblioteca de jogos é a pasta em que os emuladores e os jogos são executados. A janela segue o Explorer do Windows XP: menus Arquivo, Editar, Exibir, Ferramentas e Ajuda, barra de tarefas, painel de categorias e motores, modos Ícones, Lista e Detalhes, pesquisa, propriedades e barra de status. Duplo clique ou Enter abre o jogador.

A biblioteca não depende de alterar o código-fonte para incluir um título novo:

- **Instalar ISO/MDX**, **Subir ZIP** e **Importar jogo** leem o arquivo local. O ZIP é inspecionado pelo diretório central, o arquivo interno é extraído e o jogo aparece na biblioteca e como atalho na área de trabalho.
- MDX e ISO de CD são convertidos para ISO9660 de 2048 bytes e montados no v86. Um CD instalador Windows não inicia o ReactOS pelo atalho do jogo. SETUP.EXE só executa se o usuário anexar um disco Windows que possui.
- O atalho ReactOS na área de trabalho inicia o mesmo sistema sozinho, sem CD. Na janela do v86 a tela é ajustada ao tamanho visível e o mouse fica alinhado ao cursor do sistema convidado.
- A capa enviada pelo usuário vira o ícone do atalho. Propriedades, no botão direito, altera esse ícone.
- **Cadastrar URL** guarda um endereço http/https autorizado nas famílias Web, WASM ou Streaming. O jogador tenta iframe e oferece janela externa se a origem bloquear a incorporação.
- A ficha do item mostra motor, formato e limitações técnicas. Itens do usuário podem ser editados ou removidos.
- Arquivos grandes ficam no OPFS quando o navegador oferece essa pasta; o IndexedDB guarda catálogo, fichas e saves. A inspeção de ZIP lê só o diretório central. O limite fixo de 700 MB saiu; a cota do navegador e o armazenamento persistente passam a valer. Saves podem ser exportados.

## Conteúdo

O produto não distribui ROM, SWF, ISO ou executável comercial. Os itens instalados são originais: Coleta DOS, Bloco NES, Quadro Flash, PC antigo, Pong WebGL, Clique original e o adaptador de streaming. O catálogo também lista títulos que só abrem depois que o usuário anexa a própria cópia ou cadastra uma URL autorizada. Sites comerciais não entram sozinhos.

A expiração de patente não encerra o direito autoral de um jogo, de uma capa ou de um site. O produto não cadastra sites comerciais de terceiros. MDX e ISO enviados pelo usuário são convertidos e montados. Um CD instalador Windows não inicia o ReactOS pelo atalho do jogo; o programa só executa se o usuário anexar a própria imagem de Windows. Sites que recusam incorporação continuam bloqueados pelo próprio site.
