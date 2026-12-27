# Limitações conhecidas

O sistema funciona localmente. A auditoria **não** está encerrada.

## Infraestrutura

- Sem backend, contas remotas ou WebSocket.
- Colaboração remota bloqueada.
- Sem Service Worker.
- `window.alert` e `window.prompt` ainda aparecem em vários diálogos.

## Suíte Oficina

- Motor próprio, não Univer/Tiptap.
- Redator formata o bloco, não a seleção parcial.
- Paginação do Redator segue quebras explícitas; não calcula overflow automático de texto.
- PDF sai pela impressão do navegador.
- DOCX/XLSX/PPTX são subconjunto OOXML.
- Planilha tem pivô simples, alça de preenchimento e referência entre abas; XLSX ainda não leva estilos.
- Apresentação tem tabela e gráfico simples; falta mestre, PPTX fiel e PDF próprio.
- Sem ícones de comando na faixa.

## Sistema

- Firewall e atualizações do Painel persistem só neste navegador; não há rede real.
- A Central de Segurança informa proteção contra vírus NÃO ENCONTRADO, porque a simulação não instala antivírus. O Firewall e a ajuda vêm do pacote CC0; as atualizações, o antivírus e os selos da janela são desenhos próprios. O balão de aviso usa o mesmo escudo da bandeja e tem cantos redondos.
- Se os sites atuais estiverem autorizados, a barra de endereço abre a internet de hoje dentro da janela da época, pelo proxy local isolado. A página inicial do Google e o Google Imagens abriram nesse quadro. A pesquisa do Google pode responder com a página de tráfego incomum; nessa página a caixa “I'm not a robot” carrega e o clique abre o desafio de imagens do Google. A pessoa conclui a verificação; o sistema não marca a caixa nem resolve o desafio. Depois de várias tentativas, o Google pode responder “Please try your request again later”. Os resultados saem depois da autorização. Sem autorização, a falha usa a página clássica “A página não pode ser exibida”. A Busca da simulação continua na página clássica.
- A pasta Favoritos do Sistema entra por padrão, com 66 sites históricos, The Earth, Oldweb.today, portes de jogos e catálogos. Os favoritos pessoais permanecem. Os itens de sistema não podem ser renomeados nem excluídos. Os favicons vêm do próprio site pelo proxy; se falharem, aparece o ícone genérico de página. Alguns endereços recusam robôs ou ficam fora do ar; a janela mostra a falha real, inclusive “Não foi possível abrir o site atual”. Os jogos não são hospedados: o favorito só aponta para o endereço público. Need for Speed: Underground 2 usa o repositório `th0mk/nfsu2-web`. OpenLara abre em HTTP. QuakeJS já respondeu 522 nesta rede.
- O Navegador atual abre o endereço real numa aba do navegador desta máquina, para jogos e sites que recusam o quadro da época. A janela do programa guarda o endereço, as abas e os favoritos. O Navegador da época continua abrindo o Google e as páginas antigas dentro da janela clássica. O produto não instala Chrome, Firefox nem Edge e não usa os ícones oficiais desses programas.
- A inicialização rápida do Retro XP pode ser estendida para a direita e reduzida para a esquerda pela alça pontilhada. A largura fica entre 52 e 420 px e persiste neste navegador. Com a barra de tarefas bloqueada, a alça some.
- A barra de idiomas troca PT, EN e ES no shell, na área de trabalho, no Explorer, no Painel, nos títulos e nos aplicativos que já tinham texto bilíngue. O menu usa o mesmo chrome do menu da área de trabalho. Alguns diálogos internos da Oficina e falas dos personagens ainda podem permanecer no idioma original do conteúdo.
- O menu Iniciar segue a captura enviada: quadro laranja na foto e clique para Contas de usuário. Chrome, Firefox e Edge não entram no menu. As imagens da conta são as fotos da simulação, sem as figuras oficiais do Windows. Downloads, Favoritos e Meus locais de rede continuam em Meu computador, no navegador e na área de trabalho.
- O relógio da barra de tarefas, o calendário e Data e hora seguem o horário do computador de quem está usando o sistema. A data histórica da máquina do tempo continua no Painel de controle e ainda filtra programas e páginas da época. O navegador não altera o relógio do sistema hospedeiro.
- Webcam, voz e telefone do MSN não existem nesta simulação.
- WinRAR abre ZIP.
- Programas Windows usam somente GEX + Wine Web. O motor pede WebGPU, isolamento COOP/COEP e um disco OPFS aberto por uma aba de cada vez. A rede do hóspede passa pelo proxy Wisp. Vulkan não está disponível. Nem todo `.exe` ou `.msi` funciona; a falha aparece como erro real.
- No Wine deste pacote, `msiexec /x` do PuTTY reabre o assistente de instalação. A desinstalação pelo Painel abre o MSI em cache com `/i`, segue a manutenção Remove e, se a pasta permanecer, apaga o restante no disco virtual.
- A tela do programa Windows fica no tamanho nativo da janela hóspede. Maximizar a janela React não estica o canvas, para o ponteiro continuar alinhado.
- O áudio do Wine só começa depois de um gesto do usuário.
- A caixa de download segue a velocidade simulada da internet. Endereços da própria origem, como o pacote de exemplo local, baixam direto; outros endereços passam pelo proxy, que recusa IP privado. Os ícones da animação são desenhos próprios.
- BearShare pesquisa metadados da simulação; não há rede Gnutella real. A janela 8.x segue a captura marrom e dourada, com ícones próprios. O ícone do aplicativo é o urso com fones enviado pelo responsável. Arquivos MP3, WAV e OGG entram na biblioteca e ficam em Minhas músicas; título, artista, álbum, faixa e duração saem das tags do arquivo quando existem. A nota de 1 a 5 estrelas fica neste computador. Sign In, amigos e Burn ficam neste computador; não há loja nem gravador de CD.
- Janelas abertas não voltam depois de recarregar a página.
- A Lixeira usa a janela do Explorer. Não há a coluna “Local original” da época; restaurar devolve o item à pasta de origem quando ela ainda existe.
- As visualizações do Media Player recriam em canvas os pacotes clássicos e acompanham o áudio. Os instaladores Microsoft e a arte comercial de Grind, Tunes, T3 e Dungeon não entram no produto.
- O ícone do mIRC é a foto enviada pelo responsável. Os arquivos da Oficina usam ícones próprios de documento, sem os ícones oficiais do Microsoft Office. Os atalhos dos programas da suíte continuam com o ícone do aplicativo.
- Títulos comerciais da biblioteca só abrem com arquivos da cópia do usuário ou URL autorizada.
- Freecell, Copas, Spider e Pinball são recriações jogáveis originais. O zip Windows XP Games foi só inspecionado: `freecell.exe`, `mshearts.exe`, `spider.exe`, `winmine.exe`, `sol.exe`, `cards.dll` e os arquivos do Pinball da Microsoft não entram no produto. As cartas usam faces próprias. O Pinball usa a mesa Cadete Espacial, sem a arte 3D Pinball. A IA de Copas é simples. O Freecell reproduz a distribuição dos números de jogo no padrão clássico.
- Os grupos de notícias do Outlook Express usam as comunidades locais da simulação. Não há servidor NNTP real. A foto de fundo da página inicial foi recortada da captura enviada; o painel da Dica do dia cobre a borda direita do papel, da caneta e dos óculos, como no original. As seções Email, Grupos de notícias e Contatos usam a linha cinza da captura. Não há logotipo oficial do MSN.
- A tela de login do Retro XP segue as cores, o brilho azul, a linha laranja, os botões, os tamanhos e o Tahoma da captura de boas-vindas, com emblema original Retro XP. A foto fica com borda clara na tela inicial e com moldura laranja fina só no painel de senha. O logotipo oficial do Windows e o texto de copyright da Microsoft não entram no produto. O clique no nome abre “Digite sua senha”; qualquer senha da simulação entra, inclusive o campo em branco.
- O XP.css reconhece os botões Luna da barra de título só com `aria-label` em inglês. O nome acessível desses botões fica em inglês; a dica (`title`) segue o idioma da sessão.

## Histórico

A reprodução evita logotipos e arquivos oficiais sem autorização, salvo o Tour cujo pacote foi fornecido pelo responsável. A Busca usa a página clássica da simulação, não o Google atual.
