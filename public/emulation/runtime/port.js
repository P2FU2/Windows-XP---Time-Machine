const params = new URLSearchParams(location.search)
const engine = params.get('engine') || ''
const gameId = params.get('id') || ''
const title = params.get('title') || 'Porte WASM'
const statusEl = document.getElementById('status')
const titleEl = document.getElementById('title')
const panel = document.getElementById('panel')
const canvas = document.getElementById('canvas')
titleEl.textContent = title

function setStatus(text) {
  statusEl.textContent = text
  parent.postMessage({ source: 'nostalgia-emu', type: 'status', text }, '*')
}

async function readSlotBlob(id) {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open('internet-time-machine')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  const slots = await new Promise((resolve) => {
    if (![...db.objectStoreNames].includes('kv')) {
      resolve({})
      return
    }
    const tx = db.transaction('kv', 'readonly')
    const req = tx.objectStore('kv').get('emu-catalog-slots')
    req.onsuccess = () => resolve(req.result || {})
    req.onerror = () => resolve({})
  })
  db.close()
  const slot = slots[id]
  if (!slot || !slot.blobId) return null
  if (navigator.storage && navigator.storage.getDirectory) {
    try {
      const root = await navigator.storage.getDirectory()
      const dir = await root.getDirectoryHandle('emu-files')
      const handle = await dir.getFileHandle(String(slot.blobId).replace(/[^a-zA-Z0-9._-]+/g, '_'))
      return await handle.getFile()
    } catch (err) {
      /* IndexedDB fallback */
    }
  }
  const db2 = await new Promise((resolve, reject) => {
    const req = indexedDB.open('internet-time-machine')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  const record = await new Promise((resolve) => {
    const tx = db2.transaction('blobs', 'readonly')
    const req = tx.objectStore('blobs').get(slot.blobId)
    req.onsuccess = () => resolve(req.result || null)
    req.onerror = () => resolve(null)
  })
  db2.close()
  return record && record.blob ? record.blob : null
}

async function hosted(path) {
  try {
    const response = await fetch(path, { method: 'HEAD' })
    return response.ok
  } catch (err) {
    return false
  }
}

async function bootWc3() {
  const ok = await hosted('/emulation/engines/wc3-wasm/openwarcraft3.wasm')
  if (!ok) throw new Error('O motor wc3-wasm não está hospedado neste computador.')
  const blob = await readSlotBlob(gameId)
  if (!blob) throw new Error('Anexe o espelho de dados extraído da sua instalação de Warcraft III.')
  setStatus('Motor wc3-wasm hospedado. O cliente busca gamedata/ a partir dos arquivos anexados; extraia a instalação antes de jogar.')
  const frame = document.createElement('iframe')
  frame.src = '/emulation/engines/wc3-wasm/index.html'
  frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;background:#000'
  frame.allow = 'autoplay; fullscreen; gamepad'
  document.body.appendChild(frame)
  panel.hidden = true
}

async function bootXash() {
  const ok = await hosted('/emulation/engines/webxash/xash.wasm')
  if (!ok) throw new Error('O motor Xash3D não está hospedado neste computador.')
  const blob = await readSlotBlob(gameId)
  if (!blob) throw new Error('Anexe a pasta valve ou cstrike da sua instalação.')
  panel.hidden = true
  canvas.hidden = false
  setStatus('Carregando Xash3D...')
  const module = await import('/emulation/engines/webxash/index.js')
  const Xash3D = module.Xash3D
  if (!Xash3D) throw new Error('Xash3D indisponível')
  const gameDir = /counter|cstrike|cs/i.test(title) ? 'cstrike' : 'valve'
  const engine = new Xash3D({
    canvas,
    arguments: ['-game', gameDir],
    libraries: {
      filesystem: '/emulation/engines/webxash/filesystem_stdio.wasm',
      menu: '/emulation/engines/webxash/libmenu.wasm',
      xash: '/emulation/engines/webxash/xash.wasm',
      render: {
        gles3compat: '/emulation/engines/webxash/libref_webgl2.wasm',
        soft: '/emulation/engines/webxash/libref_soft.wasm',
      },
    },
  })
  await engine.init()
  engine.main()
  setStatus('Xash3D em execução. Os dados do jogo precisam estar no sistema de arquivos do motor.')
}

async function bootMissing(name, detail) {
  const blob = await readSlotBlob(gameId)
  if (!blob) throw new Error('Anexe os arquivos da sua cópia deste jogo.')
  throw new Error(detail || (name + ' ainda não está hospedado. Os arquivos ficaram guardados; use streaming com uma URL autorizada se o host existir.'))
}

async function boot() {
  try {
    if (engine === 'wc3-wasm') await bootWc3()
    else if (engine === 'webxash') await bootXash()
    else if (engine === 'diabloweb') await bootMissing('DiabloWeb', 'DiabloWeb não foi redistribuído porque o frontend não publica licença. Os arquivos MPQ ficaram guardados.')
    else if (engine === 'openlara') await bootMissing('OpenLara', 'O build web do OpenLara inclui dados do Tomb Raider e não foi incorporado. Anexe os níveis da sua cópia e use um motor hospedado quando estiver disponível.')
    else if (engine === 'most-wanted') await bootMissing('Most Wanted Recomp', 'O recompilador experimental não está hospedado. Os arquivos da sua cópia ficaram guardados; o fallback é streaming.')
    else throw new Error('Motor de porte desconhecido')
    parent.postMessage({ source: 'nostalgia-emu', type: 'ready', gameId, engine }, '*')
  } catch (err) {
    setStatus(err && err.message ? err.message : 'Falha no porte')
    parent.postMessage({ source: 'nostalgia-emu', type: 'error', message: String(err && err.message ? err.message : err) }, '*')
  }
}

void boot()
