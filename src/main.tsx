import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import 'xp.css/dist/XP.css'
import './os/theme/era.css'
import './os/theme/xp-bridge.css'
import App from './App.tsx'

function blockNativeMenu(event: Event) {
  event.preventDefault()
}

function shieldDocument(doc: Document | null | undefined) {
  if (!doc || doc.documentElement.dataset.itmMenuShield === '1') return
  doc.documentElement.dataset.itmMenuShield = '1'
  doc.addEventListener('contextmenu', blockNativeMenu, true)
}

function shieldFrame(frame: HTMLIFrameElement) {
  try {
    shieldDocument(frame.contentDocument)
  } catch {
    /* iframe de outra origem */
  }
}

function shieldFrames(root: ParentNode = document) {
  root.querySelectorAll('iframe').forEach((node) => {
    const frame = node as HTMLIFrameElement
    shieldFrame(frame)
    frame.addEventListener('load', () => shieldFrame(frame))
  })
}

shieldDocument(document)
window.addEventListener('DOMContentLoaded', () => shieldFrames())
new MutationObserver((records) => {
  for (const record of records) {
    record.addedNodes.forEach((node) => {
      if (!(node instanceof HTMLElement)) return
      if (node instanceof HTMLIFrameElement) {
        shieldFrame(node)
        node.addEventListener('load', () => shieldFrame(node))
      } else {
        shieldFrames(node)
      }
    })
  }
}).observe(document.documentElement, { childList: true, subtree: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
