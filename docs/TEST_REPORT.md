# Relatório de testes — suíte Oficina

Data: 2026-12-26

## Automatizados

Comando: `npm test`

Resultado desta sessão: 38 arquivos, 103 testes, todos aprovados.

Inclui:

- `src/office/formula.test.ts`: aritmética, SUM, referência absoluta, `#DIV/0!`, `#CIRC!`, IF, LEFT, PMT, MEDIAN, COUNTIF, DATE
- `src/office/ooxml.test.ts`: DOCX com texto e tabela, XLSX com fórmula, CSV, PPTX com texto do slide
- `src/office/spell.test.ts`: palavra conhecida e palavra desconhecida
- `src/os/vfs/associations.test.ts`: docx, xlsx e pptx

`npx tsc -b` ainda acusa erros anteriores à suíte em Explorer, Flash Player, Taskbar, downloads e proxy. Os erros novos de `formula.ts` e `spell.ts` foram corrigidos.

## Navegador

Ambiente: `http://localhost:5173/`

| Caso | Resultado |
| --- | --- |
| Ícones Redator, Planilha, Apresentação, Caderno e Tabelas na área de trabalho | Aprovado na sessão anterior |
| Redator: digitar, contar palavras e salvar Documento.docx | Aprovado na sessão anterior |
| Planilha: A1=`2`, A2=`3`, A3=`=A1+A2` exibe `5` | Aprovado nesta sessão |
| Planilha: salvar Pasta.xlsx | Aprovado; título passou a `Pasta.xlsx - Planilha` e o status ficou Salvo |
| IndexedDB: Documento.docx e Pasta.xlsx em Meus documentos | Aprovado |
| Persistência após recarregar a página | Aprovado: Documento.docx reabriu com “Carta de teste da Oficina”; Pasta.xlsx reabriu com A1=2, A2=3, A3=5 |
| Duplo clique / Enter em Meus documentos | Aprovado para Documento.docx e Pasta.xlsx |
| Apresentação | Aprovado: abriu, criou o segundo slide, salvou Apresentacao.pptx |
| Caderno | Aprovado: escreveu a anotação, inseriu tarefa, salvou Caderno.cad |
| Tabelas | Aprovado: criou o registro 1 / Ana e salvou Banco.tab |
| Menu Iniciar | Aprovado: Redator, Planilha, Apresentação, Caderno e Tabelas aparecem na lista |
| Download pelo navegador, abrir, editar e exportar | Não executado |
| Resoluções 800×600 a 2560×1440 | Não executado |
| Reabrir o XLSX/DOCX exportado em um aplicativo independente | Não executado |

## Regressão

A suíte de testes completa passou. Clippy, WinRAR, Flash Player e o espaçamento da barra de tarefas não foram alterados nesta etapa.
