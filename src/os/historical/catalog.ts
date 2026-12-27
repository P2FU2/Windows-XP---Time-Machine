import type { AppId, BrowserModelId, OsFlavor } from '../../shared/types'
import { isOnOrBefore } from './engine'

export const WINDOWS_7_GA = '2009-10-22'
export const XP_SP3 = '2008-04-29'
export const IE8_RELEASE = '2009-03-19'
export const IE9_RELEASE = '2011-03-14'
export const WLM_85 = '2007-11-06'
export const WLM_2009 = '2009-01-07'
export const WLM_2011 = '2010-09-30'
export const ORKUT_REDESIGN = '2007-08-24'
export const ORKUT_2009 = '2009-10-01'
export const HOTMAIL_WAVE3 = '2008-10-01'
export const HOTMAIL_WAVE4 = '2010-07-01'
export const WINAMP_55 = '2007-10-10'
export const GOOGLE_HOVER = '2009-12-01'

export type LicenseStatus = 'original-project' | 'user-upload' | 'research-only' | 'not-integrated' | 'cc0' | 'mit' | 'gpl' | 'bsd'

export interface InventoryItem {
  id: string
  resource: string
  origin: string
  version: string
  historicalDate: string
  license: LicenseStatus
  notes: string
}

export interface AppCorrespondence {
  appId: AppId
  localName: string
  historicalName: string
  role: string
}

export const APP_CORRESPONDENCE: AppCorrespondence[] = [
  { appId: 'explorer', localName: 'Explorador de arquivos', historicalName: 'Windows Explorer', role: 'Arquivos do sistema' },
  { appId: 'notepad', localName: 'Bloco de notas', historicalName: 'Notepad', role: 'Editor de texto' },
  { appId: 'calculator', localName: 'Calculadora', historicalName: 'Calculadora do Windows', role: 'Cálculos' },
  { appId: 'paint', localName: 'Paint', historicalName: 'Paint', role: 'Desenho com caixa de ferramentas, tela e paleta' },
  { appId: 'prompt', localName: 'cmd', historicalName: 'Prompt de comando', role: 'Linha de comando' },
  { appId: 'control-panel', localName: 'Painel de controle', historicalName: 'Painel de Controle', role: 'Configuração' },
  { appId: 'display', localName: 'Propriedades de vídeo', historicalName: 'Propriedades de Vídeo', role: 'Temas, plano de fundo, proteção de tela, aparência e resolução' },
  { appId: 'minesweeper', localName: 'Campo minado', historicalName: 'Campo Minado', role: 'Jogo incluso no sistema' },
  { appId: 'solitaire', localName: 'Paciência', historicalName: 'Paciência', role: 'Klondike com distribuição, arrastar cartas e fundações' },
  { appId: 'freecell', localName: 'Freecell', historicalName: 'Freecell', role: 'Paciência com células livres e fundações' },
  { appId: 'hearts', localName: 'Copas', historicalName: 'Copas', role: 'Vaza com quatro jogadores, passagem de cartas e pontuação' },
  { appId: 'spider', localName: 'Spider', historicalName: 'Spider', role: 'Paciência com dois baralhos, um, dois ou quatro naipes' },
  { appId: 'pinball', localName: 'Pinball', historicalName: 'Pinball', role: 'Mesa Cadete Espacial com palhetas, molas e bolas' },
  { appId: 'messenger', localName: 'MSN', historicalName: 'MSN Messenger / Windows Live Messenger', role: 'Login, lista de contatos, mensagem pessoal, conversa, zumbido e winks' },
  { appId: 'browser', localName: 'Navegador', historicalName: 'Internet Explorer', role: 'Navegação em janelas, favoritos e barra de status' },
  { appId: 'live-browser', localName: 'Navegador atual', historicalName: 'Navegador da internet de hoje', role: 'Abre o endereço real no navegador desta máquina, para jogos e sites que pedem um motor atual' },
  { appId: 'search', localName: 'Google', historicalName: 'Google', role: 'Busca feita dentro do Internet Explorer, com índice das páginas antigas' },
  { appId: 'music', localName: 'BearShare', historicalName: 'BearShare', role: 'Cliente P2P com abas até a versão 7 e, na versão 8, janela marrom com barra dourada, biblioteca e downloads' },
  { appId: 'mirc', localName: 'mIRC', historicalName: 'mIRC 6.3 / 7', role: 'Cliente IRC com conexão, MOTD, favoritos, treebar, lista de nicks e comandos' },
  { appId: 'player', localName: 'Windows Media Player', historicalName: 'Windows Media Player', role: 'Reprodução de WAV e MP3 no layout da versão 9 Series, com visualizações dos pacotes clássicos que acompanham o áudio' },
  { appId: 'icq', localName: 'ICQ', historicalName: 'ICQ 5.1', role: 'Mensageiro com login, lista de contatos e conversa' },
  { appId: 'outlook', localName: 'Outlook Express', historicalName: 'Outlook Express 6', role: 'Cliente de e-mail com pastas locais, contas configuráveis, leitura e envio' },
  { appId: 'information', localName: 'Information', historicalName: 'Information', role: 'Janela de boas-vindas com o ícone de informação' },
  { appId: 'emu-library', localName: 'Biblioteca de jogos', historicalName: 'Emupedia / portais de jogos no navegador', role: 'Catálogo JSON, importação do usuário e abertura em janela' },
  { appId: 'emu-player', localName: 'Jogador retrô', historicalName: 'Emuladores no navegador', role: 'Executa o motor escolhido em iframe isolado' },
]

