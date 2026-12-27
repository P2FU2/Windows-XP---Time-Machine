import { HistoricalEngine } from '../os/historical/engine'
import { useClock } from '../os/clock/store'
import { useNotify } from '../os/notifications/store'
import { useSession } from '../os/session/store'
import { cascadeOffset, useWindows } from '../os/window-manager/store'
import { t } from '../shared/i18n'
import type { AppId } from '../shared/types'
import { sounds } from '../shared/audio'
import { getApp } from './registry'

export function launchApp(appId: AppId, payload: Record<string, string> = {}): string | null {
  const session = useSession.getState()
  const date = useClock.getState().currentDateString()
  if (appId === 'control-panel' && payload.section === 'security') {
    return launchApp('security-center')
  }
  if (appId === 'search') {
    const urlPayload: Record<string, string> = payload.q
      ? { url: `http://google.local/search?q=${encodeURIComponent(payload.q)}` }
      : { url: 'http://google.local' }
    const existing = useWindows.getState().windows.find((win) => win.appId === 'browser')
    if (existing) {
      useWindows.setState({
        windows: useWindows.getState().windows.map((win) =>
          win.id === existing.id
            ? { ...win, payload: { ...win.payload, ...urlPayload } satisfies Record<string, string>, minimized: false }
            : win,
        ),
      })
      useWindows.getState().focus(existing.id)
      return existing.id
    }
    return launchApp('browser', urlPayload)
  }
  if (!HistoricalEngine.isAvailable(appId, date, session.experience.historicalFidelity)) {
    sounds.exclamation()
    useNotify.getState().push(t(session.settings.language, 'controlPanel'), t(session.settings.language, 'unavailable'))
    return null
  }
  const app = getApp(appId)
  if (!app || appId === 'social') return null
  sounds.openProgram()
  session.noteAppLaunch(appId)
  const offset = cascadeOffset(useWindows.getState().windows.length)
  return useWindows.getState().open({
    appId,
    title: payload.title || (appId === 'prompt' ? 'Command Prompt' : t(session.settings.language, app.nameKey)),
    x: offset.x,
    y: offset.y,
    width: app.defaultSize.width,
    height: app.defaultSize.height,
    minWidth: app.minSize.width,
    minHeight: app.minSize.height,
    payload,
    singleton: app.singleton,
  })
}
