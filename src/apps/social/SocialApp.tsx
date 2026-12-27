import { useMemo, useState } from 'react'
import { socialEra } from '../../os/historical/catalog'
import { useClock } from '../../os/clock/store'
import { useSession } from '../../os/session/store'
import { useWorld } from '../../world/store'
import type { AppLaunchContext } from '../types'
import { HistoricalBanner } from '../HistoricalBanner'

type Tab = 'home' | 'profile' | 'friends' | 'communities' | 'scraps'

export function SocialApp({ payload, setTitle }: AppLaunchContext) {
  const user = useSession((s) => s.user)
  const universe = useWorld((s) => s.universe)
  const world = useWorld()
  const [tab, setTab] = useState<Tab>('home')
  const [profileId, setProfileId] = useState(payload.profileId || user.id)
  const [scrap, setScrap] = useState('')
  const [topicTitle, setTopicTitle] = useState('')
  const [communityId, setCommunityId] = useState<string | null>(null)
  const [karma, setKarma] = useState({ legal: 12, estiloso: 8, fa: 15 })
  const date = useClock((s) => s.currentDateString())
  const era = socialEra(date)

  const profile = useMemo(() => {
    if (!universe) return null
    if (profileId === user.id) {
      return { id: user.id, name: user.name, nick: user.nickname || user.username, avatar: user.avatar, city: user.location, personalMessage: user.personality, interests: user.interests }
    }
    return universe.characters.find((c) => c.id === profileId) ?? null
  }, [profileId, universe, user])

  if (!universe || !profile) return <div className="circulo">Carregando Círculo...</div>

  const friends = universe.userFriends.map((id) => universe.characters.find((c) => c.id === id)).filter(Boolean)
  const scraps = universe.scraps.filter((s) => s.toId === profileId).slice(0, 40)
  const deps = universe.testimonials.filter((t) => t.toId === user.id)
  const community = universe.communities.find((c) => c.id === communityId)

  const openProfile = (id: string) => {
    setProfileId(id)
    setTab('profile')
    setTitle(id === user.id ? 'Círculo — meu perfil' : `Círculo — ${universe.characters.find((c) => c.id === id)?.nick ?? 'perfil'}`)
  }

  return (
    <div className={`circulo era-${era}`}>
      <HistoricalBanner appId="social" version={`Visual ${era === 'classic' ? 'clássico até ago/2007' : era === '2007' ? 'redesenho 2007' : 'atualização 2009'} · correspondente: Orkut`} />
      <div className="circulo-top">
        <strong>Círculo</strong>
        {(['home', 'scraps', 'communities', 'friends', 'profile'] as Tab[]).map((item) => (
          <button key={item} type="button" className={tab === item ? 'active' : ''} onClick={() => setTab(item)}>
            {item === 'home' ? 'Página inicial' : item === 'profile' ? 'Perfil' : item === 'friends' ? 'Amigos' : item === 'communities' ? 'Comunidades' : 'Recados'}
          </button>
        ))}
      </div>
      <div className="circulo-body">
        <aside className="circulo-side">
          <div className="box">
            <h3>Minha página</h3>
            <div className="inner">
              <img src={user.avatar} alt="" width={64} height={64} />
              <p>{user.nickname || user.name}</p>
              <button type="button" onClick={() => openProfile(user.id)}>
                Ver perfil
              </button>
            </div>
          </div>
          <div className="box">
            <h3>Pedidos</h3>
            <div className="inner">
              {universe.friendRequests.map((req) => {
                const npc = universe.characters.find((c) => c.id === req.fromId)
                return (
                  <p key={req.fromId}>
                    {npc?.nick}{' '}
                    <button type="button" onClick={() => world.acceptRequest(req.fromId)}>
                      Aceitar
                    </button>
                    <button type="button" onClick={() => world.rejectRequest(req.fromId)}>
                      Recusar
                    </button>
                  </p>
                )
              })}
            </div>
          </div>
        </aside>
        <main className="circulo-main">
          {tab === 'home' && (
            <div className="box">
              <h3>Atualizações</h3>
              <div className="inner">
                {universe.scraps.slice(0, 12).map((item) => (
                  <p key={item.id} className="scrap">
                    <button type="button" onClick={() => openProfile(item.fromId)}>
                      {universe.characters.find((c) => c.id === item.fromId)?.nick}
                    </button>
                    : {item.text}
                  </p>
                ))}
              </div>
            </div>
          )}
          {tab === 'profile' && (
            <div className="box">
              <h3>{profile.nick}</h3>
              <div className="inner">
                <img src={profile.avatar} alt="" width={96} height={96} />
                <p>
                  {profile.name} · {profile.city}
                </p>
                <p>{profile.personalMessage}</p>
                <p>Interesses: {profile.interests.join(', ')}</p>
                <div className="karma">
                  <button type="button" onClick={() => setKarma((value) => ({ ...value, legal: value.legal + 1 }))}>
                    Legal {karma.legal}
                  </button>
                  <button type="button" onClick={() => setKarma((value) => ({ ...value, estiloso: value.estiloso + 1 }))}>
                    Estiloso {karma.estiloso}
                  </button>
                  <button type="button" onClick={() => setKarma((value) => ({ ...value, fa: value.fa + 1 }))}>
                    Fã {karma.fa}
                  </button>
                </div>
                {profileId !== user.id && (
                  <button type="button" onClick={() => world.addFriend(profileId)}>
                    Adicionar amigo
                  </button>
                )}
                <h4>Recados</h4>
                {scraps.map((item) => (
                  <p key={item.id} className="scrap">
                    {item.text}
                  </p>
                ))}
                <textarea value={scrap} onChange={(e) => setScrap(e.target.value)} placeholder="Deixe um recado" />
                <button
                  type="button"
                  onClick={() => {
                    if (!scrap.trim()) return
                    world.addScrap({ fromId: user.id, toId: profileId, text: scrap.trim(), historicalDate: date })
                    setScrap('')
                  }}
                >
                  Enviar recado
                </button>
              </div>
            </div>
          )}
          {tab === 'friends' && (
            <div className="box">
              <h3>Amigos ({friends.length})</h3>
              <div className="inner friend-grid">
                {friends.map(
                  (friend) =>
                    friend && (
                      <button key={friend.id} type="button" onClick={() => openProfile(friend.id)}>
                        <img src={friend.avatar} alt="" width={48} height={48} /> {friend.nick}
                      </button>
                    ),
                )}
              </div>
            </div>
          )}
          {tab === 'communities' && (
            <div className="box">
              <h3>{community ? community.name : 'Comunidades'}</h3>
              <div className="inner">
                {!community &&
                  universe.communities.slice(0, 40).map((item) => (
                    <p key={item.id}>
                      <button type="button" onClick={() => setCommunityId(item.id)}>
                        {item.name}
                      </button>
                      <button type="button" onClick={() => world.joinCommunity(item.id, user.id)}>
                        Participar
                      </button>
                    </p>
                  ))}
                {community && (
                  <>
                    <p>{community.description}</p>
                    <button type="button" onClick={() => setCommunityId(null)}>
                      Voltar
                    </button>
                    {community.topics.map((topic) => (
                      <article key={topic.id}>
                        <strong>{topic.title}</strong>
                        <p>{topic.body}</p>
                        {topic.replies.map((reply, i) => (
                          <p key={i}>{reply.body}</p>
                        ))}
                        <button type="button" onClick={() => world.replyTopic(community.id, topic.id, user.id, 'Também lembro disso!')}>
                          Responder
                        </button>
                      </article>
                    ))}
                    <input value={topicTitle} onChange={(e) => setTopicTitle(e.target.value)} placeholder="Novo tópico" />
                    <button
                      type="button"
                      onClick={() => {
                        if (!topicTitle.trim()) return
                        world.addTopic(community.id, topicTitle.trim(), 'Alguém mais?', user.id)
                        setTopicTitle('')
                      }}
                    >
                      Criar tópico
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
          {tab === 'scraps' && (
            <div className="box">
              <h3>Meus recados e depoimentos</h3>
              <div className="inner">
                {universe.scraps
                  .filter((s) => s.toId === user.id)
                  .slice(0, 30)
                  .map((item) => (
                    <p key={item.id} className="scrap">
                      {item.text}
                    </p>
                  ))}
                {deps.map((item) => (
                  <p key={item.id}>
                    {item.text}{' '}
                    {!item.approved && (
                      <>
                        <button type="button" onClick={() => world.approveTestimonial(item.id, true)}>
                          Aceitar
                        </button>
                        <button type="button" onClick={() => world.approveTestimonial(item.id, false)}>
                          Recusar
                        </button>
                      </>
                    )}
                  </p>
                ))}
              </div>
            </div>
          )}
        </main>
        <aside className="circulo-side">
          <div className="box">
            <h3>Amigos online</h3>
            <div className="inner">
              {friends
                .filter((f) => f?.status === 'online')
                .slice(0, 8)
                .map(
                  (friend) =>
                    friend && (
                      <p key={friend.id}>
                        <button type="button" onClick={() => openProfile(friend.id)}>
                          {friend.nick}
                        </button>
                      </p>
                    ),
                )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
