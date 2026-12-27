import { ROOT_IDS } from '../../shared/ids'
import type { AppId, VfsNode } from '../../shared/types'
import { emptyNode } from '../../os/vfs/ops'

const SAMPLE_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="#7ec8ff"/><circle cx="250" cy="46" r="22" fill="#f4d35e"/><polygon points="0,200 90,90 160,150 230,70 320,200" fill="#5aa344"/></svg>`,
)}`

function folder(id: string, parentId: string | null, name: string, historicalDate: string): VfsNode {
  return emptyNode({ id, parentId, name, kind: 'folder', historicalDate, system: true })
}

function appShortcut(id: string, parentId: string, name: string, appId: AppId, historicalDate: string): VfsNode {
  return emptyNode({
    id,
    parentId,
    name,
    kind: 'shortcut',
    mime: 'application/x-shortcut',
    appId,
    historicalDate,
    system: true,
  })
}

function shortcut(
  id: string,
  name: string,
  appId: AppId,
  x: number,
  y: number,
  historicalDate: string,
): VfsNode {
  return emptyNode({
    id,
    parentId: ROOT_IDS.desktop,
    name,
    kind: 'shortcut',
    mime: 'application/x-shortcut',
    appId,
    historicalDate,
    desktopX: x,
    desktopY: y,
    system: true,
  })
}

export function extraAppShortcuts(historicalDate: string): VfsNode[] {
  return [
    shortcut('desk-elo', 'MSN', 'messenger', 208, 96, historicalDate),
    shortcut('desk-nav', 'Navegador', 'browser', 208, 256, historicalDate),
    shortcut('desk-live', 'Navegador atual', 'live-browser', 208, 336, historicalDate),
    shortcut('desk-partilha', 'BearShare', 'music', 304, 16, historicalDate),
    shortcut('desk-tocador', 'Windows Media Player', 'player', 304, 176, historicalDate),
    shortcut('desk-icq', 'ICQ', 'icq', 400, 16, historicalDate),
    shortcut('desk-outlook', 'Outlook Express', 'outlook', 400, 96, historicalDate),
    shortcut('desk-mirc', 'mIRC', 'mirc', 400, 176, historicalDate),
    shortcut('desk-info', 'Information', 'information', 496, 96, historicalDate),
    shortcut('desk-emu', 'Biblioteca de jogos', 'emu-library', 496, 176, historicalDate),
    { ...shortcut('desk-reactos', 'ReactOS', 'emu-player', 496, 256, historicalDate), content: 'emu:reactos' },
    shortcut('desk-flash', 'Flash Player', 'flash-player', 400, 256, historicalDate),
    shortcut('desk-transfer', 'File Transfer', 'file-transfer', 400, 336, historicalDate),
    shortcut('desk-winrar', 'WinRAR', 'winrar', 496, 336, historicalDate),
    shortcut('desk-redator', 'Redator', 'redator', 592, 16, historicalDate),
    shortcut('desk-planilha', 'Planilha', 'planilha', 592, 96, historicalDate),
    shortcut('desk-apresentacao', 'Apresentação', 'apresentacao', 592, 176, historicalDate),
    shortcut('desk-caderno', 'Caderno', 'caderno', 592, 256, historicalDate),
    shortcut('desk-tabelas', 'Tabelas', 'tabelas', 592, 336, historicalDate),
  ]
}

