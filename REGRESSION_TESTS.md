# Testes de regressão

## Automatizados

```
npm test
npx tsc -b --pretty false
```

Resultado desta sessão: 52 arquivos, 150 testes, aprovados. `tsc -b` passou. O login mostrou o brilho azul da esquerda, a linha laranja que afina nas pontas, a foto sem moldura laranja na tela inicial e os botões redesenhados.

Casos novos ou reforçados:

- `formula.test.ts`: VLOOKUP retangular `Bia` → `RJ`
- `formula.test.ts`: `SOMA` e `SE`
- `formula.test.ts`: `COUNTIF` com critério diferente da segunda célula
- `formula.test.ts`: `Planilha2!A1` e `SOMA(Planilha2!A1:A2)`
- `associations.test.ts`: `.bmp`, `.ico`, `.svg`
- `i18n.test.ts`: `start` em PT/EN/ES e `loc()`
- `alerts.test.ts`: risco de antivírus, ordem dos alertas e texto do balão
- `ui.test.ts`: tradução de Meu computador, Lixeira, título da janela e `uiPair` em espanhol
- `downloadCopy.test.ts`: título `48% de`, tamanho, taxa `MB/Seg` e tempo restante
- `bearshareUi.test.ts`: tempo `1:05` e restante de `4:28`
- `paths.test.ts`: instalador `.exe`/`.msi`, argv do Wine, registro Uninstall, LocalPackage e valores `str(2)`/`hex`
- `accounts.test.ts`: opções padrão com assinatura vazia e persistência da conta de notícias
- `icons.test.ts`: `.docx`/`.xlsx`/`.pptx`/`.cad` usam ícone de arquivo; atalhos `planilha` e `mirc` mantêm o ícone do aplicativo
- `browse-proxy.test.ts`: o proxy marca as páginas com COOP/COEP/CORP; `new URL(` permanece intacto; entidades HTML da Wikipédia não viram `amp%3B`
- `archive.test.ts`: endereço moderno sem ponto vira pesquisa em `https://www.google.com/search`
- `hosts.test.ts`: o site atual usa a origem isolada de loopback
- `systemFavorites.test.ts`: 66 sites em ordem alfabética, pasta única após mesclar de novo e favoritos pessoais preservados
- `openLive.test.ts`: endereço público, pesquisa e recusa de `google.local`, `about:home` e `javascript:`
- `library.test.ts`: Favoritos do Sistema permanece depois de adicionar um favorito pessoal e não pode ser excluído
- `quickLaunch.test.ts`: a faixa guarda largura maior que os ícones, ainda pode encolher e respeita o teto de 420 px
- `host.test.ts`: o relógio da barra segue o horário do computador de quem está usando o sistema
- `alerts.test.ts`: o balão de risco usa o mesmo arquivo de escudo da bandeja

## Manuais no navegador (`http://localhost:5173/`)

