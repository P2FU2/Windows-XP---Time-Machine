# Matriz de funcionalidades — suíte Oficina

Estados: Não iniciada, Em implementação, Implementada aguardando teste, Testada e aprovada, Parcialmente implementada, Bloqueada.

Nenhum item desta matriz foi removido. A suíte ainda não atende todos os requisitos da diretriz.

## Serviços compartilhados

| ID | Nome | Descrição | Prioridade | Referência | Dependências | Arquivos | Estado | Teste | Validação | Limitações |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SH-01 | Gravação no VFS | Documento gravado em `content` e blob | Alta | Integração com o SO | VFS, IndexedDB | `storage.ts` | Testada e aprovada | Navegador + IndexedDB | Documento.docx e Pasta.xlsx persistiram | Blob de exportação é subconjunto OOXML |
| SH-02 | Diálogo abrir/salvar | Navegação pelas pastas do VFS | Alta | Diálogos da época | VFS | `OfficeChrome.tsx` | Implementada aguardando teste | Manual | Usado no salvamento da Planilha | Sem lista de recentes no diálogo |
| SH-03 | Versões | Até 30 versões por arquivo | Alta | Histórico | kv | `storage.ts` | Implementada aguardando teste | Manual no Redator | Histórico lista versões após salvar | Restaura o JSON nativo |
| SH-04 | Recuperação | Rascunho local antes do salvamento | Alta | Recuperação | kv | `storage.ts` | Implementada aguardando teste | — | — | Só o Redator oferece o aviso de recuperação na abertura |
| SH-05 | Autosave | Grava após pausa de edição | Alta | Docs/Drive | VFS | apps da suíte | Implementada aguardando teste | — | — | Intervalo fixo de 1,8 s |
| SH-06 | Janelas do mesmo navegador | Atualização por BroadcastChannel | Média | Colaboração local | fileId | `collab.ts` | Parcialmente implementada | — | — | Não há presença nem cursor |
| SH-07 | Colaboração remota | Vários usuários, link, permissões no servidor | Alta | Drive | Backend | — | Bloqueada | — | — | Não há backend nem contas remotas |
| SH-08 | Trabalho offline | Edição local sem rede | Alta | Local-first | VFS | apps | Parcialmente implementada | — | O sistema já é local | Sem fila de sincronização posterior |
| SH-09 | Impressão | `window.print` com CSS de impressão | Média | Office | navegador | `office.css` | Implementada aguardando teste | — | — | Não há visualização paginada completa |
| SH-10 | Temas da faixa | Azul, prata e preto | Média | Office 2007 | CSS | `office.css` | Implementada aguardando teste | Navegador | Seletor visível na Planilha | Não replica o Fluent pixel a pixel |

## Redator

| ID | Nome | Estado | Teste | Validação | Limitações |
| --- | --- | --- | --- | --- | --- |
| WR-01 | Texto e formatação básica | Testada e aprovada | Navegador | Texto salvo em Documento.docx | Formatação aplica-se ao bloco, não à seleção parcial |
| WR-02 | Fontes, tamanho, cor, realce, sobrescrito | Implementada aguardando teste | — | — | Um estilo por bloco |
| WR-03 | Alinhamento, recuo, listas, títulos | Parcialmente implementada | — | — | Listas são prefixo visual no bloco |
| WR-04 | Tabelas editáveis | Implementada aguardando teste | `ooxml.test.ts` | Ida e volta DOCX da tabela | Sem mesclar células da tabela |
| WR-05 | Imagens | Implementada aguardando teste | — | — | Imagem em data URL; DOCX exporta o texto alternativo |
| WR-06 | Cabeçalho, rodapé, número de página | Parcialmente implementada | — | — | Número fixo da página visível |
| WR-07 | Margens, orientação, papel, colunas, marca-d'água | Implementada aguardando teste | — | — | Paginação real não é calculada |
| WR-08 | Quebra de página | Parcialmente implementada | — | — | Marca visual; o DOCX grava `w:br` |
| WR-09 | Sumário | Parcialmente implementada | — | — | Lista os títulos atuais, sem números de página |
| WR-10 | Notas de rodapé | Parcialmente implementada | — | — | Notas no fim do documento, sem âncora no meio do texto |
| WR-11 | Localizar e substituir | Implementada aguardando teste | — | — | Substitui em todos os blocos |
| WR-12 | Ortografia | Parcialmente implementada | `spell.test.ts` | Dicionário básico | Léxico pequeno; idioma não troca o léxico |
| WR-13 | Contagem de palavras | Testada e aprovada | Navegador | 5 palavras na sessão anterior | — |
| WR-14 | Comentários | Implementada aguardando teste | — | — | Sem menções |
| WR-15 | Controle de alterações | Parcialmente implementada | — | — | Registra revisões; não há aceitar/rejeitar |
| WR-16 | Comparar versões | Não iniciada | — | — | Há restauração, sem comparação lado a lado |
| WR-17 | Mala direta | Parcialmente implementada | — | — | Mescla CSV colado, sem fonte de dados persistente |
| WR-18 | Equações, citações, índices | Não iniciada | — | — | — |
| WR-19 | DOCX | Parcialmente implementada | `ooxml.test.ts` | Texto, negrito e tabela | Fidelidade limitada |
| WR-20 | HTML, RTF, TXT | Parcialmente implementada | — | Exportação disponível | Importação perde formatação |
| WR-21 | ODT | Parcialmente implementada | — | Lê `content.xml` | Sem estilos |
| WR-22 | DOC legado | Bloqueada | — | — | Formato OLE não implementado |
| WR-23 | PDF | Não iniciada | — | — | Impressão do navegador é o caminho atual |
| WR-24 | Exportar para o computador | Implementada aguardando teste | — | — | Download pelo menu Exportar |