export function createSeedFilesystem(historicalDate: string): { nodes: VfsNode[]; blobs: { id: string; data: string }[] } {
  const nodes: VfsNode[] = [
    folder(ROOT_IDS.computer, null, 'Meu computador', historicalDate),
    folder(ROOT_IDS.disk, ROOT_IDS.computer, 'Disco local (C:)', historicalDate),
    folder(ROOT_IDS.documents, ROOT_IDS.disk, 'Meus documentos', historicalDate),
    folder(ROOT_IDS.pictures, ROOT_IDS.documents, 'Minhas imagens', historicalDate),
    folder(ROOT_IDS.music, ROOT_IDS.documents, 'Minhas músicas', historicalDate),
    folder(ROOT_IDS.bearshare, ROOT_IDS.music, 'BearShare', historicalDate),
    folder(ROOT_IDS.videos, ROOT_IDS.documents, 'Meus vídeos', historicalDate),
    folder(ROOT_IDS.downloads, ROOT_IDS.disk, 'Downloads', historicalDate),
    folder(ROOT_IDS.desktop, ROOT_IDS.disk, 'Área de trabalho', historicalDate),
    folder(ROOT_IDS.programs, ROOT_IDS.disk, 'Programas', historicalDate),
    folder(ROOT_IDS.games, ROOT_IDS.programs, 'Jogos', historicalDate),
    folder(ROOT_IDS.temp, ROOT_IDS.disk, 'Arquivos temporários', historicalDate),
    folder(ROOT_IDS.recycle, ROOT_IDS.computer, 'Lixeira', historicalDate),
    folder(ROOT_IDS.shared, ROOT_IDS.computer, 'Documentos compartilhados', historicalDate),
    folder(ROOT_IDS.floppy, ROOT_IDS.computer, 'Disquete de 3½ (A:)', historicalDate),
    folder(ROOT_IDS.cdrom, ROOT_IDS.computer, 'Unidade de CD (D:)', historicalDate),
    folder(ROOT_IDS.network, ROOT_IDS.computer, 'Meus locais de rede', historicalDate),
    emptyNode({
      id: 'readme-txt',
      parentId: ROOT_IDS.documents,
      name: 'leiame.txt',
      kind: 'file',
      mime: 'text/plain',
      content:
        'Bem-vindo ao Internet Time Machine.\r\n\r\nEste computador virtual recria a experiência de usar um PC entre 2007 e 2012.\r\nOs arquivos ficam salvos neste navegador.\r\n',
      size: 160,
      historicalDate,
    }),
    emptyNode({
      id: 'sample-pic',
      parentId: ROOT_IDS.pictures,
      name: 'colina.svg',
      kind: 'file',
      mime: 'image/svg+xml',
      blobId: 'blob-sample-pic',
      size: SAMPLE_SVG.length,
      historicalDate,
    }),
    shortcut('desk-computer', 'Meu computador', 'explorer', 16, 16, historicalDate),
    shortcut('desk-docs', 'Meus documentos', 'explorer', 16, 96, historicalDate),
    shortcut('desk-network', 'Meus locais de rede', 'explorer', 16, 176, historicalDate),
    shortcut('desk-recycle', 'Lixeira', 'recycle', 1180, 520, historicalDate),
    shortcut('desk-notepad', 'Bloco de notas', 'notepad', 16, 336, historicalDate),
    shortcut('desk-calc', 'Calculadora', 'calculator', 16, 416, historicalDate),
    shortcut('desk-prompt', 'cmd', 'prompt', 112, 416, historicalDate),
    shortcut('desk-paint', 'Paint', 'paint', 112, 16, historicalDate),
    shortcut('desk-panel', 'Painel de controle', 'control-panel', 112, 96, historicalDate),
    shortcut('desk-mine', 'Campo minado', 'minesweeper', 112, 176, historicalDate),
    shortcut('desk-sol', 'Paciência', 'solitaire', 112, 256, historicalDate),
    ...extraAppShortcuts(historicalDate),
    appShortcut('game-mine', ROOT_IDS.games, 'Campo minado', 'minesweeper', historicalDate),
    appShortcut('game-sol', ROOT_IDS.games, 'Paciência', 'solitaire', historicalDate),
    appShortcut('game-free', ROOT_IDS.games, 'Freecell', 'freecell', historicalDate),
    appShortcut('game-hearts', ROOT_IDS.games, 'Copas', 'hearts', historicalDate),
    appShortcut('game-spider', ROOT_IDS.games, 'Spider', 'spider', historicalDate),
    appShortcut('game-pinball', ROOT_IDS.games, 'Pinball', 'pinball', historicalDate),
    appShortcut('game-emu', ROOT_IDS.games, 'Biblioteca de jogos', 'emu-library', historicalDate),
    { ...appShortcut('game-reactos', ROOT_IDS.games, 'ReactOS', 'emu-player', historicalDate), content: 'emu:reactos' },
    appShortcut('prog-live', ROOT_IDS.programs, 'Navegador atual', 'live-browser', historicalDate),
    appShortcut('prog-flash', ROOT_IDS.programs, 'Flash Player', 'flash-player', historicalDate),
    appShortcut('prog-transfer', ROOT_IDS.programs, 'File Transfer', 'file-transfer', historicalDate),
    appShortcut('prog-winrar', ROOT_IDS.programs, 'WinRAR', 'winrar', historicalDate),
    appShortcut('prog-redator', ROOT_IDS.programs, 'Redator', 'redator', historicalDate),
    appShortcut('prog-planilha', ROOT_IDS.programs, 'Planilha', 'planilha', historicalDate),
    appShortcut('prog-apresentacao', ROOT_IDS.programs, 'Apresentação', 'apresentacao', historicalDate),
    appShortcut('prog-caderno', ROOT_IDS.programs, 'Caderno', 'caderno', historicalDate),
    appShortcut('prog-tabelas', ROOT_IDS.programs, 'Tabelas', 'tabelas', historicalDate),
  ]

  nodes[nodes.findIndex((node) => node.id === 'desk-docs')] = {
    ...nodes.find((node) => node.id === 'desk-docs')!,
    targetId: ROOT_IDS.documents,
    appId: 'explorer',
  }
  nodes[nodes.findIndex((node) => node.id === 'desk-computer')] = {
    ...nodes.find((node) => node.id === 'desk-computer')!,
    targetId: ROOT_IDS.computer,
    appId: 'explorer',
  }
  nodes[nodes.findIndex((node) => node.id === 'desk-network')] = {
    ...nodes.find((node) => node.id === 'desk-network')!,
    targetId: ROOT_IDS.network,
    appId: 'explorer',
  }

  return {
    nodes,
    blobs: [{ id: 'blob-sample-pic', data: SAMPLE_SVG }],
  }
}
