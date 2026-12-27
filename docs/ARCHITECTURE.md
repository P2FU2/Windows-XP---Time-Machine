# Arquitetura — Fase 1

A aplicação é local-first. O frontend React conversa com uma camada de repositórios. Hoje a implementação usa IndexedDB; a mesma interface pode receber um adaptador HTTP/PostgreSQL depois.

## Módulos

- `src/os/setup` e `src/os/boot`: primeira execução, boot e sessão; no Retro XP o boot termina em `login`, na tela de boas-vindas com as cores e os botões da captura; o clique no usuário abre o painel de senha e a seta verde abre a área de trabalho
- `src/os/desktop`, `src/os/taskbar`, `src/os/window-manager`: shell; no Retro XP os botões da barra de título usam `aria-label` em inglês (`Minimize`, `Maximize`, `Restore`, `Help`, `Close`) para o XP.css aplicar o visual Luna, e `title` no idioma da sessão. A inicialização rápida guarda `quickLaunchWidth` entre 52 e 420 px; a alça da borda direita altera essa largura e o valor volta do IndexedDB. O indicador PT/EN/ES fica à esquerda da bandeja; o menu de idiomas usa o mesmo chrome do menu de contexto da área de trabalho; o relógio da bandeja usa `hostClockDate`. O menu Iniciar abre `user-accounts` ao clicar na foto de perfil
- `src/os/vfs`: sistema de arquivos virtual; a Lixeira abre no Explorer e lista os nós com `parentId` da lixeira, inclusive os marcados como excluídos
- `src/apps/download`: caixa de progresso do download, aberta pelo navegador e pelo Explorer
- `src/wine` e `src/apps/wine`: GEX + Wine Web, disco OPFS, instalação, execução e desinstalação de programas Windows do usuário
- `public/gex-wine`: runtime e prefixo do Wine Web, servidos em `/gex-wine/` com isolamento de origem cruzada
- `src/os/clock` e `src/os/historical`: o relógio da barra de tarefas lê a hora do computador hospedeiro; a data histórica continua no motor de época e no Painel
- `src/apps`: contrato comum e programas instalados; o BearShare usa o ícone `public/icons/bearshare/app.png`, grava áudio em Minhas músicas, lê tags ID3, WAV INFO e comentários OGG e mantém o mesmo blob enquanto a faixa toca; o Media Player desenha as visualizações em canvas a partir do analisador de áudio, sem binários de pacotes oficiais; o mIRC usa `public/icons/mirc.png`; arquivos da Oficina usam `public/icons/office/file-*.png`, e os atalhos dos programas usam `public/icons/office/*.png`; o navegador abre capturas da data e, com autorização, o site atual via `/itm-browse` em origem isolada de loopback, com COOP/COEP/CORP, inclusive páginas que recusam iframe direto; o reCAPTCHA do Google carrega o script no Google e o quadro, o worker e as imagens do desafio pelo proxy isolado, para a caixa de verificação abrir e o clique mostrar o desafio; a chave `browser-library` do IndexedDB guarda os favoritos pessoais e reinsere a pasta Favoritos do Sistema sem duplicar URLs; o Navegador atual abre o endereço real numa aba do navegador desta máquina; Freecell, Copas, Spider e Pinball ficam em `src/apps/games`, com cartas e mesa originais, sem os executáveis Microsoft
- `src/apps/outlook`: cliente de e-mail com contas locais, IMAP/POP, página inicial com seções em linha, Dica do dia e fundo `public/outlook/oe-home-bg.png`, grupos de notícias da simulação e catálogo de endereços
- `src/apps/control-panel`: a Central de Segurança usa o escudo original `public/icons/xp/cpl/wsc-shield.png`; o balão e a bandeja usam `public/icons/xp/wsc-tray-ok.png`, `wsc-tray-warn.png` e `wsc-tray-bad.png`
- `src/emulation`: catálogo JSON, licenças, importação e saves dos jogos retrô
- `src/data/repositories`: persistência
- `public/emulation`: motores hospedados, runtime em iframe e conteúdo autorizado

## Contrato de aplicativo

Cada app declara `id`, tamanho, `singleton` e `render(ctx)`. O gerenciador de janelas abre, foca, minimiza e fecha. O estado durável vai para o VFS ou para o repositório de scores.

## Modelo futuro

As fases seguintes devem acrescentar entidades relacionais para usuários, personagens, amizades, comunidades, mensagens, e-mails, metadados musicais, páginas históricas, jogos, inventários e memórias. O campo `historicalDate` já separa a data do universo do `createdAt` real.

IDs reservados, ainda sem ícone no desktop: `social`, `messenger`, `mail`, `music`, `browser`, `search`, `gameportal`.

## Suíte Oficina

A suíte fica em `src/office` e nos aplicativos `redator`, `planilha`, `apresentacao`, `caderno` e `tabelas`. O modelo do documento é independente da faixa. A gravação usa o VFS. Versões e recuperação usam o store `kv` do IndexedDB. A leitura de DOCX, XLSX e PPTX usa o leitor ZIP já existente. Os arquivos gravados usam ícones próprios em `public/icons/office/file-*.png`; os atalhos dos programas usam os ícones de aplicativo. A auditoria está em `docs/OFFICE_AUDIT.md`.
