# Auditoria do sistema

Data: 26/12/2026. Sessão de auditoria, correção e documentação. O sistema **não** está concluído.

## Escopo

Repositório React/Vite da máquina do tempo. Aplicativos no registro, suíte Oficina, shell XP e serviços locais.

## Achados principais

1. A Planilha estava rasa: faixa curta, numeração apertada, seleção única, sem desfazer.
2. Vários menus do MSN e da Busca eram decorativos.
3. `VLOOKUP` lia o índice da coluna a partir da tabela achatada e devolvia `#REF!`.
4. `COUNTIF` usava a segunda célula do intervalo como critério.
5. Opções do Painel (firewall, atualizações, pastas) não persistiam.
6. `tsc -b` falhava em tipos do Explorer, Flash, Taskbar, downloads e proxy.
7. O rodapé do Redator ficava logo abaixo do texto, não no pé da folha.
8. A suíte Oficina ainda não é um processador profissional completo.

## Correções desta sessão

- Planilha: 100×26, seleção de intervalo, linha e coluna, desfazer/refazer, formatação, mescla, preenchimento, alça de preenchimento, localizar, várias abas, gráfico de colunas, validação, formatação condicional, zoom, QAT, referência entre abas, tabela dinâmica simples, congelar coluna, visualização de impressão.
- Fórmulas: largura real do intervalo, argumentos posicionais corretos, nomes em português (`SOMA`, `SE`, `PROCV`), referências `Planilha2!A1`.
- Redator: desfazer/refazer, zoom, páginas separadas por quebra, régua, número de página no pé da folha.
- Apresentação: duplicar, layouts, alinhar, triângulo, desfazer, tema em todos os slides, tabela, gráfico, zoom, impressão, miniaturas coloridas.
- Caderno: desfazer, zoom, renomear seção, excluir página; Nova página passa a selecionar a página criada.
- Tabelas: desfazer, zoom, excluir linha, histórico nas criações.
- MSN: menus e busca reais; voz, webcam e telefone informam o impedimento; barra sem emoji.
- Busca: abas, pesquisa avançada, preferências e rodapé com ação.
- Media Player: Abrir URL.
- Outlook: Importar lê `.eml`/`.txt`.
- Painel: persistência local das opções; Explorer respeita ocultar arquivos de sistema e clique único.
- Associações: `.bmp`, `.ico`, `.svg`.
- Tipos: `tsc -b` passou.
- Barra de tarefas: ícones personalizados da inicialização rápida resolvem `blobUrl`. A alça da inicialização rápida agora estende a faixa para a direita, além dos ícones, e continua permitindo encolher.
- Clippy: a lâmpada de dica deixou de ser emoji.
- Central de Segurança: janela própria no layout da captura, com escudo original, Recursos, cartões e rodapé de privacidade.
- Barra de idiomas: PT, EN e ES à esquerda da bandeja, junto da divisa, com persistência.
- Relógio: a bandeja, o calendário e Data e hora seguem o horário do computador de quem está usando o sistema.
- Idioma do sistema: o clique no indicador da bandeja abre o menu da época e troca área de trabalho, Explorer, Painel, Iniciar, janelas e aplicativos.
- Menu de idiomas: o visual branco com a linha azul permanente foi trocado pelo mesmo chrome do menu da área de trabalho.
- Menu Iniciar: a foto ganhou o quadro laranja; o clique abre Contas de usuário; a lista segue a captura, sem Chrome e sem as imagens oficiais da conta.
- Jogos clássicos: Freecell, Copas, Spider e Pinball recriados com regras jogáveis, cartas e mesa originais. O zip Windows XP Games foi só inspecionado; os executáveis e a arte Microsoft não foram copiados.
- Login: o boot passou a terminar na tela de boas-vindas; o clique no usuário abre a área de trabalho.
- Login com senha: o clique no nome abre o painel da captura, com campo, seta verde e ajuda.
- Balão da Central de Segurança: aviso de risco com clique para abrir a Central. O escudo do balão é o mesmo da bandeja; os cantos ficaram redondos como balão de fala.
- BearShare 8.x: janela marrom da captura, com barra dourada, My Library, pesquisa e Mini mode. Ícones próprios em PNG.
- GEX + Wine Web: único motor para `.exe` e `.msi` do usuário; disco OPFS; atalhos; Painel; desinstalação.
- Outlook Express: página inicial no visual da captura, com ações reais de identidades, grupos de notícias, pessoas, pastas e dicas.
- Fundo da home do Outlook: papel, caneta e óculos recortados da captura enviada, visíveis à direita mesmo com a dica aberta.
- Botões da barra de título: o XP.css voltou a pintar minimizar, maximizar, restaurar, ajuda e fechar no visual Luna.
- Ícone do BearShare: o atalho passou a usar o urso com fones enviado pelo responsável; arquivos de áudio e a biblioteca do Media Player continuam com o ícone de nota.
- Outlook Express: a home ganhou as linhas das seções Email, Grupos de notícias e Contatos, e a Dica do dia permanece à direita.
- BearShare: arquivos de música entram na biblioteca, gravam em Minhas músicas e mostram título, artista, álbum, faixa e duração lidos do arquivo; a nota vai de 1 a 5 estrelas e a busca encontra a faixa.
- BearShare: a faixa recomeçava sozinha e o relógio ficava em 0:00. O player passou a manter o mesmo arquivo durante a reprodução; o MP3, o WAV e o OGG da biblioteca tocaram e o tempo avançou.
- Lixeira: abre na mesma janela do Explorer das pastas, lista os itens reciclados, restaura, exclui e esvazia.
- Media Player: as visualizações geradas (Bateria, Alquimia) foram trocadas por recriações em canvas dos pacotes clássicos, que acompanham o áudio. Os instaladores Microsoft e a arte comercial do zip não foram incorporados.
- Ícone do mIRC: o atalho passou a usar a foto enviada pelo responsável.
- Ícones de arquivo da Oficina: `.docx`, `.xlsx`, `.pptx` e `.cad` usam desenhos próprios de documento. Os atalhos dos programas continuam com o ícone do aplicativo. Os ícones oficiais do Microsoft Office não foram incorporados.
- Ícone da Central de Segurança: o escudo azul e amarelo e o 16×16 grosseiro foram trocados por um desenho original de quatro cores com borda prateada.
- Navegador: com sites atuais autorizados, “Abrir site atual” passa a mostrar a internet de hoje no quadro isolado; o proxy envia COOP/COEP/CORP para o iframe não ficar em branco.
- Navegador: o Google pelo proxy mostrava “unusual traffic” sem a caixa anti-robô. Google, YouTube e páginas que recusam iframe passam a abrir no navegador real desta máquina. A barra de endereço, com autorização, entra na internet de hoje mesmo a partir da página inicial.
- Navegador: o Google voltou a abrir dentro da janela da época. A página inicial e o Google Imagens apareceram no quadro; a pesquisa pode cair na página de tráfego incomum, ainda dentro da mesma janela.
- Navegador: a pesquisa do Google mostrava tráfego incomum com as caixas do reCAPTCHA vazias. O proxy passou a carregar o reCAPTCHA no Google, e a caixa “I'm not a robot” apareceu na janela da época.
- Navegador: a caixa do reCAPTCHA ficava no carregamento infinito. O quadro, o worker e as imagens do desafio passaram pelo proxy isolado; a caixa ficou utilizável e o clique abriu o desafio do Google dentro da janela da época.
- Navegador: a pasta Favoritos do Sistema passou a existir por padrão, com sites históricos, portes e catálogos, sem alterar os favoritos pessoais.

