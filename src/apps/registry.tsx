import { BrowserApp } from './browser/BrowserApp'
import { LiveBrowserApp } from './live-browser/LiveBrowserApp'
import { CalculatorApp } from './calculator/CalculatorApp'
import { ControlPanelApp } from './control-panel/ControlPanelApp'
import { SecurityCenterApp } from './control-panel/SecurityCenter'
import { UserAccountsApp } from './control-panel/UserAccountsApp'
import { DisplayApp } from './control-panel/DisplayApp'
import { DateTimeApp } from './control-panel/DateTimeApp'
import { TaskbarPropsApp } from './control-panel/TaskbarPropsApp'
import { ExplorerApp, RecycleApp } from './explorer/ExplorerApp'
import { MinesweeperApp } from './games/MinesweeperApp'
import { SolitaireApp } from './games/SolitaireApp'
import { FreecellApp } from './games/FreecellApp'
import { HeartsApp } from './games/HeartsApp'
import { SpiderApp } from './games/SpiderApp'
import { PinballApp } from './games/PinballApp'
import { MessengerApp } from './messenger/MessengerApp'
import { MusicApp } from './music/MusicApp'
import { OutlookApp } from './outlook/OutlookApp'
import { NotepadApp } from './notepad/NotepadApp'
import { PlayerApp } from './player/PlayerApp'
import { PaintApp } from './paint/PaintApp'
import { PromptApp } from './prompt/PromptApp'
import type { AppDefinition } from './types'
import { IcqApp } from './icq/IcqApp'
import { MircApp } from './mirc/MircApp'
import { ImageViewerApp } from './viewer/ImageViewerApp'
import { InformationApp } from './information/InformationApp'
import { LibraryApp } from './emulation/LibraryApp'
import { PlayerApp as RetroPlayerApp } from './emulation/PlayerApp'
import { FlashPlayerApp } from './flash/FlashPlayerApp'
import { FileTransferApp } from './transfer/FileTransferApp'
import { DownloadApp } from './download/DownloadApp'
import { TourApp } from './tour/TourApp'
import { WinRarApp } from './winrar/WinRarApp'
import { WriterApp } from './writer/WriterApp'
import { SheetApp } from './sheet/SheetApp'
import { SlidesApp } from './slides/SlidesApp'
import { NotesApp } from './notes/NotesApp'
import { DatabaseApp } from './database/DatabaseApp'
import { WineApp } from './wine/WineApp'
import type { AppId } from '../shared/types'

