import { AVATARS } from '../data/seed/avatars'
import type { Character, Community, HistoryDoc, MailItem, Scrap, TrackMeta, Universe } from './types'

function rng(seed: number) {
  let t = seed >>> 0
  return () => {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

const FIRST = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elena', 'Felipe', 'Gabi', 'Hugo', 'Iris', 'João', 'Karina', 'Lucas', 'Marina', 'Nico', 'Olívia', 'Paulo', 'Rafa', 'Sofia', 'Tiago', 'Vivi']
const LAST = ['Silva', 'Souza', 'Oliveira', 'Santos', 'Lima', 'Costa', 'Almeida', 'Rocha', 'Mendes', 'Barbosa']
const CITIES = ['São Paulo', 'Rio de Janeiro', 'Belo Horizonte', 'Curitiba', 'Recife', 'Salvador', 'Porto Alegre', 'Fortaleza', 'Brasília', 'Campinas']
const INTERESTS = ['games', 'futebol', 'rock', 'pop', 'cinema', 'tecnologia', 'anime', 'fotografia', 'skate', 'música']
const MUSIC = ['rock nacional', 'pop', 'pagode', 'eletrônica', 'MPB', 'emo', 'funk']
const GAMES = ['Counter', 'GTA', 'The Sims', 'Habbo', 'Tibia', 'PES', 'Guitar Hero']
const PERSONAS = ['Gamer', 'Estudante', 'Fã de rock', 'Fã de música pop', 'Entusiasta de tecnologia', 'Fã de futebol', 'Cinéfilo', 'Introvertido', 'Extrovertido', 'Administrador de comunidades', 'Jogador casual']
const CATS = ['Música', 'Escola', 'Faculdade', 'Games', 'Futebol', 'Tecnologia', 'Humor', 'Relacionamentos', 'Filmes', 'Desenhos', 'Cidades', 'Internet', 'Memes', 'Cultura brasileira']
const SLANG = ['Oi, td bem?', 'E aí, sumido?', 'Vc viu isso?', 'Kkkkk', 'Flw, até amanhã', 'Bora jogar?']

export const HISTORY_DOCS: HistoryDoc[] = [
  { id: 'h1', title: 'Apple apresenta o iPhone', description: 'Em janeiro de 2007 a Apple anunciou o iPhone nos Estados Unidos.', url: 'http://arquivo.local/iphone-2007', publishedAt: '2007-01-09', category: 'Tecnologia', kind: 'historical', keywords: ['iphone', 'apple', 'celular'] },
  { id: 'h2', title: 'Lançamento do iPhone nos EUA', description: 'O iPhone chegou às lojas americanas em 29 de junho de 2007.', url: 'http://arquivo.local/iphone-loja', publishedAt: '2007-06-29', category: 'Tecnologia', kind: 'historical', keywords: ['iphone', 'apple'] },
  { id: 'h13', title: 'Windows Live Messenger 8.1', description: 'Em 29 de janeiro de 2007 a Microsoft publicou a versão final do Windows Live Messenger 8.1.', url: 'http://arquivo.local/wlm-81', publishedAt: '2007-01-29', category: 'Internet', kind: 'historical', keywords: ['msn', 'messenger', 'wlm'] },
  { id: 'h14', title: 'Orkut redesenha a interface', description: 'Em agosto de 2007 o Orkut começou a liberar um visual mais claro, com barra superior e busca.', url: 'http://arquivo.local/orkut-2007', publishedAt: '2007-08-24', category: 'Internet', kind: 'historical', keywords: ['orkut', 'rede', 'interface'] },
  { id: 'h15', title: 'Winamp 5.5 e a skin Bento', description: 'Em 10 de outubro de 2007 o Winamp 5.5 unificou player e biblioteca na skin Bento.', url: 'http://arquivo.local/winamp-55', publishedAt: '2007-10-10', category: 'Tecnologia', kind: 'historical', keywords: ['winamp', 'player', 'musica'] },
  { id: 'h16', title: 'YouTube Watch 3.0', description: 'Em outubro de 2007 o YouTube consolidou a página de exibição com vídeos relacionados e ações compactas.', url: 'http://arquivo.local/youtube-watch3', publishedAt: '2007-10-24', category: 'Internet', kind: 'historical', keywords: ['youtube', 'video', 'watch'] },
  { id: 'h11', title: 'Orkut segue popular no Brasil', description: 'Reconstrução: em 2008 o Orkut era a rede social dominante entre brasileiros.', url: 'http://arquivo.local/orkut-br', publishedAt: '2008-01-28', category: 'Internet', kind: 'reconstructed', keywords: ['orkut', 'brasil', 'rede'] },
  { id: 'h17', title: 'Windows XP Service Pack 3', description: 'O SP3 do Windows XP ficou disponível para download em 29 de abril de 2008.', url: 'http://arquivo.local/xp-sp3', publishedAt: '2008-04-29', category: 'Tecnologia', kind: 'historical', keywords: ['windows', 'xp', 'sp3'] },
  { id: 'h18', title: 'Google Chrome é anunciado', description: 'O Google anunciou o navegador Chrome em 2 de setembro de 2008.', url: 'http://arquivo.local/chrome', publishedAt: '2008-09-02', category: 'Internet', kind: 'historical', keywords: ['google', 'chrome', 'navegador'] },
  { id: 'h3', title: 'Crise financeira de 2008', description: 'A falência do Lehman Brothers marcou a crise financeira de setembro de 2008.', url: 'http://arquivo.local/lehman', publishedAt: '2008-09-15', category: 'Notícias', kind: 'historical', keywords: ['crise', 'economia', 'lehman'] },
  { id: 'h4', title: 'Barack Obama eleito presidente dos EUA', description: 'Obama venceu a eleição presidencial americana em 4 de novembro de 2008.', url: 'http://arquivo.local/obama', publishedAt: '2008-11-04', category: 'Notícias', kind: 'historical', keywords: ['obama', 'eleicao'] },
  { id: 'h19', title: 'Internet Explorer 8', description: 'O Internet Explorer 8 foi lançado em 19 de março de 2009 e depois acompanhou o Windows 7.', url: 'http://arquivo.local/ie8', publishedAt: '2009-03-19', category: 'Internet', kind: 'historical', keywords: ['ie8', 'internet explorer', 'navegador'] },
  { id: 'h6', title: 'Morte de Michael Jackson', description: 'O cantor Michael Jackson morreu em 25 de junho de 2009.', url: 'http://arquivo.local/mj', publishedAt: '2009-06-25', category: 'Música', kind: 'historical', keywords: ['michael', 'jackson'] },
  { id: 'h5', title: 'Windows 7 é lançado', description: 'A Microsoft lançou o Windows 7 em 22 de outubro de 2009.', url: 'http://arquivo.local/windows7', publishedAt: '2009-10-22', category: 'Tecnologia', kind: 'historical', keywords: ['windows', 'microsoft'] },
  { id: 'h7', title: 'Terremoto no Chile', description: 'Um forte terremoto atingiu o Chile em 27 de fevereiro de 2010.', url: 'http://arquivo.local/chile', publishedAt: '2010-02-27', category: 'Notícias', kind: 'historical', keywords: ['chile', 'terremoto'] },
  { id: 'h20', title: 'Hotmail ganha a interface Wave 4', description: 'Em meados de 2010 o Hotmail passou a oferecer filtros, conversas agrupadas e a ferramenta Sweep.', url: 'http://arquivo.local/hotmail-wave4', publishedAt: '2010-07-01', category: 'Internet', kind: 'historical', keywords: ['hotmail', 'email', 'wave'] },
  { id: 'h8', title: 'Instagram é lançado', description: 'O Instagram foi lançado em 6 de outubro de 2010.', url: 'http://arquivo.local/instagram', publishedAt: '2010-10-06', category: 'Internet', kind: 'historical', keywords: ['instagram', 'fotos'] },
  { id: 'h21', title: 'Internet Explorer 9', description: 'O Internet Explorer 9 chegou em 14 de março de 2011 e exigia Windows Vista ou Windows 7.', url: 'http://arquivo.local/ie9', publishedAt: '2011-03-14', category: 'Internet', kind: 'historical', keywords: ['ie9', 'internet explorer'] },
  { id: 'h22', title: 'Orkut perde espaço no Brasil', description: 'Reconstrução: entre 2011 e 2012 o Facebook ultrapassou o Orkut entre usuários brasileiros.', url: 'http://arquivo.local/orkut-facebook', publishedAt: '2011-12-01', category: 'Internet', kind: 'reconstructed', keywords: ['orkut', 'facebook', 'brasil'] },
  { id: 'h9', title: 'Morte de Steve Jobs', description: 'Steve Jobs morreu em 5 de outubro de 2011.', url: 'http://arquivo.local/jobs', publishedAt: '2011-10-05', category: 'Tecnologia', kind: 'historical', keywords: ['steve', 'jobs', 'apple'] },
  { id: 'h10', title: 'Jogos Olímpicos de Londres', description: 'A cerimônia de abertura dos Jogos de Londres ocorreu em 27 de julho de 2012.', url: 'http://arquivo.local/londres2012', publishedAt: '2012-07-27', category: 'Esportes', kind: 'historical', keywords: ['olimpiadas', 'londres'] },
  { id: 'h12', title: 'Blog fictício da lan house', description: 'Conteúdo fictício da simulação sobre uma lan house de bairro.', url: 'http://lanhouse.local', publishedAt: '2007-03-01', category: 'Blogs', kind: 'fictional', keywords: ['lan', 'house', 'jogos'] },
  { id: 'h23', title: 'Habbo Hotel segue popular entre adolescentes', description: 'Reconstrução: em 2007 o Habbo Hotel reunia quartos virtuais, conversa e festas entre adolescentes brasileiros.', url: 'http://arquivo.local/habbo-2007', publishedAt: '2007-02-10', category: 'Internet', kind: 'reconstructed', keywords: ['habbo', 'hotel', 'quarto'] },
  { id: 'h24', title: 'MSN Messenger no auge do bate-papo', description: 'Reconstrução: em 2007 o MSN Messenger e o Windows Live Messenger eram o bate-papo padrão nos computadores brasileiros.', url: 'http://arquivo.local/msn-2007', publishedAt: '2007-04-18', category: 'Internet', kind: 'reconstructed', keywords: ['msn', 'messenger', 'wlm', 'elo'] },
  { id: 'h25', title: 'Club Penguin chega ao público brasileiro', description: 'Reconstrução: o Club Penguin já era jogado no Brasil em 2007, com iglus, moedas e minijogos.', url: 'http://arquivo.local/clubpenguin-2007', publishedAt: '2007-05-02', category: 'Internet', kind: 'reconstructed', keywords: ['club', 'penguin', 'pinguim'] },
]

function pick<T>(rand: () => number, list: T[]): T {
  return list[Math.floor(rand() * list.length)]
}

export function generateUniverse(userId: string, historicalDate: string): Universe {
  const rand = rng(2009)
  const characters: Character[] = Array.from({ length: 500 }, (_, i) => {
    const name = `${pick(rand, FIRST)} ${pick(rand, LAST)}`
    return {
      id: `npc_${i + 1}`,
      name,
      nick: `${name.split(' ')[0]}${Math.floor(rand() * 90 + 10)}`,
      age: 15 + Math.floor(rand() * 14),
      city: pick(rand, CITIES),
      avatar: AVATARS[i % AVATARS.length].src,
      interests: [pick(rand, INTERESTS), pick(rand, INTERESTS)],
      music: [pick(rand, MUSIC)],
      games: [pick(rand, GAMES)],
      personality: pick(rand, PERSONAS),
      status: rand() > 0.45 ? 'online' : rand() > 0.5 ? 'away' : 'offline',
      personalMessage: pick(rand, SLANG),
      friends: [],
      communities: [],
      memory: [],
      schedule: pick(rand, ['morning', 'afternoon', 'night', 'weekend'] as const),
    }
  })

  for (let i = 0; i < characters.length; i += 1) {
    const a = characters[i]
    const b = characters[(i + 7) % characters.length]
    if (!a.friends.includes(b.id)) a.friends.push(b.id)
    if (!b.friends.includes(a.id)) b.friends.push(a.id)
  }

  const communities: Community[] = Array.from({ length: 150 }, (_, i) => {
    const category = CATS[i % CATS.length]
    const owner = characters[i % characters.length]
    const members = characters.slice(i, i + 12).map((c) => c.id)
    owner.communities.push(`com_${i + 1}`)
    return {
      id: `com_${i + 1}`,
      name: `${category}: ${pick(rand, ['Eu odeio acordar cedo', 'Galera do fundão', 'Só os fortes', 'Nostalgia pura', 'Quem lembra?', 'Time do coração'])} ${i + 1}`,
      category,
      description: `Comunidade fictícia de ${category.toLowerCase()} da simulação.`,
      ownerId: owner.id,
      members,
      topics: [
        {
          id: `top_${i + 1}_1`,
          title: `Alguém mais lembra de ${pick(rand, GAMES)}?`,
          authorId: members[0],
          body: 'Tava lembrando daquela época... quem jogava?',
          replies: [{ authorId: members[1] ?? members[0], body: 'Eu jogava direto kkkk' }],
        },
      ],
    }
  })

  const scraps: Scrap[] = Array.from({ length: 1000 }, (_, i) => ({
    id: `scrap_${i + 1}`,
    fromId: characters[i % 500].id,
    toId: characters[(i * 3) % 500].id,
    text: pick(rand, ['Passando pra deixar um oi!', 'Feliz aniversário atrasado!', 'Bora se falar no MSN?', 'Adorei suas fotos!', 'Sdds das aulas...']),
    historicalDate,
  }))

  const tracks: TrackMeta[] = Array.from({ length: 2000 }, (_, i) => {
    const year = 1998 + (i % 15)
    const publishedAt = `${year}-0${(i % 9) + 1}-15`
    return {
      id: `trk_${i + 1}`,
      title: `Faixa ${i + 1}`,
      artist: `Artista ${1 + (i % 80)}`,
      album: `Álbum ${1 + (i % 40)}`,
      genre: pick(rand, MUSIC),
      year,
      duration: `${2 + (i % 4)}:${String(10 + (i % 49)).padStart(2, '0')}`,
      format: (['MP3', 'WMA', 'WAV'] as const)[i % 3],
      size: `${3 + (i % 5)}.${i % 9} MB`,
      publishedAt,
    }
  })

  const history: HistoryDoc[] = HISTORY_DOCS

  const mails: MailItem[] = Array.from({ length: 100 }, (_, i) => ({
    id: `mail_${i + 1}`,
    folder: i < 80 ? 'inbox' : i < 90 ? 'spam' : 'sent',
    from: i % 5 === 0 ? 'comunidade@circulo.local' : `${characters[i % 500].nick}@elo.local`,
    to: `${userId}@outlook.local`,
    subject: pick(rand, ['Oi sumido', 'Convite da comunidade', 'Corrente da amizade', 'Novo recado', 'Promoção fictícia da lan house']),
    body: pick(rand, ['Passando pra saber se vc entra hoje.', 'Tem tópico novo na comunidade.', 'Não quebre a corrente! (ficção)', 'Deixei um recado no seu perfil.']),
    read: i > 12,
    historicalDate,
    kind: 'fictional',
  }))

  return {
    characters,
    friendRequests: [{ fromId: characters[0].id, toId: userId }],
    userFriends: characters.slice(0, 8).map((c) => c.id),
    scraps,
    testimonials: [{ id: 'dep1', fromId: characters[1].id, toId: userId, text: 'Pessoa gente boa, sempre anima o grupo.', approved: false }],
    communities,
    chats: [],
    mails,
    tracks,
    history,
    library: [],
    downloads: [],
    coins: 40,
    furniture: [{ id: 'f1', kind: 'sofa', x: 3, y: 3, rot: 0 }],
    pet: { name: 'Pinguinho', food: 70, energy: 80, fun: 60, hygiene: 75 },
    roomVisitors: characters.slice(0, 5).map((c) => c.id),
  }
}
