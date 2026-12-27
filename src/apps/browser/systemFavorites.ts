import type { FavoriteItem } from './library'


export const SYSTEM_FOLDER_ID = 'fav-folder-system'
export const SYSTEM_GAMES_FOLDER_ID = 'fav-folder-system-games'
export const SYSTEM_CATALOGS_FOLDER_ID = 'fav-folder-system-catalogs'
export const SYSTEM_FOLDER_TITLE = 'Favoritos do Sistema'

interface CatalogLink {
  title: string
  url: string
}

const SYSTEM_SITES: CatalogLink[] = [
  { title: 'Albino Blacksheep', url: 'https://www.albinoblacksheep.com/' },
  { title: 'ASCII Art Archive', url: 'https://www.asciiart.eu/' },
  { title: 'Berkshire Hathaway', url: 'https://www.berkshirehathaway.com/' },
  { title: 'BR-Linux', url: 'https://br-linux.org/' },
  { title: 'CERN – Primeiro Site da Internet', url: 'http://info.cern.ch/' },
  { title: 'CPPReference', url: 'https://en.cppreference.com/' },
  { title: 'Craigslist', url: 'https://www.craigslist.org/' },
  { title: 'Curlie', url: 'https://curlie.org/' },
  { title: 'Debian', url: 'https://www.debian.org/' },
  { title: 'Dicas-L', url: 'https://www.dicas-l.com.br/' },
  { title: 'DOSBox', url: 'https://www.dosbox.com/' },
  { title: 'Drudge Report', url: 'https://www.drudgereport.com/' },
  { title: 'Elite Trader', url: 'https://www.elitetrader.com/et/' },
  { title: 'FARK', url: 'https://www.fark.com/' },
  { title: 'FrogFind', url: 'https://frogfind.com/' },
  { title: 'Gaia Online', url: 'https://www.gaiaonline.com/' },
  { title: 'GameFAQs', url: 'https://gamefaqs.gamespot.com/' },
  { title: 'GameFAQs Forums', url: 'https://gamefaqs.gamespot.com/boards' },
  { title: 'Hacker News', url: 'https://news.ycombinator.com/' },
  { title: 'Heavens-Above', url: 'https://www.heavens-above.com/' },
  { title: 'Homestar Runner', url: 'https://homestarrunner.com/' },
  { title: 'IMSDb', url: 'https://imsdb.com/' },
  { title: 'Internet Classics Archive', url: 'https://classics.mit.edu/' },
  { title: 'MajorGeeks', url: 'https://www.majorgeeks.com/' },
  { title: 'Marginalia Search', url: 'https://old-search.marginalia.nu/' },
  { title: 'Meadd', url: 'https://meadd.com/' },
  { title: 'MelonLand', url: 'https://forum.melonland.net/' },
  { title: 'Million Dollar Homepage', url: 'https://milliondollarhomepage.com/' },
  { title: 'mIRC', url: 'https://www.mirc.com/' },
  { title: 'mIRC Forums', url: 'https://forums.mirc.com/' },
  { title: 'Mofolândia', url: 'https://mofolandia.com.br/' },
  { title: 'Movie Mistakes', url: 'https://www.moviemistakes.com/' },
  { title: 'Neocities', url: 'https://neocities.org/browse' },
  { title: 'NetHack', url: 'https://www.nethack.org/' },
  { title: 'Newgrounds', url: 'https://www.newgrounds.com/' },
  { title: 'NirSoft', url: 'https://www.nirsoft.net/' },
  { title: 'Old Reddit', url: 'https://old.reddit.com/' },
  { title: 'OldVersion', url: 'https://www.oldversion.com/' },
  { title: 'Oldweb.today', url: 'https://oldweb.today/' },
  { title: 'OpenBSD', url: 'https://www.openbsd.org/' },
  { title: 'PerlMonks', url: 'https://perlmonks.org/' },
  { title: 'Perseus Digital Library', url: 'https://www.perseus.tufts.edu/hopper/' },
  { title: 'PHP', url: 'https://www.php.net/' },
  { title: 'Pouët', url: 'https://www.pouet.net/' },
  { title: 'Project Gutenberg', url: 'https://www.gutenberg.org/' },
  { title: 'Protoweb', url: 'https://protoweb.org/' },
  { title: 'Protoweb Surf', url: 'https://surf.protoweb.org/' },
  { title: 'Pudim', url: 'https://www.pudim.com.br/' },
  { title: 'RETRÔ88', url: 'https://www.retro88.com.br/' },
  { title: 'ScummVM', url: 'https://www.scummvm.org/' },
  { title: 'Serebii', url: 'https://www.serebii.net/' },
  { title: 'Silicon Investor', url: 'https://www.siliconinvestor.com/' },
  { title: 'Slashdot', url: 'https://slashdot.org/' },
  { title: 'SpaceHey', url: 'https://spacehey.com/' },
  { title: 'Space Jam 1996', url: 'https://www.spacejam.com/1996/' },
  { title: 'SpaceWeather', url: 'https://www.spaceweather.com/' },
  { title: 'Textfiles', url: 'https://textfiles.com/' },
  { title: 'The Earth', url: 'https://the.earth.li/' },
  { title: 'TheOneRing', url: 'https://www.theonering.net/' },
  { title: 'Value Investors Club', url: 'https://www.valueinvestorsclub.com/' },
  { title: 'VideoHelp', url: 'https://forum.videohelp.com/' },
  { title: 'VOGONS', url: 'https://www.vogons.org/' },
  { title: 'Web Sudoku', url: 'https://www.websudoku.com/' },
  { title: 'Wiby', url: 'https://wiby.me/' },
  { title: 'Wiby Surprise', url: 'https://wiby.me/surprise/' },
  { title: "Zophar's Domain", url: 'https://www.zophar.net/' },
]

