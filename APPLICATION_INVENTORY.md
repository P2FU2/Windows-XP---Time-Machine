# Inventário de aplicativos

Fonte: `src/apps/registry.tsx`. `social` existe no código e está bloqueado em `launch.ts`.

| ID | Nome | Arquivo principal | Aberto nesta sessão | Estado observado |
| --- | --- | --- | --- | --- |
| explorer | Meu computador | `src/apps/explorer/ExplorerApp.tsx` | Sim | Abriu; opções de pasta lidas do Painel |
| recycle | Lixeira | `ExplorerApp.tsx` | Sim | Janela do Explorer com Tarefas da Lixeira, Outros locais, pastas recicladas, restaurar e excluir |
| notepad | Bloco de notas | `src/apps/notepad/NotepadApp.tsx` | Sim | Digitou texto; fechar pediu para salvar |
| calculator | Calculadora | `src/apps/calculator/CalculatorApp.tsx` | Sim | 2+2 mostrou 4 |
| prompt | Prompt | `src/apps/prompt/PromptApp.tsx` | Sim | `dir` listou pastas de C:\ |
| paint | Paint | `src/apps/paint/PaintApp.tsx` | Sim | Caixa de ferramentas e Pincel |
| viewer | Visualizador | `src/apps/viewer/ImageViewerApp.tsx` | Associação | bmp/ico/svg no código; janela não reaberta com arquivo |
| control-panel | Painel de controle | `src/apps/control-panel/ControlPanelApp.tsx` | Sim | Lista clássica; o ícone Central de Segurança abre a janela própria; Contas de usuário abre a janela da foto |
| user-accounts | Contas de usuário | `src/apps/control-panel/UserAccountsApp.tsx` | Sim | Abriu pelo clique na foto do Iniciar; a grade mostrou as fotos da simulação; Alterar imagem trocou a foto |
| security-center | Central de Segurança do Windows | `src/apps/control-panel/SecurityCenter.tsx` | Sim | Faixa com escudo de quatro cores; o balão mostrou o mesmo escudo vermelho da bandeja, com cantos redondos, e o clique abriu a janela |
| display | Vídeo | `DisplayApp.tsx` | Código | Não reaberto nesta continuação |
| datetime | Data e hora | `DateTimeApp.tsx` | Sim | Mostrou dezembro de 2026, dia 26 e 22:59, no horário deste computador |
| taskbar | Barra de tarefas | `TaskbarPropsApp.tsx` | Sim | A alça da inicialização rápida estendeu e reduziu a faixa; o PT ficou à esquerda da bandeja; o menu de idiomas abriu no visual do menu da área de trabalho; o relógio mostrou 23:11, igual ao computador |
| information | Information | `InformationApp.tsx` | Sim | Textos de ajuda e créditos |
| minesweeper | Campo minado | `MinesweeperApp.tsx` | Sim | Menu Jogo, Iniciante, célula revelou 1 |
| solitaire | Paciência | `SolitaireApp.tsx` | Sim | Cartas distribuídas; menu Distribuir |
| freecell | Freecell | `FreecellApp.tsx` | Sim | Jogo #1 no padrão Microsoft; A♠ foi à fundação |
| hearts | Copas | `HeartsApp.tsx` | Sim | Passou 3 cartas, jogou 2♣ e a IA respondeu |
| spider | Spider | `SpiderApp.tsx` | Sim | 10 colunas; 9♠ sobre 10♠; o monte distribuiu 10 cartas |
| pinball | Pinball | `PinballApp.tsx` | Sim | Mesa Cadete Espacial; espaço lançou; bumpers marcaram; a bola caiu depois das palhetas |
| messenger | MSN | `MessengerApp.tsx` | Sim | Login, lista e menus reais |
| music | BearShare | `MusicApp.tsx`, `BearShareV8.tsx` | Sim | Biblioteca com metadados, estrelas e busca; `Piriguete.wav` gravado em Minhas músicas; o player tocou Jean-Roch, Piriguete e Example sem reiniciar |
| browser | Navegador | `BrowserApp.tsx` | Sim | Home, captura da data, Google atual e Google Imagens dentro da janela, pesquisa com “I'm not a robot” e desafio de imagens quando o Google pede, Wikipédia de hoje, pasta Favoritos do Sistema, carregamento em branco e página “A página não pode ser exibida” |
| live-browser | Navegador atual | `src/apps/live-browser/LiveBrowserApp.tsx` | Sim | Atalho, Iniciar, abas e favoritos; `https://web.nfsmwo.com/` abriu numa aba real com PLAY ONLINE e SINGLE PLAYER |
| download | Download | `src/apps/download/DownloadApp.tsx` | Sim | Caixa clássica com animação; 74% de `pacote-exemplo.zip`; Abrir, Abrir pasta, Cancelar |
| player | Windows Media Player | `PlayerApp.tsx` | Sim | Visualizações dos pacotes clássicos em canvas, reagindo à música; clique troca o preset e o botão direito abre o menu com 39 itens |
| icq | ICQ | `IcqApp.tsx` | Sim | Login e lista Online/Offline |
| outlook | Outlook Express | `OutlookApp.tsx` | Sim | Home com linhas das seções, Dica do dia, fundo de papel, caneta e óculos; Identidades, grupos locais, Localizar pessoas e pastas com ação real |
| mirc | mIRC | `MircApp.tsx` | Sim | Conectou, MOTD, entrou em `#brasil`; ícone da foto enviada na área de trabalho e no Iniciar |
| emu-library | Biblioteca de jogos | `LibraryApp.tsx` | Sim | 24 itens, 8 prontos |
| emu-player | Jogador | `emulation/PlayerApp.tsx` | Sim via ReactOS | Carga do hive; Pausar/Reiniciar habilitados |
| flash-player | Flash Player | `FlashPlayerApp.tsx` | Sim | Executar Quadro Flash |
| file-transfer | File Transfer | `FileTransferApp.tsx` | Sim | Destino C:\Downloads |
| tour | Tour Windows XP | `TourApp.tsx` | Sim | Iniciar → Tour; conteúdo animado |
| winrar | WinRAR | `WinRarApp.tsx` | Sim | Abriu; pede um ZIP |
| redator | Redator | `WriterApp.tsx` | Sim | Texto, régua, duas páginas, números 1 e 2, salvou; `.docx` usa ícone de arquivo |
| planilha | Planilha | `SheetApp.tsx` | Sim | `SOMA` = 10; impressão; gráfico A1:A3; `.xlsx` usa ícone de arquivo |
| apresentacao | Apresentação | `SlidesApp.tsx` | Sim | Tabela e gráfico inseridos; `.pptx` usa ícone de arquivo |
| caderno | Caderno | `NotesApp.tsx` | Sim | Texto e Nova página; `.cad` usa ícone de arquivo |
| tabelas | Tabelas | `DatabaseApp.tsx` | Sim | Novo registro e aba Criar |
| wine | Programas Windows | `src/apps/wine/WineApp.tsx` | Sim | Instalou e desinstalou o PuTTY 0.85 pelo GEX + Wine Web; Downloads manteve o MSI |
| social | Círculo | `SocialApp.tsx` | Não | Bloqueado |

Serviços compartilhados: VFS, associações, janelas (botões Luna da barra de título), barra de tarefas, menu Iniciar com quadro laranja na foto e Contas de usuário, tela de login de boas-vindas no visual da captura, Clippy, relógio virtual, IndexedDB, `OfficeChrome`, motor de fórmulas, OOXML parcial.