## Planilha

| ID | Nome | Estado | Teste | Validação | Limitações |
| --- | --- | --- | --- | --- | --- |
| SHL-01 | Grade, seleção, barra de fórmulas | Testada e aprovada | Navegador | A1=2, A2=3, A3=5 | 80×26 células visíveis |
| SHL-02 | Fórmulas e referências | Testada e aprovada | `formula.test.ts` + navegador | Soma e erros | Sem referências entre abas |
| SHL-03 | Funções matemáticas, texto, lógica, data, PMT, VLOOKUP | Testada e aprovada | `formula.test.ts` | SUM, IF, LEFT, PMT, MEDIAN, COUNTIF, DATE | Biblioteca menor que a do Excel |
| SHL-04 | Referência circular e #DIV/0! | Testada e aprovada | `formula.test.ts` | — | — |
| SHL-05 | Preencher abaixo | Implementada aguardando teste | `shiftFormula` | Referência absoluta preservada no teste | Sem alça de arrastar |
| SHL-06 | Várias planilhas | Implementada aguardando teste | — | — | — |
| SHL-07 | Inserir/excluir linha, ocultar, congelar, mesclar | Parcialmente implementada | — | — | Mescla visual de duas células |
| SHL-08 | Classificar, filtrar, duplicatas | Parcialmente implementada | — | — | Classifica só a coluna ativa |
| SHL-09 | Formato moeda e porcentagem | Implementada aguardando teste | — | — | Porcentagem espera fração |
| SHL-10 | Nomes definidos | Implementada aguardando teste | — | — | Nome aponta para a célula ativa |
| SHL-11 | Comentários | Implementada aguardando teste | — | — | — |
| SHL-12 | XLSX e CSV | Parcialmente implementada | `ooxml.test.ts` | Fórmulas preservadas | Sem estilos no XLSX |
| SHL-13 | ODS e XLS | Bloqueada / Não iniciada | — | — | ODS e XLS legado não são lidos |
| SHL-14 | Gráficos, tabela dinâmica, validação, proteção | Não iniciada | — | — | — |
| SHL-15 | Formatação condicional | Não iniciada | — | — | — |
| SHL-16 | Copiar e colar entre planilhas | Não iniciada | — | — | — |

## Apresentação

| ID | Nome | Estado | Teste | Validação | Limitações |
| --- | --- | --- | --- | --- | --- |
| SL-01 | Slides, texto, notas | Implementada aguardando teste | — | — | — |
| SL-02 | Formas, imagem, mover, redimensionar, girar | Implementada aguardando teste | — | — | Sem agrupamento nem alinhamento automático |
| SL-03 | Temas de fundo e transição | Parcialmente implementada | — | — | Transição fade no canvas |
| SL-04 | Modo apresentação e F5 | Implementada aguardando teste | — | — | Tela cheia do navegador via camada fixa |
| SL-05 | PPTX | Parcialmente implementada | `ooxml.test.ts` | Texto do slide na ida e volta | Sem layout, mídia ou tema completo |
| SL-06 | ODP e PPT legado | Não iniciada | — | — | — |
| SL-07 | Gráficos, tabelas, multimídia, mestre | Não iniciada | — | — | — |
| SL-08 | PDF | Não iniciada | — | — | — |

## Caderno

| ID | Nome | Estado | Limitações |
| --- | --- | --- | --- |
| NT-01 | Seções, páginas, texto, tarefas | Implementada aguardando teste | Texto simples |
| NT-02 | Pesquisa | Implementada aguardando teste | Busca no caderno aberto |
| NT-03 | Imagens, anexos, categoria | Implementada aguardando teste | Anexo até 4 MB em data URL |
| NT-04 | Sincronização e histórico | Parcialmente implementada | Versões no salvamento; sem colaboração remota |
| NT-05 | Anotação livre à mão | Não iniciada | — |

## Tabelas

| ID | Nome | Estado | Limitações |
| --- | --- | --- | --- |
| DB-01 | Tabelas, campos, registros, chave | Implementada aguardando teste | Tipos texto, número, data, booleano |
| DB-02 | Filtro, consulta, CSV | Implementada aguardando teste | Consulta por texto |
| DB-03 | Relacionamentos | Parcialmente implementada | Liga a primeira chave das duas primeiras tabelas |
| DB-04 | Formulário e relatório | Parcialmente implementada | Formulário edita o primeiro registro |
| DB-05 | Validação | Parcialmente implementada | Obrigatório é conferido ao salvar |

## Integração com o sistema

| ID | Nome | Estado | Validação | Limitações |
| --- | --- | --- | --- | --- |
| OS-01 | Registro, Iniciar, área de trabalho | Testada e aprovada | Ícones visíveis no desktop | — |
| OS-02 | Extensões e duplo clique | Implementada aguardando teste | Associações cobertas por teste unitário | Abertura por duplo clique ainda não revalidada nesta sessão |
| OS-03 | Downloads do navegador | Implementada aguardando teste | Extensões incluídas em `downloadJobs` | Fluxo completo baixar → abrir → editar → exportar ainda não reexecutado |
| OS-04 | Janelas múltiplas | Implementada aguardando teste | Apps não são singleton | — |
| OS-05 | Recentes do Iniciar | Implementada aguardando teste | Recentes chamam `openVfsFile` | — |
