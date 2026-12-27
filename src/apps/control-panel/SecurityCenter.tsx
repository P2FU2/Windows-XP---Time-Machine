import { useEffect, useMemo, useState } from 'react'
import { loc, t } from '../../shared/i18n'
import type { Language } from '../../shared/types'
import { launchApp } from '../launch'
import { notifySecurityChanged } from '../../os/security/alerts'
import { useSession } from '../../os/session/store'
import type { AppLaunchContext } from '../types'

type UpdatesMode = 'auto' | 'download' | 'notify' | 'off' | 'unset'
type PanelId = 'firewall' | 'updates' | 'virus'
type DialogId = 'alerts' | 'firewall' | 'updates' | 'virus' | null

interface SecurityCenterProps {
  language: Language
  firewallOn: boolean
  updatesMode: UpdatesMode
  onFirewall: (on: boolean) => void
  onUpdates: (mode: UpdatesMode) => void
}

function statusIcon(kind: 'ok' | 'warn' | 'bad') {
  return `/icons/xp/cpl/wsc-${kind}.png`
}

function readFirewall() {
  return localStorage.getItem('itm-cpl-firewall') !== 'off'
}

function readUpdates(): UpdatesMode {
  return (localStorage.getItem('itm-cpl-updates') as UpdatesMode | null) ?? 'unset'
}

