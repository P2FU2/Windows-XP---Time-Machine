import { useEffect } from 'react'
import { hydrateApp, persistApp, schedulePersist } from './data/persist'
import { setAudioEnabled, setMasterVolume } from './shared/audio'
import { BootScreen, LockScreen, LoginScreen, PowerOffScreen, Screensaver, ShutdownScreen } from './os/boot/BootScreens'
import { Desktop } from './os/desktop/Desktop'
import { SetupWizard } from './os/setup/SetupWizard'
import { useClock } from './os/clock/store'
import { useSession } from './os/session/store'
import { useWindows } from './os/window-manager/store'
import { useVfs } from './os/vfs/store'
import { launchApp } from './apps/launch'
import { tickWorldEvents } from './world/events'
import { useWorld } from './world/store'
import { summonClippy, useClippy } from './os/clippy/store'

export default function App() {
  const hydrated = useSession((s) => s.hydrated)
  const setupComplete = useSession((s) => s.setupComplete)
  const power = useSession((s) => s.power)
  const settings = useSession((s) => s.settings)
  const screensaverOn = useSession((s) => s.screensaverOn)

  useEffect(() => {
    void hydrateApp()
  }, [])

  useEffect(() => {
    document.documentElement.dataset.os = settings.os
    document.documentElement.dataset.theme = settings.themeId
    document.documentElement.dataset.windowStyle = settings.windowStyle ?? 'xp'
    document.documentElement.dataset.font = settings.fontSize ?? 'normal'
    document.documentElement.style.setProperty('--window-color', settings.windowColor)
    document.documentElement.style.setProperty('--glass', String(settings.transparency))
    setMasterVolume(settings.volume)
  }, [settings])

  useEffect(() => {
    setAudioEnabled(useSession.getState().experience.sounds)
    return useSession.subscribe((state) => setAudioEnabled(state.experience.sounds))
  }, [setupComplete])

  useEffect(() => {
    const unsubSession = useSession.subscribe(() => schedulePersist())
    const unsubVfs = useVfs.subscribe(() => schedulePersist())
    const unsubWorld = useWorld.subscribe(() => schedulePersist())
    const timer = window.setInterval(() => useClock.getState().tick(), 1000)
    const persistClock = window.setInterval(() => schedulePersist(), 5000)
    const events = window.setInterval(() => tickWorldEvents(), 12000)
    return () => {
      unsubSession()
      unsubVfs()
      unsubWorld()
      window.clearInterval(timer)
      window.clearInterval(persistClock)
      window.clearInterval(events)
    }
  }, [])

  useEffect(() => {
    let idle = window.setTimeout(() => {
      if (useSession.getState().settings.screensaver && useSession.getState().power === 'desktop') {
        useSession.getState().setScreensaverOn(true)
      }
    }, settings.screensaverIdleMs)
    const bump = () => {
      window.clearTimeout(idle)
      useSession.getState().setScreensaverOn(false)
      idle = window.setTimeout(() => {
        if (useSession.getState().settings.screensaver && useSession.getState().power === 'desktop') {
          useSession.getState().setScreensaverOn(true)
        }
      }, useSession.getState().settings.screensaverIdleMs)
    }
    window.addEventListener('mousemove', bump)
    window.addEventListener('keydown', bump)
    return () => {
      window.clearTimeout(idle)
      window.removeEventListener('mousemove', bump)
      window.removeEventListener('keydown', bump)
    }
  }, [settings.screensaverIdleMs])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (useSession.getState().power !== 'desktop') return
      if (event.key === 'F1') {
        event.preventDefault()
        const clippy = useClippy.getState()
        if (clippy.options.useAssistant && clippy.options.respondF1) summonClippy()
        else launchApp('information')
        return
      }
      if (event.altKey && event.key === 'Tab') {
        event.preventDefault()
        useSession.getState().setAltTabOpen(true)
        useWindows.getState().cycle(event.shiftKey)
      }
      if (event.altKey && event.key === 'F4') {
        const current = useWindows.getState().focused()
        if (current) useWindows.getState().close(current.id)
      }
      if (event.key === 'Meta' || event.key === 'OS') return
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'd') {
        event.preventDefault()
        useWindows.getState().minimizeAll()
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'e') {
        event.preventDefault()
        launchApp('explorer')
      }
    }
    const onUp = (event: KeyboardEvent) => {
      if (event.key === 'Alt') useSession.getState().setAltTabOpen(false)
    }
    const onUnload = () => {
      void persistApp()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onUp)
    window.addEventListener('beforeunload', onUnload)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('beforeunload', onUnload)
    }
  }, [])

  if (!hydrated) return <BootScreen hold />
  if (!setupComplete) return <SetupWizard />
  if (power === 'off') return <PowerOffScreen />
  if (power === 'booting') return <BootScreen />
  if (power === 'login') return <LoginScreen />
  if (power === 'locked') return <LockScreen />
  if (power === 'sleeping') return <LockScreen sleeping />
  if (power === 'shutting-down') return <ShutdownScreen />
  if (power === 'restarting') return <ShutdownScreen restart />
  return (
    <>
      <Desktop />
      {screensaverOn && <Screensaver />}
    </>
  )
}