export function correspondenceOf(appId: AppId): AppCorrespondence | undefined {
  return APP_CORRESPONDENCE.find((item) => item.appId === appId)
}

export function isRetro7Available(date: string): boolean {
  return isOnOrBefore(WINDOWS_7_GA, date)
}

export function osVersionLabel(os: OsFlavor, date: string): string {
  if (os === 'retro-7') return isRetro7Available(date) ? 'Retro 7 (correspondente: Windows 7)' : 'Retro 7 indisponível nesta data'
  return isOnOrBefore(XP_SP3, date) ? 'Retro XP SP3 (correspondente: Windows XP SP3)' : 'Retro XP SP2 (correspondente: Windows XP SP2)'
}

export function browserVersionLabel(os: OsFlavor, date: string): string {
  if (os === 'retro-7' && isOnOrBefore(IE9_RELEASE, date)) return 'Navegador 9 · correspondente: Internet Explorer 9'
  if (isOnOrBefore(IE8_RELEASE, date)) return 'Navegador 8 · correspondente: Internet Explorer 8'
  return 'Navegador 7 · correspondente: Internet Explorer 7'
}

export function browserChoiceLabel(os: OsFlavor, date: string, model: BrowserModelId = 'auto'): string {
  if (model === 'auto') return browserVersionLabel(os, date)
  const names: Record<Exclude<BrowserModelId, 'auto'>, string> = {
    mosaic: 'Mosaico · correspondente: NCSA Mosaic',
    netscape4: 'Navegante 4 · correspondente: Netscape Navigator 4',
    ie5: 'Navegador 5 · correspondente: Internet Explorer 5',
    ie6: 'Navegador 6 · correspondente: Internet Explorer 6',
    ie7: 'Navegador 7 · correspondente: Internet Explorer 7',
    firefox2: 'Raposa 2 · correspondente: Mozilla Firefox 2',
    opera9: 'Opera 9 · correspondente: Opera 9',
    firefox3: 'Raposa 3 · correspondente: Mozilla Firefox 3',
    ie8: 'Navegador 8 · correspondente: Internet Explorer 8',
    ie9: 'Navegador 9 · correspondente: Internet Explorer 9',
  }
  return names[model]
}

export function messengerVersionLabel(os: OsFlavor, date: string): string {
  if (os === 'retro-7' && isOnOrBefore(WLM_2011, date)) return 'MSN 2011 · correspondente: Windows Live Messenger 2011'
  if (isOnOrBefore(WLM_2009, date)) return 'MSN 2009 · correspondente: Windows Live Messenger 2009'
  if (isOnOrBefore(WLM_85, date)) return 'MSN 8.5 · correspondente: Windows Live Messenger 8.5'
  return 'MSN 8.1 · correspondente: Windows Live Messenger 8.1'
}