export function SecurityCenterApp({ setTitle }: Partial<AppLaunchContext> = {}) {
  const language = useSession((state) => state.settings.language)
  const [firewallOn, setFirewallOn] = useState(readFirewall)
  const [updatesMode, setUpdatesMode] = useState<UpdatesMode>(readUpdates)

  useEffect(() => {
    const sync = () => {
      setFirewallOn(readFirewall())
      setUpdatesMode(readUpdates())
    }
    window.addEventListener('itm-security', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('itm-security', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  useEffect(() => {
    setTitle?.(t(language, 'securityCenter'))
  }, [language, setTitle])

  return (
    <SecurityCenter
      language={language}
      firewallOn={firewallOn}
      updatesMode={updatesMode}
      onFirewall={(on) => {
        localStorage.setItem('itm-cpl-firewall', on ? 'on' : 'off')
        setFirewallOn(on)
        notifySecurityChanged()
      }}
      onUpdates={(mode) => {
        localStorage.setItem('itm-cpl-updates', mode)
        setUpdatesMode(mode)
        notifySecurityChanged()
      }}
    />
  )
}

export function SecurityCenter({ language, firewallOn, updatesMode, onFirewall, onUpdates }: SecurityCenterProps) {
  const updatesOk = updatesMode === 'auto' || updatesMode === 'download'
  const virusFound = false
  const [open, setOpen] = useState<Record<PanelId, boolean>>({
    firewall: !firewallOn,
    updates: !updatesOk,
    virus: true,
  })
  const [resourcesOpen, setResourcesOpen] = useState(true)
  const [dialog, setDialog] = useState<DialogId>(null)
  const [alerts, setAlerts] = useState(() => ({
    firewall: localStorage.getItem('itm-wsc-alert-firewall') !== '0',
    updates: localStorage.getItem('itm-wsc-alert-updates') !== '0',
    virus: localStorage.getItem('itm-wsc-alert-virus') !== '0',
  }))
  const L = (pt: string, en: string, es: string) => loc(language, pt, en, es)

  const resources = useMemo(
    () => [
      {
        label: L(
          'Obter as informações mais recentes sobre vírus e outras ameaças à segurança da Microsoft',
          'Get the latest virus and security information from Microsoft',
          'Obtener la información más reciente sobre virus y otras amenazas de seguridad',
        ),
        run: () => launchApp('browser', { url: 'http://google.local/search?q=seguranca' }),
      },
      {
        label: L('Procurar as atualizações mais recentes no Windows Update', 'Check for the latest updates from Windows Update', 'Buscar las actualizaciones más recientes'),
        run: () => setDialog('updates'),
      },
      {
        label: L('Obter suporte para problemas relativos à segurança', 'Get support for security-related issues', 'Obtener soporte para problemas de seguridad'),
        run: () => launchApp('information'),
      },
      {
        label: L('Obter ajuda sobre a Central de Segurança', 'Get help with Security Center', 'Obtener ayuda sobre el Centro de seguridad'),
        run: () => launchApp('information'),
      },
      {
        label: L('Alterar o modo de alerta da Central de Segurança', 'Change the way Security Center alerts me', 'Cambiar el modo de alerta del Centro de seguridad'),
        run: () => setDialog('alerts'),
      },
    ],
    [language],
  )

  const saveAlerts = (next: typeof alerts) => {
    setAlerts(next)
    localStorage.setItem('itm-wsc-alert-firewall', next.firewall ? '1' : '0')
    localStorage.setItem('itm-wsc-alert-updates', next.updates ? '1' : '0')
    localStorage.setItem('itm-wsc-alert-virus', next.virus ? '1' : '0')
    notifySecurityChanged()
  }

  const firewallKind = firewallOn ? 'ok' : 'bad'
  const updatesKind = updatesOk ? 'ok' : 'warn'
  const virusKind = virusFound ? 'ok' : 'bad'

  return (
    <div className="wsc">
      <div className="wsc-banner">
        <div className="wsc-banner-copy">
          <img src="/icons/xp/cpl/wsc-shield.png" width={40} height={40} alt="" />
          <div>
            <strong>{L('Central de Segurança', 'Security Center', 'Centro de seguridad')}</strong>
            <span>{L('Ajude a proteger o seu PC', 'Help protect your PC', 'Ayude a proteger su PC')}</span>
          </div>
        </div>
      </div>
      <div className="wsc-body">
        <aside className="wsc-side">
          <div className={`wsc-resources ${resourcesOpen ? 'open' : ''}`}>
            <button type="button" className="wsc-side-head" onClick={() => setResourcesOpen((value) => !value)}>
              <img src="/icons/xp/cpl/wsc-help.png" width={16} height={16} alt="" />
              <span>{L('Recursos', 'Resources', 'Recursos')}</span>
              <img src={resourcesOpen ? '/icons/xp/cpl/wsc-up.png' : '/icons/xp/cpl/wsc-down.png'} width={11} height={11} alt="" />
            </button>
            {resourcesOpen && (
              <ul>
                {resources.map((item) => (
                  <li key={item.label}>
                    <button type="button" onClick={item.run}>
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
        <section className="wsc-main">
          <h1>{L('Dados Básicos de Segurança', 'Security Essentials', 'Datos básicos de seguridad')}</h1>
          <p>
            {L(
              'A Central de Segurança ajuda a gerenciar as configurações de segurança do Windows. Para ajudar a proteger seu computador, certifique-se de que os três elementos básicos de segurança estão ATIVADOS. Se as configurações de segurança não estiverem ATIVADAS, siga as recomendações. Para voltar à Central de Segurança mais tarde, abra o Painel de Controle.',
              'Security Center helps you manage your security settings. To help protect your computer, make sure the three security essentials are ON. If the settings are not ON, follow the recommendations. To return to Security Center later, open Control Panel.',
              'El Centro de seguridad ayuda a administrar la configuración de seguridad. Para proteger el equipo, asegúrese de que los tres elementos básicos estén ACTIVADOS. Si no lo están, siga las recomendaciones. Para volver más tarde, abra el Panel de control.',
            )}{' '}
            <button type="button" className="wsc-link" onClick={() => launchApp('information')}>
              {L(
                'O que há de novo no Windows para ajudar a proteger meu computador?',
                "What's new to help protect my computer?",
                '¿Qué hay de nuevo para ayudar a proteger mi equipo?',
              )}
            </button>
          </p>

          <article className={`wsc-card ${firewallKind}`}>
            <button type="button" className="wsc-card-head" onClick={() => setOpen((current) => ({ ...current, firewall: !current.firewall }))}>
              <img src="/icons/xp/cpl/wsc-firewall.png" width={32} height={32} alt="" />
              <strong>Firewall</strong>
              <span className="wsc-status">
                <img src={statusIcon(firewallKind)} width={16} height={16} alt="" />
                {firewallOn ? L('ATIVADO', 'ON', 'ACTIVADO') : L('DESATIVADO', 'OFF', 'DESACTIVADO')}
              </span>
              <img className="wsc-chevron" src={open.firewall ? '/icons/xp/cpl/wsc-up.png' : '/icons/xp/cpl/wsc-down.png'} width={11} height={11} alt="" />
            </button>
            {open.firewall && (
              <div className="wsc-card-body">
                <p>
                  {firewallOn
                    ? L(
                        'O Firewall está ativado. Ele ajuda a impedir o acesso não autorizado a este computador.',
                        'The firewall is on. It helps prevent unauthorized access to this computer.',
                        'El firewall está activado. Ayuda a impedir el acceso no autorizado a este equipo.',
                      )
                    : L(
                        'O Firewall está desativado. Ative-o para ajudar a proteger o computador.',
                        'The firewall is off. Turn it on to help protect this computer.',
                        'El firewall está desactivado. Actívelo para ayudar a proteger el equipo.',
                      )}
                </p>
                <button type="button" onClick={() => setDialog('firewall')}>
                  {L('Recomendações...', 'Recommendations...', 'Recomendaciones...')}
                </button>
              </div>
            )}
          </article>

          <article className={`wsc-card ${updatesKind}`}>
            <button type="button" className="wsc-card-head" onClick={() => setOpen((current) => ({ ...current, updates: !current.updates }))}>
              <img src="/icons/xp/cpl/wsc-updates.png" width={32} height={32} alt="" />
              <strong>{L('Atualizações automáticas', 'Automatic Updates', 'Actualizaciones automáticas')}</strong>
              <span className="wsc-status">
                <img src={statusIcon(updatesKind)} width={16} height={16} alt="" />
                {updatesOk ? L('ATIVADO', 'ON', 'ACTIVADO') : L('VERIFIQUE AS CONFIGURAÇÕES', 'CHECK SETTINGS', 'COMPRUEBE LA CONFIGURACIÓN')}
              </span>
              <img className="wsc-chevron" src={open.updates ? '/icons/xp/cpl/wsc-up.png' : '/icons/xp/cpl/wsc-down.png'} width={11} height={11} alt="" />
            </button>
            {open.updates && (
              <div className="wsc-card-body">
                <p>
                  {updatesOk
                    ? L(
                        'As Atualizações Automáticas estão configuradas para manter o computador em dia.',
                        'Automatic Updates are set to keep this computer up to date.',
                        'Las actualizaciones automáticas están configuradas para mantener el equipo al día.',
                      )
                    : L(
                        'As Atualizações Automáticas ainda não foram configuradas para este computador. Clique em Ativar Atualizações Automáticas para que o Windows automaticamente mantenha seu computador em dia com as atualizações mais importantes (recomendado).',
                        'Automatic Updates have not been set up for this computer. Click Turn on Automatic Updates to keep this computer up to date with the most important updates (recommended).',
                        'Las actualizaciones automáticas aún no se han configurado. Haga clic en Activar actualizaciones automáticas para mantener el equipo al día (recomendado).',
                      )}{' '}
                  <button type="button" className="wsc-link" onClick={() => launchApp('information')}>
                    {L(
                      'Como as Atualizações Automáticas ajudam a proteger meu computador?',
                      'How do Automatic Updates help protect my computer?',
                      '¿Cómo ayudan las actualizaciones automáticas a proteger mi equipo?',
                    )}
                  </button>
                </p>
                {!updatesOk && (
                  <button type="button" onClick={() => onUpdates('auto')}>
                    {L('Ativar Atualizações Automáticas', 'Turn on Automatic Updates', 'Activar actualizaciones automáticas')}
                  </button>
                )}
                {updatesOk && (
                  <button type="button" onClick={() => setDialog('updates')}>
                    {L('Alterar configurações...', 'Change settings...', 'Cambiar configuración...')}
                  </button>
                )}
              </div>
            )}
          </article>

          <article className={`wsc-card ${virusKind}`}>
            <button type="button" className="wsc-card-head" onClick={() => setOpen((current) => ({ ...current, virus: !current.virus }))}>
              <img src="/icons/xp/cpl/wsc-virus.png" width={32} height={32} alt="" />
              <strong>{L('Proteção contra vírus', 'Virus protection', 'Protección antivirus')}</strong>
              <span className="wsc-status">
                <img src={statusIcon(virusKind)} width={16} height={16} alt="" />
                {virusFound ? L('ATIVADO', 'ON', 'ACTIVADO') : L('NÃO ENCONTRADO', 'NOT FOUND', 'NO ENCONTRADO')}
              </span>
              <img className="wsc-chevron" src={open.virus ? '/icons/xp/cpl/wsc-up.png' : '/icons/xp/cpl/wsc-down.png'} width={11} height={11} alt="" />
            </button>
            {open.virus && (
              <div className="wsc-card-body">
                <p>
                  {L(
                    'O Windows não encontrou nenhum programa antivírus neste computador. Programas antivírus ajudam a proteger seu computador contra vírus e outras ameaças de segurança. Clique em Recomendações para obter sugestões de ações a serem tomadas.',
                    'No antivirus software was found on this computer. Antivirus programs help protect against viruses and other security threats. Click Recommendations for suggested actions.',
                    'No se encontró ningún programa antivirus en este equipo. Los antivirus ayudan a proteger contra virus y otras amenazas. Haga clic en Recomendaciones para ver las acciones sugeridas.',
                  )}{' '}
                  <button type="button" className="wsc-link" onClick={() => launchApp('information')}>
                    {L(
                      'Como programas antivírus ajudam a proteger meu computador?',
                      'How does antivirus software help protect my computer?',
                      '¿Cómo ayudan los antivirus a proteger mi equipo?',
                    )}
                  </button>
                </p>
                <p>{L('Obs.: O Windows não detecta todos os programas antivírus.', 'Note: Windows does not detect all antivirus programs.', 'Nota: Windows no detecta todos los programas antivirus.')}</p>
                <button type="button" onClick={() => setDialog('virus')}>
                  {L('Recomendações...', 'Recommendations...', 'Recomendaciones...')}
                </button>
              </div>
            )}
          </article>
        </section>
      </div>
      <footer className="wsc-privacy">
        <img src="/icons/xp/cpl/wsc-lock.png" width={14} height={14} alt="" />
        <span>
          {L('A Microsoft tem um compromisso com a sua privacidade.', 'Microsoft is committed to protecting your privacy.', 'Microsoft tiene un compromiso con su privacidad.')}{' '}
          <button type="button" className="wsc-privacy-link" onClick={() => launchApp('information')}>
            {L('Leia nossa declaração de privacidade.', 'Read our privacy statement.', 'Lea nuestra declaración de privacidad.')}
          </button>
        </span>
      </footer>
      {dialog && (
        <div className="cpl-dialog-layer">
          <div className="cpl-dialog window">
            <div className="title-bar">
              <div className="title-bar-text">
                {dialog === 'alerts' && L('Configurações de alerta', 'Alert Settings', 'Configuración de alertas')}
                {dialog === 'firewall' && L('Firewall', 'Firewall', 'Firewall')}
                {dialog === 'updates' && L('Atualizações automáticas', 'Automatic Updates', 'Actualizaciones automáticas')}
                {dialog === 'virus' && L('Recomendação', 'Recommendation', 'Recomendación')}
              </div>
              <div className="title-bar-controls">
                <button type="button" aria-label="Close" onClick={() => setDialog(null)} />
              </div>
            </div>
            <div className="cpl-dialog-body">
              {dialog === 'alerts' && (
                <>
                  <p>{L('A Central de Segurança pode avisá-lo quando:', 'Security Center can alert you when:', 'El Centro de seguridad puede avisarle cuando:')}</p>
                  {(
                    [
                      ['firewall', L('O Firewall estiver desativado', 'The firewall is turned off', 'El firewall esté desactivado')],
                      ['updates', L('As Atualizações Automáticas estiverem desativadas', 'Automatic Updates are turned off', 'Las actualizaciones automáticas estén desactivadas')],
                      ['virus', L('A proteção contra vírus não for encontrada ou estiver desatualizada', 'Virus protection is missing or out of date', 'La protección antivirus no se encuentre o esté desactualizada')],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key} className="field-row">
                      <input
                        id={`wsc-alert-${key}`}
                        type="checkbox"
                        checked={alerts[key]}
                        onChange={(event) => saveAlerts({ ...alerts, [key]: event.target.checked })}
                      />
                      <label htmlFor={`wsc-alert-${key}`}>{label}</label>
                    </div>
                  ))}
                </>
              )}
              {dialog === 'firewall' && (
                <>
                  <p>{L('O Firewall ajuda a proteger o computador.', 'The firewall helps protect this computer.', 'El firewall ayuda a proteger el equipo.')}</p>
                  <div className="field-row">
                    <input id="wsc-firewall-on" type="radio" name="wsc-firewall" checked={firewallOn} onChange={() => onFirewall(true)} />
                    <label htmlFor="wsc-firewall-on">{L('Ativado (recomendado)', 'On (recommended)', 'Activado (recomendado)')}</label>
                  </div>
                  <div className="field-row">
                    <input id="wsc-firewall-off" type="radio" name="wsc-firewall" checked={!firewallOn} onChange={() => onFirewall(false)} />
                    <label htmlFor="wsc-firewall-off">{L('Desativado (não recomendado)', 'Off (not recommended)', 'Desactivado (no recomendado)')}</label>
                  </div>
                </>
              )}
              {dialog === 'updates' && (
                <>
                  <p>{L('Como você deseja que as atualizações sejam instaladas?', 'How do you want updates to be installed?', '¿Cómo desea que se instalen las actualizaciones?')}</p>
                  {(
                    [
                      ['auto', L('Automático (recomendado)', 'Automatic (recommended)', 'Automático (recomendado)')],
                      ['download', L('Baixar atualizações, mas deixar-me escolher quando instalá-las', 'Download updates for me, but let me choose when to install them', 'Descargar actualizaciones, pero dejarme elegir cuándo instalarlas')],
                      ['notify', L('Notificar-me, mas não baixá-las nem instalá-las automaticamente', 'Notify me but don’t automatically download or install them', 'Notificarme, pero no descargarlas ni instalarlas automáticamente')],
                      ['off', L('Desativar atualizações automáticas', 'Turn off Automatic Updates', 'Desactivar actualizaciones automáticas')],
                    ] as const
                  ).map(([value, label]) => (
                    <div key={value} className="field-row">
                      <input id={`wsc-updates-${value}`} type="radio" name="wsc-updates" checked={updatesMode === value} onChange={() => onUpdates(value)} />
                      <label htmlFor={`wsc-updates-${value}`}>{label}</label>
                    </div>
                  ))}
                </>
              )}
              {dialog === 'virus' && (
                <p>
                  {L(
                    'Nenhum antivírus está instalado nesta simulação. A proteção real depende do computador hospedeiro.',
                    'No antivirus is installed in this simulation. Real protection depends on the host computer.',
                    'No hay antivirus instalado en esta simulación. La protección real depende del equipo anfitrión.',
                  )}
                </p>
              )}
              <div className="cpl-dialog-actions">
                <button type="button" onClick={() => setDialog(null)}>
                  OK
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