const SYSTEM_GAMES: CatalogLink[] = [
  { title: 'Carmageddon', url: 'https://rgc.zone/' },
  { title: 'Command & Conquer: Renegade', url: 'https://open-commando.netanelgilad.workers.dev/' },
  { title: 'Command & Conquer: Renegade — GitHub', url: 'https://github.com/netanelgilad/open-commando' },
  { title: 'Counter-Strike 1.6', url: 'https://x8bitrain.github.io/webXash/' },
  { title: 'Diablo', url: 'https://d07riv.github.io/diabloweb/' },
  { title: 'Doom', url: 'https://midzer.de/wasm/doom/' },
  { title: 'Doom 3', url: 'https://wasm.continuation-labs.com/d3demo/' },
  { title: 'Freeciv', url: 'https://freecivweb.com/' },
  { title: 'Half-Life', url: 'https://pixelsuft.github.io/hl/' },
  { title: 'Jazz Jackrabbit', url: 'https://openjazz.github.io/' },
  { title: 'Morrowind', url: 'https://play.opentes3.com/' },
  { title: 'Morrowind — GitHub', url: 'https://github.com/Virtastic/OpenTES3' },
  { title: 'Need for Speed: Most Wanted', url: 'https://web.nfsmwo.com/' },
  { title: 'Need for Speed: Underground 2', url: 'https://nfsu2.xyz/' },
  { title: 'Need for Speed: Underground 2 — GitHub', url: 'https://github.com/th0mk/nfsu2-web' },
  { title: 'OpenTTD', url: 'https://openttdonline.com/' },
  { title: 'Quake', url: 'https://q1.pieter.com/' },
  { title: 'Quake III Arena', url: 'https://www.quakejs.com/' },
  { title: 'Star Wars: Jedi Academy', url: 'https://jka.virtastic.app/' },
  { title: 'Star Wars: Jedi Academy — GitHub', url: 'https://github.com/Virtastic/jka-web' },
  { title: 'Tomb Raider', url: 'http://xproger.info/projects/OpenLara/' },
  { title: 'Unreal Tournament 2004', url: 'https://ut2004.dev/' },
  { title: 'Unreal Tournament 2004 — GitHub', url: 'https://github.com/K-Adam/UT2004' },
  { title: 'Wolfenstein: Enemy Territory', url: 'https://et.helja.la/' },
  { title: 'Wolfenstein: Enemy Territory — GitHub', url: 'https://github.com/harzzn/et-web' },
]

