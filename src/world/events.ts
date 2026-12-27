import { useClock } from '../os/clock/store'
import { useNotify } from '../os/notifications/store'
import { useSession } from '../os/session/store'
import { useWorld } from './store'
import { sounds } from '../shared/audio'

const LINES = ['Oi, td bem?', 'E aí, sumido?', 'Vc viu isso?', 'Kkkkk', 'Bora jogar?', 'Flw, até amanhã']

export function tickWorldEvents(): void {
  const session = useSession.getState()
  if (session.power !== 'desktop' || !session.setupComplete) return
  const world = useWorld.getState()
  const universe = world.universe
  if (!universe) return
  world.tickDownloads()
  const intensity = session.experience.messageFrequency
  const chance = intensity === 'high' ? 0.55 : intensity === 'medium' ? 0.28 : 0.12
  if (Math.random() > chance) return
  const hour = useClock.getState().currentDate().getHours()
  const online = universe.characters.filter((c) => {
    if (hour < 8) return c.schedule === 'morning'
    if (hour < 18) return c.schedule === 'afternoon' || c.status === 'online'
    return c.schedule === 'night' || c.status === 'online'
  })
  const npc = online[Math.floor(Math.random() * online.length)] ?? universe.characters[0]
  const date = useClock.getState().currentDateString()
  const text = LINES[Math.floor(Math.random() * LINES.length)]
  const roll = Math.random()
  if (roll < 0.55) {
    world.sendChat({ fromId: npc.id, toId: session.user.id, text, historicalDate: date })
    sounds.message()
    useNotify.getState().push(npc.nick, text)
  } else {
    world.sendMail({
      folder: 'inbox',
      from: `${npc.nick}@elo.local`,
      to: `${session.user.username}@outlook.local`,
      subject: 'Oi!',
      body: text,
      read: false,
      historicalDate: date,
      kind: 'fictional',
    })
    sounds.newMail()
    useNotify.getState().push('Outlook Express', `Novo e-mail de ${npc.nick}`)
  }
  world.remember(npc.id, `Falou com ${session.user.nickname || session.user.name} em ${date}`)
  void world.persist()
}
