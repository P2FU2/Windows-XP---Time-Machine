import { describe, expect, it } from 'vitest'
import { securityBalloonCopy, securityIssue, securityLevel, securityTrayIcon, type SecuritySnapshot } from './alerts'

const base: SecuritySnapshot = {
  firewallOn: true,
  updatesMode: 'auto',
  virusFound: false,
  alertFirewall: true,
  alertUpdates: true,
  alertVirus: true,
}

describe('security alerts', () => {
  it('marca risco quando o antivírus não é encontrado', () => {
    expect(securityLevel(base)).toBe('bad')
    expect(securityIssue(base)).toBe('virus')
    expect(securityBalloonCopy('pt', 'virus', 'auto').title).toBe('Seu computador pode estar em risco.')
    expect(securityBalloonCopy('pt', 'virus', 'auto').body).toBe('Software antivírus pode não estar instalado')
    expect(securityTrayIcon(securityLevel(base))).toBe('/icons/xp/wsc-tray-bad.png')
  })

  it('respeita o alerta desligado e a ordem firewall/atualizações', () => {
    expect(securityIssue({ ...base, alertVirus: false })).toBeNull()
    expect(securityIssue({ ...base, virusFound: true, firewallOn: false })).toBe('firewall')
    expect(securityLevel({ ...base, virusFound: true, updatesMode: 'unset' })).toBe('warn')
    expect(securityIssue({ ...base, virusFound: true, updatesMode: 'off' })).toBe('updates')
  })
})
