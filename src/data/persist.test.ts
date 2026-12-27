import { beforeEach, describe, expect, it } from 'vitest'
import { createIdbRepositories } from './repositories/idbRepositories'
import { setRepositories } from './repositories'
import { resetDbConnection } from './db'
import { createSeedFilesystem } from './seed/filesystem'
import { DEFAULT_EXPERIENCE, DEFAULT_SETTINGS, createDefaultUser } from './seed/defaults'
import { createClockSnapshot } from '../os/clock/engine'

describe('persistence round-trip', () => {
  beforeEach(async () => {
    await resetDbConnection()
    const repos = createIdbRepositories()
    setRepositories(repos)
    await repos.clearAll()
  })

  it('saves and restores user, files, clock and session', async () => {
    const repos = createIdbRepositories()
    const user = { ...createDefaultUser(), name: 'Duda', username: 'duda' }
    const seed = createSeedFilesystem('2009-06-15')
    await repos.users.save(user)
    await repos.files.saveAll(seed.nodes)
    await repos.settings.saveSettings(DEFAULT_SETTINGS)
    await repos.settings.saveExperience(DEFAULT_EXPERIENCE)
    await repos.clock.save(createClockSnapshot(2009, 6, 15, 'fixed', 1, 10))
    await repos.session.save({ setupComplete: true, power: 'desktop', currentUserId: user.id })

    expect((await repos.users.get(user.id))?.name).toBe('Duda')
    expect((await repos.files.getAll()).length).toBe(seed.nodes.length)
    expect((await repos.clock.get())?.mode).toBe('fixed')
    expect((await repos.session.get())?.setupComplete).toBe(true)
  })
})
