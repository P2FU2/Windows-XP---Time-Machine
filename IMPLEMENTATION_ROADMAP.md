# Roteiro de implementação

Estado: auditoria em andamento. Não declarar o projeto concluído.

## Feito nesta sessão

- Documentos de qualidade na raiz.
- Planilha utilizável com fórmula em português, referência entre abas, gráfico, impressão, alça e pivô simples.
- Correção de VLOOKUP/COUNTIF.
- Redator com páginas, régua, desfazer e número no pé da folha.
- Apresentação com duplicar, layout, tabela, gráfico e desfazer.
- Caderno e Tabelas com desfazer e ações de edição.
- Menus falsos do MSN e da Busca.
- Persistência das opções do Painel.
- Importação do Outlook e Abrir URL do Media Player.
- `tsc -b` limpo e 117 testes.
- Janela clássica de download com animação, progresso, Cancelar, Abrir e Abrir pasta.
- BearShare 8.x no visual da captura: chrome marrom, barra dourada, painel lateral e biblioteca.
- Navegador com carregamento em branco e página clássica de erro; Central de Segurança com ícones e faixa no visual da captura.
- Central de Segurança em janela própria, com o layout, os cartões e os ícones da captura; barra de idiomas PT/EN/ES e balão de aviso na bandeja.
- Troca de idioma do sistema pelo indicador da bandeja, com menu no padrão da captura.
- Abertura no navegador dos atalhos da área de trabalho e do Tour.
- GEX + Wine Web: download, instalação, execução, persistência e desinstalação de programas Windows compatíveis.
- Outlook Express: página inicial no visual das capturas, com fundo fotográfico, identidades, grupos de notícias locais e dicas.
- Fundo da home do Outlook recortado da captura enviada, visível à direita com a dica aberta.
- Botões da barra de título do Retro XP no visual Luna: minimizar e maximizar azuis, fechar vermelho.
- Ícone do BearShare: urso com fones enviado pelo responsável, em PNG com fundo transparente.
- Outlook Express: linhas das seções Email, Grupos de notícias e Contatos, com a Dica do dia à direita.
- BearShare: adicionar músicas, pasta Minhas músicas, metadados, estrelas e busca na biblioteca.
- BearShare: a reprodução deixa de reiniciar a faixa; o tempo avança e Pause/Play retomam do mesmo ponto.
- Lixeira: abre na mesma janela do Explorer das pastas, com tarefas de restaurar e esvaziar.
- Media Player: visualizações dos pacotes clássicos recriadas em canvas, reagindo à música; os instaladores do zip não foram incorporados.
- Ícone do mIRC: foto enviada pelo responsável, em PNG com fundo transparente.
- Ícones de arquivo da Oficina: documento, planilha, apresentação e caderno com desenhos próprios; atalhos dos programas inalterados.
- Ícone da Central de Segurança: escudo original de quatro cores com borda prateada na faixa, no Painel, na barra de título, na barra de tarefas e na bandeja.
- Navegador: sites atuais autorizados abrem a internet de hoje no quadro isolado, com o chrome da época.
- Navegador: Google e YouTube abrem no navegador real desta máquina, para a verificação anti-robô aparecer; a barra de endereço entra no site atual mesmo a partir da página inicial.
- Navegador: o Google atual volta a abrir dentro da janela da época, no mesmo quadro dos outros sites autorizados.
- Navegador: a pesquisa do Google, quando cai em tráfego incomum, mostra a caixa “I'm not a robot” dentro da janela da época.
- Navegador: a caixa do reCAPTCHA deixa o carregamento infinito; o clique abre o desafio de imagens do Google para a pessoa concluir.
- Navegador: pasta Favoritos do Sistema com sites históricos, portes e catálogos, persistente e sem apagar os favoritos pessoais.
- Navegador atual: programa e atalho que abrem o endereço real no navegador desta máquina, para jogos e sites que pedem um motor atual.
- Inicialização rápida: a alça estende a faixa para a direita, além dos ícones, e ainda reduz para a esquerda.
- Barra de tarefas: o PT fica à esquerda da bandeja, junto da divisa; o relógio segue o horário do computador de quem está usando o sistema.
- Balão da Central: o escudo vermelho ficou igual ao da bandeja; os cantos do aviso ficaram redondos como balão de fala.
- Menu de idiomas: o clique no PT abre o mesmo visual do menu da área de trabalho, com fundo bege, borda escura e destaque azul só no ponteiro.
- Menu Iniciar: lista no padrão da captura, quadro laranja na foto de perfil e clique na foto abre Contas de usuário para trocar a imagem.
- Jogos clássicos: Freecell, Copas, Spider e Pinball recriados de forma jogável, com ícones originais, pasta Jogos e menu Iniciar. Os binários do zip Windows XP Games não foram incorporados.
- Login: depois do boot, a tela de boas-vindas no visual da captura; o clique no usuário entra; o logoff volta ao login.
- Login com senha: o clique no nome abre o painel “Digite sua senha”, com seta verde e ajuda, no visual da captura.
- Login: cores, moldura dourada, botões, tamanhos e Tahoma alinhados à captura de boas-vindas.
- Login: botões redesenhados, brilho azul à esquerda, linha laranja que afina nas pontas e moldura laranja só no painel de senha.

## Próxima sessão — prioridade alta

1. Ícones de comando na faixa da Oficina, a partir do pacote CC0 ou desenho próprio.
2. Redator: seleção parcial e overflow automático de página.
3. Planilha: testar no navegador a alça de preenchimento e o pivô; exportar estilos no XLSX.
4. Apresentação: mestre simples e PPTX com posição.
5. Trocar `alert`/`prompt` por diálogos XP.
6. Reabrir Propriedades de vídeo, Data e hora, Visualizador, Outlook Importar com arquivo e Media Player com URL.
7. Densidade da faixa do Redator quando a janela está estreita.

## Depois

- Avaliar Tiptap (MIT) no Redator sem perder o VFS.
- Avaliar Univer (Apache-2.0) só se a interface histórica puder cobrir o motor.
- Não adotar HyperFormula (GPL-3.0) sem decisão explícita de licença.
- Tabela dinâmica completa e gráficos múltiplos.
- DOCX/XLSX/PPTX com estilos.

## Critério para encerrar uma etapa

Reproduzir, corrigir, testar no navegador e atualizar `FEATURE_MATRIX.md` com resultado. Compilar não basta.
