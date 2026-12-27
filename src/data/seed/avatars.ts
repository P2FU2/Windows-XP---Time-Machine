export interface AvatarDef {
  id: string
  label: string
  src: string
}

export const AVATARS: AvatarDef[] = [
  { id: 'floresta-azul', label: 'Floresta azul', src: '/avatars/floresta-azul.jpg' },
  { id: 'arco-pedra', label: 'Arco de pedra', src: '/avatars/arco-pedra.jpg' },
  { id: 'flor-rosa', label: 'Flor rosa', src: '/avatars/flor-rosa.jpg' },
  { id: 'gota', label: 'Gota', src: '/avatars/gota.jpg' },
  { id: 'luzes', label: 'Luzes', src: '/avatars/luzes.jpg' },
  { id: 'gotas-vermelhas', label: 'Gotas vermelhas', src: '/avatars/gotas-vermelhas.jpg' },
  { id: 'kombi', label: 'Kombi', src: '/avatars/kombi.jpg' },
  { id: 'tenis', label: 'Tênis', src: '/avatars/tenis.jpg' },
  { id: 'flor-laranja', label: 'Flor laranja', src: '/avatars/flor-laranja.jpg' },
  { id: 'bola', label: 'Bola', src: '/avatars/bola.jpg' },
  { id: 'foguete', label: 'Foguete', src: '/avatars/foguete.jpg' },
  { id: 'borboletas', label: 'Borboletas', src: '/avatars/borboletas.jpg' },
  { id: 'ponte', label: 'Ponte', src: '/avatars/ponte.jpg' },
  { id: 'peixes', label: 'Peixes', src: '/avatars/peixes.jpg' },
]

export function isUploadedAvatar(src: string): boolean {
  return AVATARS.some((item) => item.src === src) || src.startsWith('data:image/')
}
