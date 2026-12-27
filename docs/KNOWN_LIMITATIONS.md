# Limitações conhecidas — suíte Oficina

A suíte está em uso local, mas não cumpre ainda todos os requisitos da diretriz.

## Infraestrutura

- Não há backend, contas remotas nem WebSocket. Colaboração entre pessoas, link público e permissão no servidor estão bloqueados.
- A sincronização existente usa `BroadcastChannel` entre janelas do mesmo navegador.
- Não há Service Worker. O trabalho offline depende do aplicativo local já persistido no IndexedDB.

## Formatos

- DOCX, XLSX e PPTX usam um subconjunto OOXML. Estilos complexos, imagens embutidas no DOCX, temas e mídia podem se perder.
- ODT é lido como texto. ODS, DOC, XLS e PPT legados não são abertos.
- PDF não é gerado por um motor próprio. A impressão usa o diálogo do navegador.
- Fórmulas exportadas para XLSX permanecem fórmulas. O Excel de terceiros não foi usado nesta sessão para reabrir o arquivo.

## Editores

- O Redator formata o bloco inteiro.
- A Planilha mostra 100 linhas por 26 colunas, com gráfico de colunas, validação por lista, pivô simples, alça de preenchimento e referência entre abas. O XLSX ainda não leva estilos.
- A Apresentação importa o texto dos slides, sem o layout original.
- O Caderno não tem tinta livre.
- Tabelas tem relacionamento e formulário iniciais, sem um motor SQL.

## Ortografia

O dicionário é uma lista curta em português. Não substitui um corretor completo.

## Recursos visuais

Os ícones Microsoft das capturas de referência não foram redistribuídos. Os ícones em `public/icons/office` são desenhos originais.