| ID | Passo | Resultado |
| --- | --- | --- |
| R1 | Abrir Planilha pela área de trabalho e maximizar | Aprovado |
| R2 | A1=4, A2=6, A3=`=SOMA(A1:A2)` | A3 mostrou 10 |
| R3 | Planilha → visualização de impressão | Mostrou 4, 6 e 10 |
| R4 | Planilha → gráfico de A1:A3 | Três barras |
| R5 | Abrir Redator, digitar texto, quebra de página, número de página | 2 páginas, rodapés 1 e 2 |
| R6 | Redator → Salvar | Status Salvo |
| R7 | Iniciar → Escritório → Apresentação → Duplicar slide | Surgiu o slide 2 |
| R8 | Apresentação → Tabela e Colunas | Objetos inseridos |
| R9 | MSN: entrar, abrir Arquivo | Menu com Sair e Fechar |
| R10 | Navegador → Google → pesquisar `orkut` | Endereço `google.local/search?q=orkut` |
| R11 | Painel de controle pela área de trabalho | Lista clássica de applets |
| R12 | Duplo clique em `leiame.txt` | Bloco de notas com o texto de boas-vindas |
| R13 | Caderno: digitar e Nova página | Texto da primeira página preservado |
| R14 | Calculadora 2+2 | Mostrou 4 |
| R15 | Prompt `dir` | Listou pastas de C:\ |
| R16 | ICQ: senha e Connect As | Lista Online/Offline |
| R17 | mIRC: Connect e Join `#brasil` | 12 usuários |
| R18 | BearShare: pesquisar `musica` | 6 resultados |
| R49 | BearShare 8.x: abrir My Library, tocar faixa, Mini mode e Sign In | Janela marrom com barra dourada; 13 faixas; Bicycle-bell-1 no player; Mini mode 520×118; conta local Duda |
| R132 | BearShare: abrir o player, tocar `Jean-Roch - Can you feel it`, pausar e retomar; depois Piriguete e Example | Ao abrir, o transporte mostrou Play e o áudio ficou parado; o MP3 avançou de 1,01 s para 4,52 s com o mesmo endereço; Pause e Play continuaram do mesmo ponto; Piriguete e Example também tocaram; a duração do MP3 apareceu 3:27 |
| R19 | Campo minado: Iniciante e clique | Célula mostrou 1 |
| R20 | Paciência | Cartas distribuídas |
| R115 | Abrir a pasta Jogos | Copas, Freecell, Pinball e Spider apareceram com ícones próprios |
| R116 | Iniciar → Todos os programas → Jogos | Freecell, Copas, Campo minado, Pinball, Paciência, Spider e Biblioteca de jogos |
| R117 | Freecell: Jogo → Selecionar e jogar #1 | Primeira linha J♦ 2♦ 9♥ J♣ 5♦ 7♥ 7♣ 5♥ |
| R118 | Freecell: duplo clique no A♠ | A carta foi à fundação; Movimentos: 1 |
| R119 | Spider: mover 9♠ sobre 10♠ e clicar no monte | 3♠ revelou; 10 cartas novas; Movimentos: 2 |
| R120 | Copas: passar 3 cartas e jogar 2♣ | A IA jogou; “Sua vez.” |
| R121 | Pinball: Espaço, Z e / | A bola entrou na mesa, marcou pontos e permaneceu em jogo com as palhetas |
| R122 | Recarregar e esperar o boot | A tela de boas-vindas azul apareceu com Du, o texto de clique e Desligar o computador |
| R123 | Clicar no nome Du | A área de trabalho abriu |
| R126 | Clicar no nome duda | O painel mostrou “Digite sua senha”, a seta verde e o botão de ajuda |
| R127 | Clicar na ajuda da senha | A dica da simulação apareceu |
| R128 | Digitar `teste` e clicar na seta verde | A área de trabalho abriu |
| R129 | Iniciar → Fazer logoff depois da senha | A tela de login voltou com o nome duda |
| R130 | Recarregar e comparar o login com a captura | Topo `#00309C`, fundo `#5A7EDC`, base `#1C31A4`, linha laranja, moldura dourada, seta e ajuda quadradas e Desligar em Tahoma |
| R131 | Abrir o login e clicar em duda | A tela inicial mostrou a foto com borda clara, sem laranja; o painel de senha mostrou a moldura laranja fina, a seta com haste e o Desligar com círculo e traço; a linha laranja brilhou e afinou nas pontas |
| R124 | Iniciar → Fazer logoff | A tela de boas-vindas voltou |
| R125 | Desligar o computador na tela de login, depois Cancelar | O diálogo mostrou Em espera, Desativar e Reiniciar; Cancelar voltou ao login |
| R21 | Iniciar → Tour Windows XP → Avançar | Conteúdo animado |
| R22 | ReactOS | Jogador em execução; carga do hive |
| R23 | Flash Player → Executar Quadro Flash | Quadro iniciado |
| R24 | WinRAR | Janela pediu um ZIP |
| R25 | Biblioteca de jogos | 24 itens, 8 prontos |
| R26 | Bandeja → Central de Segurança | Janela própria, faixa azul, Recursos, Firewall ATIVADO, atualizações VERIFIQUE AS CONFIGURAÇÕES, vírus NÃO ENCONTRADO, rodapé de privacidade |
| R27 | Recolher e expandir o cartão Firewall | Corpo sumiu e voltou |
| R28 | Ativar Atualizações Automáticas | Cartão passou a ATIVADO |
| R29 | Recomendações do Firewall | Diálogo abriu; OK voltou à Central |
| R30 | Barra de idiomas PT → EN → ES | Iniciar, título e Central mudaram; ES permaneceu após recarregar |
| R31 | Painel → Central de Segurança | A janela própria da Central abriu, sem menus do Painel |
| R32 | Recarregar a área de trabalho | Balão “Seu computador pode estar em risco.” com escudo vermelho e seta |
| R33 | Clicar no balão | Abriu a Central de Segurança |
| R34 | Fechar o balão no X | Balão sumiu sem abrir janela |
| R35 | Trocar idioma com o balão aberto | Textos em inglês e espanhol; voltou ao português |
| R36 | Clicar no PT da bandeja | Menu com Português, Inglês, Español e Mostrar barra de idiomas |
| R37 | Escolher Inglês | Área de trabalho, Meu computador, Painel, Iniciar e Bloco de notas em inglês; indicador EN |
| R38 | Escolher Español e recarregar | Mi PC, Panel de control, inicio e Bloc de notas; ES permaneceu |
| R39 | Voltar ao Português | Ícones e Iniciar voltaram ao português |
| R40 | Navegador → `http://naoexiste.local/pagina` | Página em branco, título da URL, “Localizando o site: naoexiste.local” e barra verde |
| R41 | Esperar o fim do carregamento da URL inexistente | “A página não pode ser exibida”; título “Servidor não encontrado - Navegador 6”; status Concluído |
| R42 | Clicar na caixa de diagnóstico da página de erro | Diálogo Diagnosticar Problemas de Conexão abriu |
| R43 | Bandeja → Central de Segurança | Faixa azul, escudo, Firewall com muro, atualizações com globo e setas, vírus com escudo vermelho, rodapé de privacidade |
| R44 | Painel → ícone Central de Segurança | Escudo colorido visível; o applet abre a janela própria |
| R45 | Navegador → `http://localhost:5173/samples/pacote-exemplo.zip` | Janela `74% de pacote-exemplo.zip`; globo, folhas e pasta; barra verde; tempo, destino e taxa; Abrir e Abrir pasta desabilitados; Cancelar |
| R46 | Esperar o fim do download | Título `pacote-exemplo.zip`; Abrir abriu o WinRAR; Abrir pasta abriu Downloads |
| R47 | Cancelar durante o download | A caixa fechou |
| R48 | Marcar Fechar a caixa quando o download for concluído | A janela fechou sozinha ao terminar |
| R50 | Recarregar e abrir Downloads | `putty-64bit-0.85-installer.msi` e `putty.exe` continuaram na pasta |
| R51 | Duplo clique no atalho PuTTY após instalar | PuTTY Configuration original abriu no GEX + Wine Web; sessão `itmsave` permaneceu |
| R52 | Minimizar e restaurar a janela do PuTTY | A janela foi para a barra e voltou |
| R53 | Gerenciador de tarefas com PuTTY aberto | Listou o processo e o pid do Wine |
| R54 | Painel → Adicionar ou remover programas → Remover PuTTY | Assistente original: Next, Remove, Remove, Finish |
| R55 | Conferir Painel e disco após desinstalar | “Nenhum programa Windows instalado”; `putty.exe` ausente em Program Files |
| R56 | Recarregar depois de desinstalar | Atalho PuTTY não voltou; MSI permaneceu em Downloads |
| R57 | Abrir Outlook Express e conferir a página inicial | Pastas à esquerda, seções Email / Grupos de notícias / Contatos com linha cinza, Dica do dia à direita, fundo branco com óculos, caneta e papel à direita |
| R66 | Fechar a dica e reabrir em Exibir → Dica do dia | A dica sumiu e voltou; Avançar mostrou o texto da assinatura na nova mensagem |
| R64 | Abrir Outlook com a dica do dia visível | Papel, caneta e óculos da captura aparecem à direita do painel central, parcialmente cobertos pela dica |
| R58 | Identidades → Gerenciar identidades | Diálogo Contas na Internet abriu |
| R59 | Configurar conta do grupo de notícias e abrir um grupo | Conta `Du notícias` em `news.local`; grupo mostrou o tópico do Tibia |
| R60 | Localizar pessoas → `Diego89` | Restou só Diego89 — Diego Souza (Recife) |
| R61 | Fechar pastas e Exibir → Mostrar pastas | Árvore sumiu e voltou |
| R62 | Dica do dia → Avançar | Texto passou para a dica de assinatura na nova mensagem |
| R63 | Conferir minimizar, maximizar e fechar no Outlook e no Media Player | Botões Luna: azul com traço/quadrado e vermelho com X; Restaurar, Ajuda e o X de Executar também |
| R65 | Conferir o ícone do BearShare na área de trabalho, no Iniciar e na janela | O urso com fones verdes aparece no atalho, no menu e na barra de título; um arquivo de áudio continua com o ícone de nota |
| R67 | Soltar um WAV com metadados no BearShare, dar nota e buscar | `Piriguete.wav` ficou em Minhas músicas; a lista mostrou Banda Local, Festa, 0:03 e faixa 4; 4 estrelas; a busca `Banda Local` restou só essa faixa |
| R68 | Duplo clique na Lixeira | Janela do Explorer com Tarefas da Lixeira, Outros locais e os itens reciclados |
| R69 | Abrir `pacote-winrar (2)` na Lixeira | Mostrou `docs` e `leiame.txt` |
| R70 | Reciclar Nova pasta, restaurar e excluir da Lixeira | A pasta voltou à área de trabalho e depois sumiu da Lixeira |
| R71 | Ir a Meu computador pela Lixeira e reabrir o ícone | A janela voltou à Lixeira |
| R72 | Abrir o Media Player, reproduzir uma faixa e trocar visualizações | Padrão Blazing Colors: Fiery Colors; menu com 39 presets dos pacotes clássicos; Color Cubes, Pulsing Colors, Trilogy, Picture, Psychedelia, Dungeon, Grind, Tunes, T3, Softy II e Winter animaram com a música; Bateria e Alquimia não apareceram |
| R73 | Conferir o ícone do mIRC na área de trabalho e no Iniciar | O logo da foto enviada aparece no atalho e no menu |
| R74 | Abrir Meus documentos e Documentos recentes | `Documento.docx`, `Pasta.xlsx`, `Apresentacao.pptx` e `Caderno.cad` usam ícones de arquivo; `Pasta (2).xlsx` aparece nos recentes com o ícone de planilha; atalhos dos programas da Oficina continuam com o ícone do aplicativo |
| R75 | Abrir a Central de Segurança e o Painel clássico | Faixa, barra de título, barra de tarefas, bandeja e o applet Central de Segurança mostraram o escudo de quatro cores com borda prateada |
| R76 | Navegador → `https://example.com/` → Abrir site atual | Barra “Site atual autorizado”; a página atual de example.com apareceu com o texto multilíngue |
| R77 | Navegador → Wikipédia → Abrir site atual | Artigos `Internet` e `World Wide Web` apareceram com busca, conteúdo e infocaixa |
| R78 | Com o site atual aberto, ir a outro endereço e usar Voltar | Continuou em “Site atual autorizado”; Voltar devolveu `example.com` atual |
| R79 | Da página inicial, com sites atuais autorizados, ir a `https://www.google.com/` | A página atual do Google apareceu dentro da janela da época, com logotipo, busca, Gmail, Imagens e Fazer login; nenhuma aba extra foi aberta |
| R80 | Ir a `https://www.google.com/imghp` e depois à Wikipédia `Internet` | Google Imagens e a Wikipédia apareceram no quadro; Voltar devolveu Imagens |
| R81 | Pesquisar `https://www.google.com/search?q=musicas+summer+hits` | A resposta ficou na janela da época; o Google mostrou tráfego incomum com a caixa “I'm not a robot”, sem o carregamento infinito; o clique abriu o desafio de imagens com as fotos carregadas, sem abrir o navegador da máquina |
| R82 | Da pesquisa do Google, ir à Wikipédia `Internet` e usar Voltar | A Wikipédia abriu no quadro; Voltar devolveu a página do Google |
| R83 | Abrir Favoritos no navegador | A pasta Favoritos do Sistema apareceu com Catálogos, Jogos e os sites em ordem alfabética; Google, CartaWeb, GeoCities, JogosJá e geocities.com continuaram na lista e na barra Links |
| R84 | Clicar em CERN – Primeiro Site da Internet | A janela da época abriu `http://info.cern.ch/` com o texto “home of the first website” |
| R85 | Ctrl+clique em Hacker News | Abriu uma segunda janela em `https://news.ycombinator.com/` com a lista real de tópicos |
| R86 | Menu Favoritos → Favoritos do Sistema → Wiby | `https://wiby.me/` mostrou o logotipo, a busca e “surprise me...” |
| R87 | Ir a `http://naoexiste-itm.invalid/` | A janela mostrou “Não foi possível abrir o site atual.” |
| R88 | Organizar Favoritos e escolher Wiby (sistema) | Renomear e Excluir ficaram desabilitados |
| R89 | Navegador → Favoritos → Favoritos do Sistema → Jogos | A lista mostrou Carmageddon até Wolfenstein: Enemy Territory — GitHub |
| R90 | Recarregar a página e reabrir o navegador | Os favoritos pessoais e a pasta do sistema voltaram; o IndexedDB tinha 106 itens, 66 sites e nenhum URL duplicado |
| R91 | Recarregar e conferir a área de trabalho | O atalho Navegador atual apareceu ao lado do Navegador da época |
| R92 | Duplo clique em Navegador atual | A janela abriu com abas, barra de endereço e Favoritos do Sistema |
| R93 | Iniciar → Todos os programas → Internet | A lista mostrou Internet Explorer e Navegador atual |
| R94 | Navegador atual → `https://web.nfsmwo.com/` → Ir | A aba real mostrou PLAY ONLINE e SINGLE PLAYER, sem o aviso OPEN IN NEW TAB |
| R95 | Navegador da época → favorito Google | O endereço ficou `http://google.local` dentro da janela clássica |
| R96 | Navegador da época → Arquivo | O menu mostrou Abrir no Navegador atual |
| R97 | Arrastar a alça da inicialização rápida para a direita | A faixa passou de 96 para 356 px, com espaço vazio depois dos ícones e a alça na borda direita |
| R98 | Arrastar a mesma alça para a esquerda | A faixa foi a 76 px, mostrou um ícone e o » |
| R99 | Recarregar a página | A inicialização rápida voltou com 220 px e a alça na borda direita |
| R100 | Olhar a barra de tarefas | O PT ficou imediatamente à esquerda da bandeja, junto da divisa |
| R101 | Clicar no PT, escolher EN e voltar para PT | O shell mudou para inglês e voltou ao português |
| R102 | Conferir o relógio da bandeja | Mostrou 22:59 e depois 23:00, iguais ao horário do computador |
| R103 | Clicar no relógio | O calendário mostrou 26/12/2026 e sábado, 26 de dezembro de 2026 |
| R104 | Duplo clique no relógio | Data e hora mostrou dezembro de 2026, dia 26 e 22:59 |
| R105 | Esperar o balão da Central | O escudo vermelho com X ficou igual ao da bandeja; os cantos do balão ficaram redondos |
| R106 | Clicar no X do balão | O aviso fechou |
| R107 | Recarregar e clicar no balão | A Central de Segurança abriu |
| R108 | Clicar no PT da bandeja | O menu abriu com fundo bege, borda escura, marca no português e Mostrar barra de idiomas |
| R109 | Passar o ponteiro em Inglês | A linha ficou azul com texto branco, como o menu da área de trabalho |
| R110 | Escolher Inglês, Mostrar barra de idiomas, Ocultar e voltar ao Português | O shell mudou para inglês e voltou; a barra flutuante apareceu e sumiu |
| R111 | Abrir o menu Iniciar | Quadro laranja na foto; Internet, E-mail, Tour, transferência, Media Player, MSN, Prompt; direita com Meus documentos até Executar |
| R112 | Clicar na foto do Iniciar | Abriu Contas de usuário com a grade de imagens |
| R113 | Escolher Peixes e Alterar imagem | A foto do Iniciar mudou para os peixes |
| R114 | Iniciar → Impressoras e aparelhos de fax | O Painel abriu o diálogo de impressoras |

## Ainda não reexecutado nesta sessão

Media Player com URL real, Outlook Importar com arquivo, persistência do firewall após reinício, arraste da alça de preenchimento, pivô visual, Propriedades de vídeo, Data e hora, Visualizador com imagem.