## Motores avaliados

| Motor | Licença | Decisão nesta sessão |
| --- | --- | --- |
| Univer | Apache-2.0 | Candidato futuro; troca grande de VFS e interface |
| HyperFormula | GPL-3.0 | Não incorporado por licença |
| Tiptap / ProseMirror | MIT | Candidato para o Redator |
| Lexical | MIT | Alternativa ao Tiptap |
| ONLYOFFICE | AGPL | Pesado; exige serviço |
| Collabora Online | MPL | Exige serviço |
| Yjs | MIT | Só faz sentido com colaboração remota |
| Fabric.js / Konva | MIT | Candidatos para a Apresentação |

A estética histórica permanece como camada sobre o motor. A troca de motor fica no roadmap, sem reescrever o que já grava no VFS.

## Testes

- `npm test`: 52 arquivos, 150 testes, todos passaram. A Lixeira foi aberta no navegador com a interface das pastas. As visualizações do Media Player foram conferidas com a música tocando. O ícone do mIRC e os ícones de arquivo da Oficina foram conferidos no navegador. O site atual autorizado abriu o Google, o Google Imagens e a Wikipédia dentro da janela da época. A pesquisa `musicas summer hits` mostrou a caixa “I'm not a robot”. A pasta Favoritos do Sistema abriu CERN, Hacker News e Wiby no navegador da época. A inicialização rápida foi estendida e reduzida pela alça. O PT ficou à esquerda da bandeja e o relógio acompanhou o computador. O balão da Central mostrou o escudo da bandeja e cantos redondos.
- `tsc -b`: passou.
- Navegador: todos os atalhos da área de trabalho foram abertos, além de Tour pelo Iniciar e `leiame.txt` por associação. O ícone do BearShare foi conferido na área de trabalho, no Iniciar e na janela.

