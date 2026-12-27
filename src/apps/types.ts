import type { ReactNode } from 'react'
import type { I18nKey } from '../shared/i18n'
import type { AppId } from '../shared/types'

export interface AppLaunchContext {
  windowId: string
  payload: Record<string, string>
  setTitle: (title: string) => void
  setIcon: (icon: string) => void
}

export interface AppDefinition {
  id: AppId
  nameKey: I18nKey
  icon: string
  defaultSize: { width: number; height: number }
  minSize: { width: number; height: number }
  singleton: boolean
  render: (ctx: AppLaunchContext) => ReactNode
}