const SYSTEM_CATALOGS: CatalogLink[] = [
  { title: 'ClassicReload', url: 'https://classicreload.com/' },
  { title: 'DOS Zone', url: 'https://dos.zone/' },
  { title: 'DOSGames', url: 'https://dosgames.com/' },
  { title: 'Emupedia', url: 'https://emupedia.net/' },
  { title: 'Emupedia GitHub', url: 'https://github.com/Emupedia' },
  { title: 'Itch.io HTML5', url: 'https://itch.io/games/html5' },
  { title: 'PortedGames', url: 'https://portedgames.com/' },
]

function byTitle(a: CatalogLink, b: CatalogLink): number {
  return a.title.localeCompare(b.title, 'pt-BR', { sensitivity: 'base' })
}

function slug(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function folder(id: string, title: string, folderId: string | null): FavoriteItem {
  return { id, title, url: '', kind: 'folder', folderId, system: true }
}

function links(items: CatalogLink[], folderId: string, prefix: string): FavoriteItem[] {
  return [...items].sort(byTitle).map((item) => ({
    id: `${prefix}-${slug(item.title)}`,
    title: item.title,
    url: item.url,
    kind: 'link' as const,
    folderId,
    system: true,
  }))
}

export const SYSTEM_SITE_COUNT = SYSTEM_SITES.length
export const SYSTEM_FAVORITES: FavoriteItem[] = [
  folder(SYSTEM_FOLDER_ID, SYSTEM_FOLDER_TITLE, null),
  ...links(SYSTEM_SITES, SYSTEM_FOLDER_ID, 'fav-sys'),
  folder(SYSTEM_GAMES_FOLDER_ID, 'Jogos', SYSTEM_FOLDER_ID),
  ...links(SYSTEM_GAMES, SYSTEM_GAMES_FOLDER_ID, 'fav-sys-game'),
  folder(SYSTEM_CATALOGS_FOLDER_ID, 'Catálogos', SYSTEM_FOLDER_ID),
  ...links(SYSTEM_CATALOGS, SYSTEM_CATALOGS_FOLDER_ID, 'fav-sys-cat'),
]

export function isSystemFavorite(item: FavoriteItem): boolean {
  return Boolean(item.system) || item.id.startsWith('fav-folder-system') || item.id.startsWith('fav-sys')
}

export function favoriteUrlKey(url: string): string {
  return url.trim().replace(/\/+$/, '').toLowerCase()
}

export function mergeSystemFavorites(favorites: FavoriteItem[]): FavoriteItem[] {
  const personal = favorites.filter((item) => !isSystemFavorite(item))
  const taken = new Set(personal.filter((item) => item.kind !== 'folder').map((item) => favoriteUrlKey(item.url)))
  const system = SYSTEM_FAVORITES.filter((item) => item.kind === 'folder' || !taken.has(favoriteUrlKey(item.url)))
  return [...personal, ...system]
}

export function rootFavorites(favorites: FavoriteItem[]): FavoriteItem[] {
  return favorites.filter((item) => !item.folderId)
}

export function folderFavorites(favorites: FavoriteItem[], folderId: string): FavoriteItem[] {
  const items = favorites.filter((item) => item.folderId === folderId)
  const folders = items.filter((item) => item.kind === 'folder').sort((a, b) => a.title.localeCompare(b.title, 'pt-BR', { sensitivity: 'base' }))
  const linksInFolder = items.filter((item) => item.kind !== 'folder').sort((a, b) => a.title.localeCompare(b.title, 'pt-BR', { sensitivity: 'base' }))
  return [...folders, ...linksInFolder]
}

export function personalLinkFavorites(favorites: FavoriteItem[]): FavoriteItem[] {
  return favorites.filter((item) => !item.system && item.kind !== 'folder' && !item.folderId)
}