## Evidências

- Planilha: `SOMA` = 10; impressão mostrou 4/6/10; gráfico de A1:A3 com três barras.
- Redator: texto, quebra de página, duas folhas, números 1 e 2 no pé.
- Apresentação: tabela 2×2 e gráfico de colunas.
- Caderno: texto preservado após Nova página.
- mIRC: conexão, MOTD e entrada em `#brasil`.
- ICQ: login e lista de contatos.
- ReactOS: janela do jogador em execução, carga do hive.
- Tour: Iniciar abriu o conteúdo animado.
- Central de Segurança: janela própria; Firewall recolhido ATIVADO; atualizações amarelas; vírus NÃO ENCONTRADO; Painel mostrou o escudo; ícones da captura conferidos.
- Navegador: carregamento em branco com “Localizando o site: naoexiste.local”; erro “A página não pode ser exibida”; about:home voltou.
- Download: `pacote-exemplo.zip` abriu a caixa com animação, 74%, 432 KB de 580,2 KB e 132,92 KB/Seg; Cancelar, Abrir, Abrir pasta e fechar ao concluir funcionaram.
- Bandeja: menu de idiomas no padrão da captura; EN mostrou My computer, Control Panel e Notepad; ES mostrou Mi PC e persistiu após recarregar.
- Balão: título de risco, texto do antivírus e abertura da Central pelo clique.
- BearShare 8.x: My Library com 13 faixas; pesquisa `musica` com 6 resultados; Bicycle-bell-1 na barra dourada; Mini mode; Sign In local.
- Wine: PuTTY 0.85 instalado e executado; após Remover, o Painel ficou sem programas Windows e o atalho não voltou ao recarregar.
- Outlook: home com foto à direita; Identidades abriu contas; grupos listaram comunidades; Localizar pessoas filtrou Diego89; pastas ocultaram e voltaram pelo menu Exibir.
- Fundo do Outlook: com a dica aberta, papel, caneta e óculos da captura aparecem à direita do painel central.
- Janelas: Outlook e Media Player mostraram minimizar/maximizar azuis e fechar vermelho; Data e hora mostrou Ajuda azul e Fechar vermelho; Executar fechou pelo X vermelho.
- Media Player: Blazing Colors, Color Cubes, Pulsing Colors, Trilogy I–III, Picture, Picture II, Psychedelia, Dungeon, Grind, Tunes, T3, Softy II e Winter reagiram à faixa em reprodução; o menu teve 39 presets e nenhum Bateria/Alquimia.
- mIRC: área de trabalho e Iniciar mostraram o logo da foto enviada.
- Oficina: Meus documentos mostrou ícones próprios em `Documento.docx`, `Pasta.xlsx`, `Apresentacao.pptx` e `Caderno.cad`; Documentos recentes mostrou `Pasta (2).xlsx` com o ícone de planilha.
- Central de Segurança: faixa, barra de título, barra de tarefas, bandeja e Painel clássico mostraram o escudo de quatro cores.
- Navegador: `example.com` atual, Wikipédia `Internet` e `World Wide Web` abriram com “Site atual autorizado”; Voltar devolveu o example.com atual.
- Navegador: da página inicial, a busca do Google mostrou o painel do navegador real; a aba verdadeira mostrou “I'm not a robot”. A Wikipédia `Internet` abriu dentro da janela; Voltar devolveu `about:home`.
- Navegador: `https://www.google.com/` mostrou o Google atual na janela da época; `imghp` mostrou Imagens; a Wikipédia `Internet` abriu no mesmo quadro; Voltar devolveu Imagens. A pesquisa `wikipedia` permaneceu na janela e mostrou a página de tráfego incomum.
- Navegador: `https://www.google.com/search?q=musicas+summer+hits` mostrou “I'm not a robot” dentro da janela da época. A página inicial do Google e o Google Imagens continuaram no quadro. A Wikipédia `Internet` abriu; Voltar devolveu o Google.
- Navegador: Favoritos do Sistema listou 66 sites, Jogos e Catálogos; CERN mostrou o primeiro site; Ctrl+clique abriu o Hacker News em outra janela; Wiby abriu pelo menu; após recarregar os favoritos pessoais e a pasta do sistema permaneceram.
- Navegador atual: o atalho e o Iniciar abriram o programa; `https://web.nfsmwo.com/` mostrou PLAY ONLINE e SINGLE PLAYER numa aba real; o Google pessoal continuou em `http://google.local` na janela da época.
- Inicialização rápida: a alça levou a faixa a 356 px com espaço vazio depois dos ícones; o arraste à esquerda reduziu a 76 px e mostrou o »; após recarregar a faixa ficou em 220 px.
- Bandeja: o PT ficou à esquerda da divisa; o relógio mostrou 22:59 e 23:00, iguais ao computador; o calendário mostrou 26/12/2026.
- Balão da Central: o escudo vermelho com X ficou igual ao da bandeja; os cantos ficaram redondos; o clique abriu a Central.
- Menu de idiomas: fundo bege, borda `#716F64` e separador cinza; o destaque azul apareceu no ponteiro sobre Inglês; EN, PT, Mostrar e Ocultar barra de idiomas funcionaram.
- Menu Iniciar: quadro laranja visível na foto; o clique abriu Contas de usuário; Peixes apareceu no Iniciar e Floresta azul voltou depois; Impressoras e aparelhos de fax abriu pelo Iniciar.
- Jogos: a pasta mostrou Copas, Freecell, Pinball e Spider; o Iniciar listou os seis jogos; Freecell #1, Spider, Copas e Pinball foram jogados no navegador.
- Login: depois do boot a tela azul mostrou Du; o clique abriu a área de trabalho; o logoff voltou ao login; Desligar o computador abriu o diálogo e Cancelar fechou.
- Login com senha: o clique em duda abriu “Digite sua senha”; a ajuda mostrou a dica; a seta verde entrou com `teste`; o logoff voltou ao login.
- Login visual: topo `#00309C`, fundo `#5A7EDC`, base `#1C31A4`, moldura dourada, seta e ajuda quadradas e Desligar em Tahoma, no tamanho da captura.
- Login: a tela inicial mostrou a foto com borda clara; o painel de senha mostrou a moldura laranja fina; a linha laranja brilhou e afinou nas pontas; a seta, a ajuda e o Desligar foram redesenhados.
