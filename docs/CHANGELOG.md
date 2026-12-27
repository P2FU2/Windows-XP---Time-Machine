# Changelog — suíte Oficina

## 2026-12-26

- Auditoria da stack e decisão de adaptar a suíte ao VFS, às janelas e ao IndexedDB existentes.
- Criação dos aplicativos Redator, Planilha, Apresentação, Caderno e Tabelas, com nomes próprios.
- Ícones originais em `public/icons/office`.
- Gravação no sistema de arquivos virtual, versões, recuperação e exportação OOXML de subconjunto.
- Motor de fórmulas com referências, intervalos, erros e funções básicas, depois ampliado com MEDIAN, STDEV, COUNTIF, SUMIF, INDEX, MATCH, HLOOKUP, FV, PV e DATE.
- Redator passou a ter tabela real, imagem, quebra de página, nota de rodapé, mala direta por CSV, exportação HTML/RTF/TXT e leitura básica de ODT.
- Planilha ganhou inserção e exclusão de linha, mescla, ocultar, localizar, nomes e grade maior.
- Apresentação passou a importar o texto de PPTX, mover e redimensionar objetos e inserir imagem.
- Caderno ganhou imagem, anexo e categoria. Tabelas ganhou importação CSV, consulta, formulário, relatório e relação entre tabelas.
- A correção da barra de fórmulas evita gravar `undefined` no lugar do valor digitado.
