import { createIdbRepositories } from './idbRepositories'
import type { Repositories } from './types'

let repositories: Repositories = createIdbRepositories()

export function getRepositories(): Repositories {
  return repositories
}

export function setRepositories(next: Repositories): void {
  repositories = next
}

export type { Repositories }
