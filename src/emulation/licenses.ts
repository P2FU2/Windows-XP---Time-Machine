import type { EmulationLicenseRegistry } from './types'

export async function loadLicenseRegistry(): Promise<EmulationLicenseRegistry> {
  const response = await fetch('/emulation/licenses.json')
  if (!response.ok) throw new Error('Registro de licenças indisponível')
  return (await response.json()) as EmulationLicenseRegistry
}

export function licenseSummary(registry: EmulationLicenseRegistry): string {
  return registry.integrations.map((item) => `${item.component}: ${item.license}`).join(' · ')
}
