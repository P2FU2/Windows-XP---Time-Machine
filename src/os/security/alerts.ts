import { loc } from '../../shared/i18n'
import type { Language } from '../../shared/types'

export type SecurityLevel = 'ok' | 'warn' | 'bad'
export type SecurityIssue = 'virus' | 'firewall' | 'updates'

export interface SecuritySnapshot {
  firewallOn: boolean
  updatesMode: string
  virusFound: boolean
  alertFirewall: boolean
  alertUpdates: boolean
  alertVirus: boolean
}

export function readSecuritySnapshot(): SecuritySnapshot {
  const updatesMode = localStorage.getItem('itm-cpl-updates') ?? 'unset'
  return {
    firewallOn: localStorage.getItem('itm-cpl-firewall') !== 'off',
    updatesMode,
    virusFound: false,
    alertFirewall: localStorage.getItem('itm-wsc-alert-firewall') !== '0',
    alertUpdates: localStorage.getItem('itm-wsc-alert-updates') !== '0',
    alertVirus: localStorage.getItem('itm-wsc-alert-virus') !== '0',
  }
}

export function updatesNeedAttention(mode: string): boolean {
  return mode !== 'auto' && mode !== 'download'
}

export function securityLevel(snapshot: SecuritySnapshot): SecurityLevel {
  if (!snapshot.virusFound || !snapshot.firewallOn) return 'bad'
  if (updatesNeedAttention(snapshot.updatesMode)) return 'warn'
  return 'ok'
}

export function securityTrayIcon(level: SecurityLevel): string {
  return `/icons/xp/wsc-tray-${level}.png`
}

export function securityIssue(snapshot: SecuritySnapshot): SecurityIssue | null {
  if (!snapshot.virusFound && snapshot.alertVirus) return 'virus'
  if (!snapshot.firewallOn && snapshot.alertFirewall) return 'firewall'
  if (updatesNeedAttention(snapshot.updatesMode) && snapshot.alertUpdates) return 'updates'
  return null
}

export function securityBalloonCopy(language: Language, issue: SecurityIssue, updatesMode: string) {
  const title = loc(language, 'Seu computador pode estar em risco.', 'Your computer might be at risk.', 'Es posible que el equipo esté en riesgo.')
  const hint = loc(
    language,
    'Clique neste balão para resolver este problema.',
    'Click this balloon to fix this problem.',
    'Haga clic en este globo para resolver este problema.',
  )
  if (issue === 'virus') {
    return {
      title,
      body: loc(language, 'Software antivírus pode não estar instalado', 'Antivirus software might not be installed', 'Puede que el software antivirus no esté instalado'),
      hint,
    }
  }
  if (issue === 'firewall') {
    return {
      title,
      body: loc(language, 'O Firewall do Windows está desativado', 'Windows Firewall is turned off', 'El Firewall de Windows está desactivado'),
      hint,
    }
  }
  return {
    title,
    body:
      updatesMode === 'off'
        ? loc(language, 'As Atualizações Automáticas estão desativadas', 'Automatic Updates are turned off', 'Las actualizaciones automáticas están desactivadas')
        : loc(language, 'As Atualizações Automáticas não estão configuradas', 'Automatic Updates are not set up', 'Las actualizaciones automáticas no están configuradas'),
    hint,
  }
}

export function notifySecurityChanged() {
  window.dispatchEvent(new Event('itm-security'))
}
