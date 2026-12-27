import { describe, expect, it } from 'vitest'
import { guestPathFromDos, isWindowsInstaller, programIdFromShortcut, wineDosPath, wineShortcutContent, wineSpawnArgv } from './paths'
import { matchUninstall, parseWineAssociations, parseWineLocalPackage, parseWineUninstall, wineUninstallTarget } from './registry'

describe('caminhos do Wine', () => {
  it('reconhece instaladores e atalhos', () => {
    expect(isWindowsInstaller('setup.exe')).toBe(true)
    expect(isWindowsInstaller('pacote.msi')).toBe(true)
    expect(isWindowsInstaller('leiame.txt')).toBe(false)
    expect(programIdFromShortcut(wineShortcutContent('abc'))).toBe('abc')
  })

  it('converte caminhos DOS e do disco virtual', () => {
    expect(wineDosPath('/pfx/drive_c/users/gex/Downloads/setup.exe')).toBe('C:\\users\\gex\\Downloads\\setup.exe')
    expect(guestPathFromDos('C:\\Program Files\\App\\app.exe')).toBe('/pfx/drive_c/Program Files/App/app.exe')
  })

  it('abre MSI pelo msiexec do prefixo', () => {
    expect(wineSpawnArgv('C:\\users\\gex\\Downloads\\setup.msi')).toEqual([
      '/w64/lib/wine/x86_64-unix/wine',
      'C:\\windows\\system32\\msiexec.exe',
      '/i',
      'C:\\users\\gex\\Downloads\\setup.msi',
    ])
    expect(wineSpawnArgv('C:\\users\\gex\\Downloads\\putty.exe')[1]).toBe('C:\\users\\gex\\Downloads\\putty.exe')
  })

  it('lê desinstalação e associações do registro virtual', () => {
    const reg = `
[Software\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Uninstall\\\\{ABC}]
"DisplayName"="PuTTY release 0.85 (64-bit)"
"UninstallString"="MsiExec.exe /X{ABC}"
"InstallLocation"="C:\\\\Program Files\\\\PuTTY\\\\"

[Software\\\\Classes\\\\.ppk]
@="PuTTY"
`
    const uninstall = parseWineUninstall(reg)
    expect(matchUninstall(uninstall, 'PuTTY')?.uninstallString).toContain('/X{ABC}')
    expect(parseWineAssociations(reg)).toEqual([{ ext: '.ppk', progId: 'PuTTY' }])
    expect(wineUninstallTarget('MsiExec.exe /X{ABC}')).toEqual({
      path: 'C:\\windows\\system32\\msiexec.exe',
      args: ['/x', '{ABC}'],
    })
    expect(
      parseWineLocalPackage(
        `
[Software\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Installer\\\\UserData\\\\S-1-5-18\\\\Products\\\\ABC\\\\InstallProperties]
"DisplayName"="PuTTY release 0.85 (64-bit)"
"UninstallString"="MsiExec.exe /X{ABC}"
"LocalPackage"="C:\\\\windows\\\\Installer\\\\47a8.msi"
`,
        '{ABC}',
      ),
    ).toBe('C:\\windows\\Installer\\47a8.msi')
    expect(wineSpawnArgv('C:\\windows\\system32\\msiexec.exe', ['/x', '{ABC}'])).toEqual([
      '/w64/lib/wine/x86_64-unix/wine',
      'C:\\windows\\system32\\msiexec.exe',
      '/x',
      '{ABC}',
    ])
  })

  it('lê valores str(2) e hex do registro do Wine', () => {
    const reg = `
[Software\\\\Wow6432Node\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Uninstall\\\\PuTTY]
"DisplayName"=str(2):"PuTTY release 0.85 (64-bit)"
"UninstallString"=hex(2):4d,00,73,00,69,00,45,00,78,00,65,00,63,00,2e,00,65,00,78,00,65,00,20,00,2f,00,58,00,7b,00,41,00,42,00,43,00,7d,00,00,00
"InstallLocation"="C:\\\\Program Files\\\\PuTTY\\\\"
`
    const uninstall = parseWineUninstall(reg)
    expect(matchUninstall(uninstall, 'PuTTY')?.uninstallString).toBe('MsiExec.exe /X{ABC}')
  })
})