export function socialEra(date: string): 'classic' | '2007' | '2009' {
  if (isOnOrBefore(ORKUT_2009, date)) return '2009'
  if (isOnOrBefore(ORKUT_REDESIGN, date)) return '2007'
  return 'classic'
}

export function mailEra(date: string): '2007' | 'wave3' | 'wave4' {
  if (isOnOrBefore(HOTMAIL_WAVE4, date)) return 'wave4'
  if (isOnOrBefore(HOTMAIL_WAVE3, date)) return 'wave3'
  return '2007'
}

export function playerVersionLabel(os: OsFlavor, _date: string): string {
  if (os === 'retro-7') return 'Windows Media Player 12'
  return 'Windows Media Player 9 Series'
}

export function searchEra(date: string): '2007' | '2009' | 'hover' {
  if (isOnOrBefore(GOOGLE_HOVER, date)) return 'hover'
  if (date.startsWith('2009')) return '2009'
  return '2007'
}

export const RESOURCE_INVENTORY: InventoryItem[] = [
  {
    id: 'inv-os-ui',
    resource: 'Interface Retro XP / Retro 7',
    origin: 'Implementação original do projeto',
    version: 'Luna / Aero-like',
    historicalDate: '2007-2012',
    license: 'original-project',
    notes: 'Layout e comportamento inspirados nas versões da época. Logotipos e temas oficiais da Microsoft não foram incorporados.',
  },
  {
    id: 'inv-wallpapers',
    resource: 'Papéis de parede',
    origin: 'Upload do responsável pelo projeto',
    version: 'fotos enviadas',
    historicalDate: 'uso atual',
    license: 'user-upload',
    notes: 'Somente arquivos enviados pelo usuário. Bliss e outros papéis oficiais do Windows não foram incluídos.',
  },
  {
    id: 'inv-avatars',
    resource: 'Fotos de perfil',
    origin: 'Upload do responsável pelo projeto',
    version: 'fotos enviadas',
    historicalDate: 'uso atual',
    license: 'user-upload',
    notes: 'Avatares da simulação usam as fotos enviadas. Não há fotografias de celebridades ou de bases proprietárias.',
  },
  {
    id: 'inv-icons',
    resource: 'Ícones de aplicativos',
    origin: 'Windows XP High Resolution Icon Pack, marchmountain',
    version: 'PNG 64 px a partir dos originais 1024 px',
    historicalDate: '2007-2012',
    license: 'cc0',
    notes: 'Pacote enviado pelo usuário e publicado no GitHub sob CC0 1.0. Ícones sem correspondente no pacote (ICQ) continuam em SVG original.',
  },
  {
    id: 'inv-solitaire',
    resource: 'Paciência',
    origin: 'JavaScript Solitaire de Radovan Janjic, via 1j01/98',
    version: 'js-solitaire MIT',
    historicalDate: '2007-2012',
    license: 'mit',
    notes: 'Regras, distribuição e movimento seguem o js-solitaire (MIT). As faces e costas das cartas são desenhos originais; o spritesheet com artes do Paciência do Windows não foi incluído.',
  },
  {
    id: 'inv-xp-games',
    resource: 'Freecell, Copas, Spider e Pinball',
    origin: 'Recriação original do projeto',
    version: 'regras clássicas dos jogos de cartas e mesa de pinball',
    historicalDate: '2001-2012',
    license: 'original-project',
    notes: 'O zip Windows XP Games enviado pelo responsável foi só inspecionado. Os executáveis, cards.dll e a arte do Pinball da Microsoft não foram copiados. Cartas, ícones e a mesa Cadete Espacial são desenhos originais.',
  },
  {
    id: 'inv-sounds',
    resource: 'Esquema de sons do sistema',
    origin: 'WAV enviados pelo usuário (sons de PC dos anos 2000)',
    version: 'esquema de eventos do sistema',
    historicalDate: '2001-2012',
    license: 'user-upload',
    notes: 'Inicialização, logon, logoff, desligamento, erro, menus, janelas, lixeira, hardware, correio e avisos usam os WAV de public/sounds. Cliques de jogos, discagem e alguns eventos de mensageiro continuam gerados.',
  },
  {
    id: 'inv-fonts',
    resource: 'Tipografia',
    origin: 'Fontes do sistema: Tahoma, Segoe UI, Trebuchet MS, Verdana',
    version: 'instaladas no hospedeiro',
    historicalDate: '2007-2012',
    license: 'research-only',
    notes: 'O projeto usa famílias já presentes no sistema operacional do usuário. Arquivos de fonte proprietários não foram redistribuídos.',
  },
  {
    id: 'inv-wayback',
    resource: 'Referências Wayback Machine',
    origin: 'Internet Archive / documentação pública',
    version: 'capturas 2007-2012',
    historicalDate: '2007-2012',
    license: 'research-only',
    notes: 'Capturas foram consultadas para estrutura e comportamento. HTML, imagens e marcas arquivadas não foram copiados para o produto.',
  },
  {
    id: 'inv-windows-vm',
    resource: 'Windows XP / Windows 7 originais',
    origin: 'Não integrado',
    version: 'n/a',
    historicalDate: '2001 / 2009',
    license: 'not-integrated',
    notes: 'Virtualização exigiria mídia licenciada verificável e um hipervisor isolado. O sistema web permanece a experiência principal.',
  },
  {
    id: 'inv-games',
    resource: 'Click Jogos',
    origin: 'Portal original da simulação',
    version: 'Portal da época',
    historicalDate: '2007-2012',
    license: 'not-integrated',
    notes: 'Clientes e mundos originais não foram reconstruídos. Os jogos da época exigiriam autorização específica de cada titular.',
  },
  {
    id: 'inv-media',
    resource: 'Música e vídeo',
    origin: 'Metadados e clipes fictícios da simulação',
    version: 'catálogo local',
    historicalDate: '2007-2012',
    license: 'original-project',
    notes: 'Nenhum áudio ou vídeo protegido é distribuído. A reprodução usa tons gerados.',
  },
  {
    id: 'inv-emulation',
    resource: 'Motores de emulação no navegador',
    origin: 'JS-DOS, EmulatorJS, Ruffle, v86, wc3-wasm, Xash3D',
    version: 'hospedagem local',
    historicalDate: '2010+',
    license: 'gpl',
    notes: 'Os motores são bibliotecas de terceiros carregadas sob demanda. Jogos comerciais não são redistribuídos; o usuário pode importar arquivos próprios. Detalhes em public/emulation/licenses.json.',
  },
]