const APPS: AppDefinition[] = [
  { id: 'explorer', nameKey: 'explorer', icon: 'explorer', defaultSize: { width: 780, height: 540 }, minSize: { width: 560, height: 380 }, singleton: false, render: (ctx) => <ExplorerApp {...ctx} /> },
  { id: 'recycle', nameKey: 'recycle', icon: 'recycle', defaultSize: { width: 780, height: 540 }, minSize: { width: 560, height: 380 }, singleton: true, render: (ctx) => <RecycleApp {...ctx} /> },
  { id: 'notepad', nameKey: 'notepad', icon: 'notepad', defaultSize: { width: 544, height: 420 }, minSize: { width: 320, height: 240 }, singleton: false, render: (ctx) => <NotepadApp {...ctx} /> },
  { id: 'calculator', nameKey: 'calculator', icon: 'calculator', defaultSize: { width: 248, height: 248 }, minSize: { width: 248, height: 248 }, singleton: true, render: (ctx) => <CalculatorApp {...ctx} /> },
  { id: 'prompt', nameKey: 'prompt', icon: 'prompt', defaultSize: { width: 640, height: 380 }, minSize: { width: 400, height: 240 }, singleton: false, render: (ctx) => <PromptApp {...ctx} /> },
  { id: 'paint', nameKey: 'paint', icon: 'paint', defaultSize: { width: 520, height: 430 }, minSize: { width: 400, height: 340 }, singleton: false, render: (ctx) => <PaintApp {...ctx} /> },
  { id: 'viewer', nameKey: 'viewer', icon: 'viewer', defaultSize: { width: 520, height: 400 }, minSize: { width: 280, height: 220 }, singleton: false, render: (ctx) => <ImageViewerApp {...ctx} /> },
  { id: 'control-panel', nameKey: 'controlPanel', icon: 'control-panel', defaultSize: { width: 960, height: 700 }, minSize: { width: 760, height: 560 }, singleton: true, render: (ctx) => <ControlPanelApp {...ctx} /> },
  { id: 'security-center', nameKey: 'securityCenter', icon: 'security-center', defaultSize: { width: 720, height: 640 }, minSize: { width: 640, height: 500 }, singleton: true, render: (ctx) => <SecurityCenterApp {...ctx} /> },
  { id: 'user-accounts', nameKey: 'userAccounts', icon: 'user-accounts', defaultSize: { width: 800, height: 560 }, minSize: { width: 720, height: 500 }, singleton: true, render: (ctx) => <UserAccountsApp {...ctx} /> },
  { id: 'display', nameKey: 'display', icon: 'control-panel', defaultSize: { width: 448, height: 512 }, minSize: { width: 436, height: 488 }, singleton: true, render: (ctx) => <DisplayApp {...ctx} /> },
  { id: 'datetime', nameKey: 'datetime', icon: 'control-panel', defaultSize: { width: 430, height: 430 }, minSize: { width: 420, height: 410 }, singleton: true, render: (ctx) => <DateTimeApp {...ctx} /> },
  { id: 'taskbar', nameKey: 'taskbar', icon: 'taskbar', defaultSize: { width: 438, height: 478 }, minSize: { width: 426, height: 460 }, singleton: true, render: (ctx) => <TaskbarPropsApp {...ctx} /> },
  { id: 'information', nameKey: 'information', icon: 'information', defaultSize: { width: 460, height: 320 }, minSize: { width: 400, height: 280 }, singleton: true, render: () => <InformationApp /> },
  { id: 'minesweeper', nameKey: 'minesweeper', icon: 'minesweeper', defaultSize: { width: 512, height: 368 }, minSize: { width: 168, height: 248 }, singleton: true, render: (ctx) => <MinesweeperApp {...ctx} /> },
  { id: 'solitaire', nameKey: 'solitaire', icon: 'solitaire', defaultSize: { width: 720, height: 520 }, minSize: { width: 580, height: 420 }, singleton: true, render: (ctx) => <SolitaireApp {...ctx} /> },
  { id: 'freecell', nameKey: 'freecell', icon: 'freecell', defaultSize: { width: 740, height: 540 }, minSize: { width: 640, height: 460 }, singleton: true, render: (ctx) => <FreecellApp {...ctx} /> },
  { id: 'hearts', nameKey: 'hearts', icon: 'hearts', defaultSize: { width: 720, height: 560 }, minSize: { width: 620, height: 480 }, singleton: true, render: (ctx) => <HeartsApp {...ctx} /> },
  { id: 'spider', nameKey: 'spider', icon: 'spider', defaultSize: { width: 820, height: 580 }, minSize: { width: 700, height: 480 }, singleton: true, render: (ctx) => <SpiderApp {...ctx} /> },
  { id: 'pinball', nameKey: 'pinball', icon: 'pinball', defaultSize: { width: 400, height: 720 }, minSize: { width: 380, height: 640 }, singleton: true, render: (ctx) => <PinballApp {...ctx} /> },
  { id: 'messenger', nameKey: 'messenger', icon: 'messenger', defaultSize: { width: 292, height: 520 }, minSize: { width: 240, height: 380 }, singleton: false, render: (ctx) => <MessengerApp {...ctx} /> },
  { id: 'music', nameKey: 'musicApp', icon: 'music', defaultSize: { width: 1024, height: 680 }, minSize: { width: 520, height: 110 }, singleton: true, render: (ctx) => <MusicApp {...ctx} /> },
  { id: 'browser', nameKey: 'browser', icon: 'browser', defaultSize: { width: 860, height: 580 }, minSize: { width: 520, height: 360 }, singleton: false, render: (ctx) => <BrowserApp {...ctx} /> },
  { id: 'live-browser', nameKey: 'liveBrowser', icon: 'live-browser', defaultSize: { width: 920, height: 620 }, minSize: { width: 640, height: 420 }, singleton: false, render: (ctx) => <LiveBrowserApp {...ctx} /> },
  { id: 'player', nameKey: 'player', icon: 'player', defaultSize: { width: 820, height: 580 }, minSize: { width: 640, height: 440 }, singleton: true, render: (ctx) => <PlayerApp {...ctx} /> },
  { id: 'icq', nameKey: 'icq', icon: 'icq', defaultSize: { width: 340, height: 360 }, minSize: { width: 240, height: 280 }, singleton: false, render: (ctx) => <IcqApp {...ctx} /> },
  { id: 'outlook', nameKey: 'outlook', icon: 'outlook', defaultSize: { width: 920, height: 620 }, minSize: { width: 680, height: 440 }, singleton: true, render: () => <OutlookApp /> },
  { id: 'mirc', nameKey: 'mirc', icon: 'mirc', defaultSize: { width: 820, height: 560 }, minSize: { width: 640, height: 420 }, singleton: true, render: (ctx) => <MircApp {...ctx} /> },
  { id: 'emu-library', nameKey: 'emuLibrary', icon: 'emu-library', defaultSize: { width: 900, height: 640 }, minSize: { width: 640, height: 440 }, singleton: true, render: (ctx) => <LibraryApp {...ctx} /> },
  { id: 'emu-player', nameKey: 'emuPlayer', icon: 'emu-player', defaultSize: { width: 860, height: 620 }, minSize: { width: 520, height: 380 }, singleton: false, render: (ctx) => <RetroPlayerApp {...ctx} /> },
  { id: 'flash-player', nameKey: 'flashPlayer', icon: 'flash-player', defaultSize: { width: 520, height: 280 }, minSize: { width: 420, height: 220 }, singleton: false, render: (ctx) => <FlashPlayerApp {...ctx} /> },
  { id: 'file-transfer', nameKey: 'fileTransfer', icon: 'file-transfer', defaultSize: { width: 430, height: 250 }, minSize: { width: 380, height: 220 }, singleton: true, render: (ctx) => <FileTransferApp {...ctx} /> },
  { id: 'download', nameKey: 'download', icon: 'download', defaultSize: { width: 430, height: 292 }, minSize: { width: 392, height: 268 }, singleton: false, render: (ctx) => <DownloadApp {...ctx} /> },
  { id: 'tour', nameKey: 'tour', icon: 'tour', defaultSize: { width: 520, height: 390 }, minSize: { width: 480, height: 340 }, singleton: true, render: (ctx) => <TourApp {...ctx} /> },
  { id: 'winrar', nameKey: 'winrar', icon: 'winrar', defaultSize: { width: 640, height: 440 }, minSize: { width: 480, height: 320 }, singleton: false, render: (ctx) => <WinRarApp {...ctx} /> },
  { id: 'redator', nameKey: 'redator', icon: 'redator', defaultSize: { width: 920, height: 640 }, minSize: { width: 640, height: 420 }, singleton: false, render: (ctx) => <WriterApp {...ctx} /> },
  { id: 'planilha', nameKey: 'planilha', icon: 'planilha', defaultSize: { width: 960, height: 640 }, minSize: { width: 640, height: 420 }, singleton: false, render: (ctx) => <SheetApp {...ctx} /> },
  { id: 'apresentacao', nameKey: 'apresentacao', icon: 'apresentacao', defaultSize: { width: 960, height: 640 }, minSize: { width: 680, height: 440 }, singleton: false, render: (ctx) => <SlidesApp {...ctx} /> },
  { id: 'caderno', nameKey: 'caderno', icon: 'caderno', defaultSize: { width: 880, height: 600 }, minSize: { width: 620, height: 400 }, singleton: false, render: (ctx) => <NotesApp {...ctx} /> },
  { id: 'tabelas', nameKey: 'tabelas', icon: 'tabelas', defaultSize: { width: 900, height: 600 }, minSize: { width: 640, height: 400 }, singleton: false, render: (ctx) => <DatabaseApp {...ctx} /> },
  { id: 'wine', nameKey: 'wine', icon: 'wine', defaultSize: { width: 560, height: 320 }, minSize: { width: 320, height: 180 }, singleton: false, render: (ctx) => <WineApp {...ctx} /> },
]

export function getApp(id: AppId): AppDefinition | undefined {
  return APPS.find((app) => app.id === id)
}

export function installedApps(): AppDefinition[] {
  return APPS.filter((app) => app.id !== 'display' && app.id !== 'datetime' && app.id !== 'taskbar' && app.id !== 'security-center' && app.id !== 'user-accounts' && app.id !== 'download' && app.id !== 'wine')
}
