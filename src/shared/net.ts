import type { InternetSpeed } from './types'

export function internetDelayMs(speed: InternetSpeed): number {
  switch (speed) {
    case 'dialup':
      return 1600
    case '256':
      return 900
    case '512':
      return 600
    case '1m':
      return 350
    case '5m':
      return 180
    case '10m':
      return 90
    default:
      return 40
  }
}
