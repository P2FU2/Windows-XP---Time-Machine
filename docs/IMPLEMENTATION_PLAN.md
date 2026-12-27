# Plano da suíte de produtividade

## Nomes

A suíte se chama Oficina. Os programas têm nome próprio e correspondência histórica:

| Programa | Referência |
| --- | --- |
| Redator | Word 2007 |
| Planilha | Excel 2007 |
| Apresentação | PowerPoint 2007 |
| Caderno | OneNote 2007 |
| Tabelas | Access 2007 |

## Ordem

1. Serviços: ZIP, modelo de documento, fórmulas, versões, diálogo de arquivo, gravação no VFS.
2. Integração: registro, ícones, extensões, Iniciar, recentes, downloads.
3. Redator, Planilha, Apresentação, Caderno, Tabelas.
4. Versões, comentários, recuperação e sincronização local entre janelas.
5. Testes de fórmula, arquivo e persistência.
6. Verificação no navegador.

## Formato nativo

Cada arquivo guarda JSON no `content` do VFS, com `kind` próprio. A exportação gera o formato de intercâmbio. A importação lê o arquivo baixado e abre o modelo editável.

## Colaboração

Sem backend, a colaboração remota fica bloqueada e registrada. O que existe nesta fase: salvamento automático, versões, comentários, recuperação e atualização entre janelas do mesmo navegador.

O estado item a item está em `docs/FEATURE_MATRIX.md`. A suíte continua em desenvolvimento.