export const RESEARCH_SOURCES = [
  { title: 'MSN Messenger / Windows Live Messenger', url: 'https://en.wikipedia.org/wiki/MSN_Messenger' },
  { title: 'Internet Explorer 7', url: 'https://en.wikipedia.org/wiki/Internet_Explorer_7' },
  { title: 'Internet Explorer 8', url: 'https://en.wikipedia.org/wiki/Internet_Explorer_8' },
  { title: 'Wayback: Google, 29 ago 2007', url: 'https://web.archive.org/web/20070829011750/http://www.google.com/' },
  { title: 'Wayback: Orkut Brasil, 28 ago 2008', url: 'https://web.archive.org/web/20080828024755/http://www.orkut.com.br/Main' },
  { title: 'Wayback: YouTube watch, 15 out 2007', url: 'https://web.archive.org/web/20071015184959/http://www.youtube.com/watch?v=hSVNbxjdvv8' },
  { title: 'Windows 7 disponibilidade geral', url: 'https://news.microsoft.com/source/2009/10/22/microsoft-simplifies-the-pc-with-windows-7/' },
  { title: 'Windows Media Player 11 para XP', url: 'https://news.microsoft.com/source/2006/10/30/microsoft-releases-windows-media-player-11-for-windows-xp/' },
  { title: 'Windows XP High Resolution Icon Pack', url: 'https://github.com/marchmountain/-Windows-XP-High-Resolution-Icon-Pack' },
  { title: 'Escargot — conexão MSN / WLM', url: 'https://escargot.chat/connect/' },
  { title: 'mIRC versions', url: 'https://www.mirc.com/versions.txt' },
  { title: 'BearShare 8.1', url: 'https://bearshare.informer.com/8.1/' },
]
