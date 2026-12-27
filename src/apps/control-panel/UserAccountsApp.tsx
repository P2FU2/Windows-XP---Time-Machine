import { useEffect, useRef, useState } from 'react'
import { persistApp } from '../../data/persist'
import { AVATARS } from '../../data/seed/avatars'
import { loc, t } from '../../shared/i18n'
import { isAllowedUpload } from '../../shared/sanitize'
import { launchApp } from '../launch'
import { useSession } from '../../os/session/store'
import { useWindows } from '../../os/window-manager/store'
import type { AppLaunchContext } from '../types'

type ViewId = 'home' | 'picture'

export function UserAccountsApp({ windowId, payload, setTitle }: Partial<AppLaunchContext> = {}) {
  const language = useSession((state) => state.settings.language)
  const user = useSession((state) => state.user)
  const patchUser = useSession((state) => state.patchUser)
  const L = (pt: string, en: string, es: string) => loc(language, pt, en, es)
  const startView: ViewId = payload?.view === 'home' ? 'home' : 'picture'
  const [view, setView] = useState<ViewId>(startView)
  const [picked, setPicked] = useState(user.avatar)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setTitle?.(t(language, 'userAccounts'))
  }, [language, setTitle])

  useEffect(() => {
    setPicked(user.avatar)
  }, [user.avatar])

  const close = () => {
    if (windowId) useWindows.getState().close(windowId)
  }

  const applyPicture = () => {
    patchUser({ avatar: picked })
    void persistApp()
    close()
  }

  const browse = () => fileRef.current?.click()

  const onFile = (file: File | undefined) => {
    if (!file || !isAllowedUpload(file) || !file.type.startsWith('image/')) return
    const reader = new FileReader()
    reader.onload = () => setPicked(String(reader.result))
    reader.readAsDataURL(file)
  }

  return (
    <div className="user-accounts">
      <div className="user-accounts-nav">
        <button type="button" className="user-accounts-back" onClick={() => setView('home')} disabled={view === 'home'}>
          <span aria-hidden="true">←</span>
          {L('Voltar', 'Back', 'Atrás')}
        </button>
        <button type="button" className="user-accounts-forward" disabled>
          <span aria-hidden="true">→</span>
        </button>
        <button type="button" className="user-accounts-home" onClick={() => setView('home')}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2 8.2 8 2.6l6 5.6V14H9.4V9.6H6.6V14H2z" fill="#f4d35e" stroke="#8a6a12" />
            <rect x="6.6" y="9.6" width="2.8" height="4.4" fill="#c45e00" />
          </svg>
          {L('Home page', 'Home page', 'Página principal')}
        </button>
      </div>
      <div className="user-accounts-body">
        <aside className="user-accounts-side">
          <section>
            <h2>{L('Imagem atual', 'Current picture', 'Imagen actual')}</h2>
            <div className="user-accounts-current">
              <img src={view === 'picture' ? picked : user.avatar} alt="" />
            </div>
          </section>
          <section>
            <h2>{L('Tarefas relacionadas', 'Related Tasks', 'Tareas relacionadas')}</h2>
            <button type="button" className="user-accounts-link" onClick={() => launchApp('display', { tab: 'themes' })}>
              {L('Alterar o tema do computador', 'Change the computer theme', 'Cambiar el tema del equipo')}
            </button>
          </section>
          <section>
            <h2>{L('Informações sobre', 'See Also', 'Vea también')}</h2>
            <button type="button" className="user-accounts-link" onClick={browse}>
              {L('Usar a sua própria imagem', 'Use your own picture', 'Usar su propia imagen')}
            </button>
          </section>
        </aside>
        <div className="user-accounts-main">
          {view === 'home' ? (
            <>
              <h1>{L('O que você deseja alterar?', 'What do you want to change?', '¿Qué desea cambiar?')}</h1>
              <p>
                {L(
                  'Você pode alterar a imagem que aparece na tela de boas-vindas e no menu Iniciar.',
                  'You can change the picture that appears on the welcome screen and on the Start menu.',
                  'Puede cambiar la imagen que aparece en la pantalla de bienvenida y en el menú Inicio.',
                )}
              </p>
              <button type="button" className="user-accounts-task" onClick={() => setView('picture')}>
                {L('Alterar minha imagem', 'Change my picture', 'Cambiar mi imagen')}
              </button>
            </>
          ) : (
            <>
              <h1>{L('Selecione uma nova imagem para sua conta', 'Pick a new picture for your account', 'Elija una nueva imagen para su cuenta')}</h1>
              <p>
                {L('A imagem que você escolher será mostrada na ', 'The picture you choose will be shown on the ', 'La imagen que elija se mostrará en la ')}
                <button type="button" className="user-accounts-inline" onClick={() => useSession.getState().setPower('login')}>
                  {L('tela de boas-vindas', 'welcome screen', 'pantalla de bienvenida')}
                </button>
                .
              </p>
              <div className="user-accounts-grid" role="listbox" aria-label={L('Imagens da conta', 'Account pictures', 'Imágenes de la cuenta')}>
                {AVATARS.map((avatar) => (
                  <button
                    key={avatar.id}
                    type="button"
                    role="option"
                    aria-selected={picked === avatar.src}
                    className={picked === avatar.src ? 'active' : ''}
                    onClick={() => setPicked(avatar.src)}
                    onDoubleClick={() => {
                      setPicked(avatar.src)
                      patchUser({ avatar: avatar.src })
                      void persistApp()
                      close()
                    }}
                  >
                    <img src={avatar.src} alt={avatar.label} />
                  </button>
                ))}
              </div>
              <button type="button" className="user-accounts-browse" onClick={browse}>
                {L('Procurar mais imagens', 'Browse for more pictures', 'Buscar más imágenes')}
              </button>
              <div className="user-accounts-actions">
                <button type="button" onClick={applyPicture}>
                  {L('Alterar imagem', 'Change Picture', 'Cambiar imagen')}
                </button>
                <button type="button" onClick={close}>
                  {L('Cancelar', 'Cancel', 'Cancelar')}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          onFile(event.target.files?.[0])
          event.target.value = ''
        }}
      />
    </div>
  )
}
