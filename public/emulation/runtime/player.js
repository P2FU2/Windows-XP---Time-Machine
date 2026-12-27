(function () {
  const statusEl = document.getElementById('status')
  const stage = document.getElementById('stage')
  const loaded = new Set()
  let cleanup = async () => {}

  function setStatus(text, hide) {
    statusEl.textContent = text
    statusEl.classList.toggle('hidden', Boolean(hide))
    parent.postMessage({ source: 'nostalgia-emu', type: 'status', text }, '*')
  }

  function loadScript(src) {
    if (loaded.has(src)) return Promise.resolve()
    return new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = src
      script.onload = () => {
        loaded.add(src)
        resolve()
      }
      script.onerror = () => reject(new Error('Falha ao carregar ' + src))
      document.head.appendChild(script)
    })
  }

  function loadCss(href) {
    if (loaded.has(href)) return Promise.resolve()
    return new Promise((resolve, reject) => {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = href
      link.onload = () => {
        loaded.add(href)
        resolve()
      }
      link.onerror = () => reject(new Error('Falha ao carregar ' + href))
      document.head.appendChild(link)
    })
  }

  function bytesToBase64(bytes) {
    let binary = ''
    const chunk = 0x8000
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk))
    }
    return btoa(binary)
  }

  function base64ToBytes(value) {
    const binary = atob(value)
    const out = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
    return out
  }

  async function readOpfsBlob(blobId) {
    if (!navigator.storage || !navigator.storage.getDirectory) return null
    try {
      const root = await navigator.storage.getDirectory()
      const dir = await root.getDirectoryHandle('emu-files')
      const handle = await dir.getFileHandle(String(blobId).replace(/[^a-zA-Z0-9._-]+/g, '_'))
      return await handle.getFile()
    } catch (err) {
      return null
    }
  }

  async function readUserRecord(blobId) {
    const opfs = await readOpfsBlob(blobId)
    if (opfs) return { blob: opfs }
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('internet-time-machine')
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    const record = await new Promise((resolve, reject) => {
      const tx = db.transaction('blobs', 'readonly')
      const req = tx.objectStore('blobs').get(blobId)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    db.close()
    if (!record) throw new Error('Arquivo do usuário não encontrado')
    return record
  }

  async function readUserBlob(blobId) {
    const record = await readUserRecord(blobId)
    if (record.blob) return new Uint8Array(await record.blob.arrayBuffer())
    if (!record.data) throw new Error('Arquivo do usuário não encontrado')
    const comma = record.data.indexOf(',')
    const raw = comma >= 0 ? record.data.slice(comma + 1) : record.data
    return base64ToBytes(raw)
  }

  async function contentUrl(game) {
    if (game.blobId) {
      const record = await readUserRecord(game.blobId)
      if (record.blob) return URL.createObjectURL(record.blob)
      const bytes = await readUserBlob(game.blobId)
      return URL.createObjectURL(new Blob([bytes]))
    }
    return game.sourceUrl || game.content
  }

  async function bootJsdos(game) {
    setStatus('Carregando JS-DOS...')
    await loadScript('/emulation/engines/jsdos/emulators.js')
    const emulators = window.emulators
    if (!emulators) throw new Error('JS-DOS indisponível')
    emulators.pathPrefix = '/emulation/engines/jsdos/'
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 400
    stage.appendChild(canvas)
    const url = await contentUrl(game)
    const bundle = new Uint8Array(await (await fetch(url)).arrayBuffer())
    const ci = await emulators.dosboxDirect(bundle)
    const ctx = canvas.getContext('2d')
    ci.events().onFrame((rgb, rgba) => {
      if (!ctx) return
      const width = ci.width()
      const height = ci.height()
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
      const image = ctx.createImageData(width, height)
      if (rgba) image.data.set(rgba)
      else if (rgb) {
        for (let i = 0, p = 0; i < rgb.length; i += 3, p += 4) {
          image.data[p] = rgb[i]
          image.data[p + 1] = rgb[i + 1]
          image.data[p + 2] = rgb[i + 2]
          image.data[p + 3] = 255
        }
      }
      ctx.putImageData(image, 0, 0)
    })
    const keyMap = {
      Escape: 256,
      Enter: 257,
      Tab: 258,
      Backspace: 259,
      ' ': 32,
      ArrowRight: 262,
      ArrowLeft: 263,
      ArrowDown: 264,
      ArrowUp: 265,
      Shift: 340,
      Control: 341,
      Alt: 342,
    }
    const onKey = (pressed) => (event) => {
      const mapped = keyMap[event.key]
      const code = mapped || (event.key.length === 1 ? event.key.charCodeAt(0) : 0)
      if (!code) return
      ci.sendKeyEvent(code, pressed)
      event.preventDefault()
    }
    const down = onKey(true)
    const up = onKey(false)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    canvas.addEventListener('mousemove', (event) => {
      const point = containedCanvasPoint(canvas, event.clientX, event.clientY)
      ci.sendMouseMotion(point.x, point.y)
    })
    canvas.addEventListener('mousedown', () => ci.sendMouseButton(0, true))
    canvas.addEventListener('mouseup', () => ci.sendMouseButton(0, false))
    canvas.tabIndex = 0
    canvas.focus()
    cleanup = async () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      try {
        const saved = await ci.persist()
        if (saved) {
          const encoded = bytesToBase64(saved)
          await writeSave(game.id, encoded)
          parent.postMessage({ source: 'nostalgia-emu', type: 'save', gameId: game.id, data: encoded }, '*')
        }
      } catch (err) {
        /* persist optional */
      }
      await ci.exit()
    }
    if (game.saveData) {
      try {
        await ci.fsWriteFile('.jsdos/save.bin', base64ToBytes(game.saveData))
      } catch (err) {
        /* first run */
      }
    }
  }

  async function bootEmulatorJs(game) {
    setStatus('Carregando EmulatorJS...')
    await loadCss('/emulation/engines/emulatorjs/emulator.min.css')
    const box = document.createElement('div')
    box.id = 'game'
    stage.appendChild(box)
    const url = await contentUrl(game)
    window.EJS_player = '#game'
    window.EJS_core = game.core || game.system || 'nes'
    window.EJS_gameUrl = url
    window.EJS_pathtodata = '/emulation/engines/emulatorjs/'
    window.EJS_gameName = game.title
    window.EJS_startOnLoaded = true
    window.EJS_threads = false
    window.EJS_language = 'pt-BR'
    window.EJS_disableDatabases = false
    await loadScript('/emulation/engines/emulatorjs/loader.js')
    cleanup = async () => {
      try {
        const emu = window.EJS_emulator
        if (emu && emu.gameManager && emu.gameManager.getState) {
          const state = emu.gameManager.getState()
          if (state) {
            const encoded = bytesToBase64(state)
            await writeSave(game.id, encoded)
            parent.postMessage({ source: 'nostalgia-emu', type: 'save', gameId: game.id, data: encoded }, '*')
          }
        }
      } catch (err) {
        /* save optional */
      }
      if (window.EJS_emulator && window.EJS_emulator.callEvent) {
        try { window.EJS_emulator.callEvent('exit') } catch (err) { /* ignore */ }
      }
    }
  }

  async function bootRuffle(game) {
    setStatus('Carregando Ruffle...')
    window.RufflePlayer = window.RufflePlayer || {}
    window.RufflePlayer.config = {
      publicPath: '/emulation/engines/ruffle/',
      autoplay: 'on',
      unmuteOverlay: 'hidden',
      letterbox: 'on',
    }
    await loadScript('/emulation/engines/ruffle/ruffle.js')
    const ruffle = window.RufflePlayer.newest()
    const player = ruffle.createPlayer()
    player.style.width = '100%'
    player.style.height = '100%'
    stage.appendChild(player)
    const url = await contentUrl(game)
    await player.load(url)
    cleanup = async () => {
      if (player.remove) player.remove()
    }
  }

  async function readSystemDiskUrl() {
    try {
      const db = await new Promise((resolve, reject) => {
        const req = indexedDB.open('internet-time-machine')
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      })
      const record = await new Promise((resolve) => {
        if (![...db.objectStoreNames].includes('blobs')) {
          resolve(null)
          return
        }
        const tx = db.transaction('blobs', 'readonly')
        const req = tx.objectStore('blobs').get('emu-system-disk-blob')
        req.onsuccess = () => resolve(req.result || null)
        req.onerror = () => resolve(null)
      })
      db.close()
      const opfs = await readOpfsBlob('emu-system-disk-blob')
      if (opfs) return URL.createObjectURL(opfs)
      if (!record) return null
      if (record.blob) return URL.createObjectURL(record.blob)
      if (!record.data) return null
      const comma = record.data.indexOf(',')
      const raw = comma >= 0 ? record.data.slice(comma + 1) : record.data
      return URL.createObjectURL(new Blob([base64ToBytes(raw)]))
    } catch (err) {
      return null
    }
  }

  function containedCanvasPoint(canvas, clientX, clientY) {
    const rect = canvas.getBoundingClientRect()
    const srcW = canvas.width || 1
    const srcH = canvas.height || 1
    const scale = Math.min(rect.width / srcW, rect.height / srcH) || 1
    const drawW = srcW * scale
    const drawH = srcH * scale
    const left = rect.left + (rect.width - drawW) / 2
    const top = rect.top + (rect.height - drawH) / 2
    return {
      x: Math.min(1, Math.max(0, (clientX - left) / drawW)),
      y: Math.min(1, Math.max(0, (clientY - top) / drawH)),
    }
  }

  function reactOsDisk() {
    return {
      url: '/emulation/os/reactos/.img',
      size: 734003200,
      async: true,
      fixed_chunk_size: 1024 * 1024,
      use_parts: true,
    }
  }

  function fitV86Screen(emulator, screen) {
    const canvas = screen.querySelector('canvas')
    const text = screen.querySelector('div')
    const graphical = canvas && canvas.style.display !== 'none' && canvas.width > 0 && canvas.height > 0
    const srcW = graphical ? canvas.width : Math.max(1, text ? text.scrollWidth : 720)
    const srcH = graphical ? canvas.height : Math.max(1, text ? text.scrollHeight : 400)
    const availW = Math.max(1, stage.clientWidth)
    const availH = Math.max(1, stage.clientHeight)
    const scale = Math.min(availW / srcW, availH / srcH)
    emulator.screen_set_scale(scale, scale)
    const visible = graphical ? canvas : text
    if (!visible) return
    const width = visible.offsetWidth
    const height = visible.offsetHeight
    if (width > 0 && height > 0) {
      screen.style.width = width + 'px'
      screen.style.height = height + 'px'
    }
  }

  function guestPoint(screen, clientX, clientY) {
    const canvas = screen.querySelector('canvas')
    const visible = canvas && canvas.style.display !== 'none' ? canvas : screen
    const rect = visible.getBoundingClientRect()
    const width = (canvas && canvas.width) || rect.width || 1
    const height = (canvas && canvas.height) || rect.height || 1
    return {
      x: Math.min(width - 1, Math.max(0, ((clientX - rect.left) / (rect.width || 1)) * width)),
      y: Math.min(height - 1, Math.max(0, ((clientY - rect.top) / (rect.height || 1)) * height)),
      width,
      height,
    }
  }

  function sendMouseDelta(emulator, dx, dy) {
    let leftX = dx
    let leftY = dy
    while (leftX || leftY) {
      const stepX = Math.max(-120, Math.min(120, leftX))
      const stepY = Math.max(-120, Math.min(120, leftY))
      emulator.bus.send('mouse-delta', [stepX, -stepY])
      leftX -= stepX
      leftY -= stepY
    }
  }

  function bindV86Pointer(emulator, screen) {
    let absoluteMouse = false
    let guestX = 0
    let guestY = 0
    let calibrated = false
    const buttons = [false, false, false]
    const refit = () => fitV86Screen(emulator, screen)
    const onResize = () => refit()
    const inside = (event) => {
      const node = event.target
      return Boolean(node && (node === screen || screen.contains(node)))
    }
    const syncToPointer = (event) => {
      const point = guestPoint(screen, event.clientX, event.clientY)
      if (!calibrated) {
        sendMouseDelta(emulator, -point.width - 80, -point.height - 80)
        guestX = 0
        guestY = 0
        calibrated = true
      }
      const dx = Math.round(point.x - guestX)
      const dy = Math.round(point.y - guestY)
      if (dx || dy) {
        sendMouseDelta(emulator, dx, dy)
        guestX += dx
        guestY += dy
      }
    }
    const onMove = (event) => {
      if (absoluteMouse || document.pointerLockElement || !inside(event)) return
      event.stopImmediatePropagation()
      syncToPointer(event)
    }
    const onButton = (event, pressed) => {
      if (absoluteMouse || document.pointerLockElement || !inside(event)) return
      event.stopImmediatePropagation()
      event.preventDefault()
      screen.focus()
      syncToPointer(event)
      if (event.button === 0) buttons[0] = pressed
      if (event.button === 1) buttons[1] = pressed
      if (event.button === 2) buttons[2] = pressed
      emulator.bus.send('mouse-click', [buttons[0], buttons[1], buttons[2]])
    }
    const onDown = (event) => onButton(event, true)
    const onUp = (event) => onButton(event, false)
    const onWheel = (event) => {
      if (absoluteMouse || document.pointerLockElement || !inside(event)) return
      event.stopImmediatePropagation()
      event.preventDefault()
      const direction = event.deltaY > 0 ? -1 : 1
      emulator.bus.send('mouse-wheel', [direction, 0])
    }
    emulator.add_listener('screen-set-size', () => {
      calibrated = false
      refit()
    })
    emulator.add_listener('vmware-absolute-mouse', (enabled) => {
      absoluteMouse = Boolean(enabled)
      calibrated = false
    })
    window.addEventListener('resize', onResize)
    window.addEventListener('mousemove', onMove, true)
    window.addEventListener('mousedown', onDown, true)
    window.addEventListener('mouseup', onUp, true)
    window.addEventListener('wheel', onWheel, { capture: true, passive: false })
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(onResize) : null
    if (observer) observer.observe(stage)
    emulator.add_listener('emulator-ready', () => {
      refit()
      screen.focus()
    })
    refit()
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('mousemove', onMove, true)
      window.removeEventListener('mousedown', onDown, true)
      window.removeEventListener('mouseup', onUp, true)
      window.removeEventListener('wheel', onWheel, true)
      if (observer) observer.disconnect()
      if (document.pointerLockElement) document.exitPointerLock()
    }
  }

  async function bootV86(game) {
    setStatus('Carregando v86...')
    await loadScript('/emulation/engines/v86/libv86.js')
    const screen = document.createElement('div')
    screen.className = 'v86-screen'
    const text = document.createElement('div')
    text.style.cssText = 'white-space:pre;font:14px monospace;line-height:14px'
    const canvas = document.createElement('canvas')
    canvas.style.display = 'none'
    screen.appendChild(text)
    screen.appendChild(canvas)
    stage.appendChild(screen)
    const V86 = window.V86
    if (!V86) throw new Error('v86 indisponível')
    const format = String(game.format || '').replace(/^zip-/, '')
    const reactOsOnly = format === 'reactos' || game.id === 'reactos'
    const windowsDisc = (format === 'iso' || format === 'mdx') && Boolean(game.windowsInstaller)
    const systemUrl = format === 'iso' || format === 'mdx' ? await readSystemDiskUrl() : null
    if (windowsDisc && !systemUrl) {
      screen.remove()
      const box = document.createElement('div')
      box.className = 'disc-message'
      const title = document.createElement('strong')
      title.textContent = 'Este CD é um programa Windows'
      const detail = document.createElement('p')
      detail.textContent = 'O disco abre SETUP.EXE e guarda o jogo em SETUP.DAT. Ele não inicia sozinho como uma página. Este atalho não abre o ReactOS. Para executar o programa, anexe na biblioteca um disco Windows que você possui.'
      box.appendChild(title)
      box.appendChild(detail)
      stage.appendChild(box)
      setStatus('Este CD precisa de um disco Windows')
      return false
    }
    const url = reactOsOnly ? '' : await contentUrl(game)
    const imageBuffer = reactOsOnly ? null : await (await fetch(url)).arrayBuffer()
    const systemBuffer = systemUrl ? await (await fetch(systemUrl)).arrayBuffer() : null
    const reactOsGuest = reactOsOnly
    const v86opts = {
      wasm_path: '/emulation/engines/v86/v86.wasm',
      screen_container: screen,
      bios: { url: '/emulation/engines/v86/seabios.bin' },
      vga_bios: { url: '/emulation/engines/v86/vgabios.bin' },
      autostart: true,
      memory_size: (reactOsGuest ? 512 : systemUrl ? 128 : format === 'iso' || format === 'mdx' ? 64 : 32) * 1024 * 1024,
      vga_memory_size: 8 * 1024 * 1024,
    }
    if (reactOsOnly) {
      setStatus('Iniciando o ReactOS...')
      v86opts.acpi = true
      v86opts.mac_address_translation = true
      v86opts.net_device_type = 'virtio'
      v86opts.hda = reactOsDisk()
      v86opts.boot_order = 0x132
    } else if (format === 'iso' || format === 'mdx') {
      v86opts.cdrom = { buffer: imageBuffer }
      if (systemBuffer) {
        v86opts.hda = { buffer: systemBuffer }
        v86opts.boot_order = 0x132
      } else {
        v86opts.boot_order = 0x213
      }
    } else {
      v86opts.fda = { buffer: imageBuffer }
    }
    const emulator = new V86(v86opts)
    screen.tabIndex = 0
    canvas.tabIndex = 0
    const unbindPointer = bindV86Pointer(emulator, screen)
    if (reactOsGuest) {
      setStatus('Iniciando o ReactOS. Clique na tela para o cursor acompanhar o mouse.')
      emulator.add_listener('emulator-ready', () => {
        screen.focus()
        canvas.focus()
      })
    } else if (game.saveData) {
      emulator.add_listener('emulator-ready', async () => {
        try {
          await emulator.restore_state(base64ToBytes(game.saveData).buffer)
        } catch (err) {
          /* incompatible save */
        }
      })
    }
    cleanup = async () => {
      unbindPointer()
      if (!reactOsGuest) {
        try {
          const state = await emulator.save_state()
          const encoded = bytesToBase64(new Uint8Array(state))
          await writeSave(game.id, encoded)
          parent.postMessage({ source: 'nostalgia-emu', type: 'save', gameId: game.id, data: encoded }, '*')
        } catch (err) {
          /* save optional */
        }
      }
      emulator.stop()
      emulator.destroy()
    }
    return true
  }

  function openExternal(url) {
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  async function bootFrame(game) {
    const url = await contentUrl(game)
    if (game.launchMode === 'external') {
      const box = document.createElement('div')
      box.className = 'launch-fallback'
      box.innerHTML = '<p>Este endereço abre em janela externa.</p>'
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = 'Abrir em janela externa'
      button.onclick = () => openExternal(url)
      box.appendChild(button)
      stage.appendChild(box)
      openExternal(url)
      return
    }
    setStatus(game.engine === 'stream' ? 'Preparando streaming...' : 'Abrindo conteúdo...')
    const frame = document.createElement('iframe')
    frame.src = url
    frame.allow = 'autoplay; fullscreen; gamepad; keyboard-map'
    frame.sandbox = 'allow-scripts allow-same-origin allow-pointer-lock allow-forms'
    const fallback = document.createElement('div')
    fallback.className = 'launch-fallback hidden'
    fallback.innerHTML = '<p>A incorporação pode ter sido bloqueada pelo site de origem.</p>'
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = 'Abrir em janela externa'
    button.onclick = () => openExternal(url)
    fallback.appendChild(button)
    frame.addEventListener('error', () => fallback.classList.remove('hidden'))
    stage.appendChild(frame)
    stage.appendChild(fallback)
    if (/^https?:/i.test(url)) {
      window.setTimeout(() => {
        try {
          const doc = frame.contentDocument
          if (!doc || !doc.body || !doc.body.childNodes.length) fallback.classList.remove('hidden')
        } catch (err) {
          fallback.classList.remove('hidden')
        }
      }, 2500)
    }
    cleanup = async () => {
      frame.src = 'about:blank'
      frame.remove()
      fallback.remove()
    }
  }

  async function readSave(gameId) {
    try {
      const db = await new Promise((resolve, reject) => {
        const req = indexedDB.open('internet-time-machine')
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      })
      const value = await new Promise((resolve) => {
        if (![...db.objectStoreNames].includes('kv')) {
          resolve(null)
          return
        }
        const tx = db.transaction('kv', 'readonly')
        const req = tx.objectStore('kv').get('emu-save:' + gameId)
        req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null)
        req.onerror = () => resolve(null)
      })
      db.close()
      return value
    } catch (err) {
      return null
    }
  }

  async function writeSave(gameId, data) {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('internet-time-machine')
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    await new Promise((resolve, reject) => {
      const tx = db.transaction('kv', 'readwrite')
      tx.objectStore('kv').put(data, 'emu-save:' + gameId)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()
  }

  async function bootPort(game) {
    const frame = document.createElement('iframe')
    frame.src = '/emulation/runtime/port.html?engine=' + encodeURIComponent(game.engine) + '&id=' + encodeURIComponent(game.id) + '&title=' + encodeURIComponent(game.title)
    frame.allow = 'autoplay; fullscreen; gamepad; keyboard-map'
    frame.sandbox = 'allow-scripts allow-same-origin allow-pointer-lock allow-forms allow-fullscreen'
    stage.appendChild(frame)
    cleanup = async () => {
      frame.src = 'about:blank'
      frame.remove()
    }
  }

  async function boot(game) {
    if (game.saves && !game.saveData) game.saveData = await readSave(game.id)
    stage.innerHTML = ''
    document.title = game.title
    try {
      if (game.requiresGameFiles && !game.blobId) {
        throw new Error('Anexe os arquivos da sua cópia deste jogo.')
      }
      if (game.requiresAuthorizedUrl && !game.sourceUrl && !/^https?:/i.test(game.content || '')) {
        throw new Error('Cadastre uma URL autorizada para este serviço.')
      }
      if (game.playable === false) {
        throw new Error(game.limitations || 'Este formato ainda não pode ser executado neste motor')
      }
      if (game.engine === 'jsdos') await bootJsdos(game)
      else if (game.engine === 'emulatorjs') await bootEmulatorJs(game)
      else if (game.engine === 'ruffle') await bootRuffle(game)
      else if (game.engine === 'v86') {
        const started = await bootV86(game)
        if (started === false) return
      } else if (game.engine === 'wc3-wasm' || game.engine === 'webxash' || game.engine === 'diabloweb' || game.engine === 'openlara' || game.engine === 'most-wanted') {
        await bootPort(game)
      } else await bootFrame(game)
      setStatus(game.title, true)
      parent.postMessage({ source: 'nostalgia-emu', type: 'ready', gameId: game.id, engine: game.engine }, '*')
    } catch (err) {
      setStatus(err && err.message ? err.message : 'Falha ao iniciar o jogo')
      parent.postMessage({ source: 'nostalgia-emu', type: 'error', message: String(err) }, '*')
    }
  }

  async function resolveGame() {
    const params = new URLSearchParams(location.search)
    const id = params.get('id')
    if (!id) return null
    const catalog = await (await fetch('/emulation/catalog.json')).json()
    const found = (catalog.games || []).find((item) => item.id === id)
    if (found) {
      const base = (catalog.storage && catalog.storage.baseUrl) || '/emulation/content'
      if (found.content && !/^(https?:|blob:|data:|\/)/i.test(found.content)) {
        found.content = base.replace(/\/$/, '') + '/' + found.content.replace(/^\.\//, '')
      }
      const dbSlots = await new Promise((resolve, reject) => {
        const req = indexedDB.open('internet-time-machine')
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      })
      const slots = await new Promise((resolve) => {
        if (![...dbSlots.objectStoreNames].includes('kv')) {
          resolve({})
          return
        }
        const tx = dbSlots.transaction('kv', 'readonly')
        const req = tx.objectStore('kv').get('emu-catalog-slots')
        req.onsuccess = () => resolve(req.result || {})
        req.onerror = () => resolve({})
      })
      dbSlots.close()
      const slot = slots[id]
      if (slot) {
        if (slot.blobId) found.blobId = slot.blobId
        if (slot.format) found.format = slot.format
        if (slot.sourceUrl) {
          found.sourceUrl = slot.sourceUrl
          found.content = slot.sourceUrl
        }
        if (slot.launchMode) found.launchMode = slot.launchMode
        found.playable = true
        found.attached = true
      } else if (found.requiresGameFiles || found.requiresAuthorizedUrl) {
        found.playable = false
      }
      return found
    }
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('internet-time-machine')
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    const userGames = await new Promise((resolve) => {
      if (![...db.objectStoreNames].includes('kv')) {
        resolve([])
        return
      }
      const tx = db.transaction('kv', 'readonly')
      const req = tx.objectStore('kv').get('emu-user-games')
      req.onsuccess = () => resolve(req.result || [])
      req.onerror = () => resolve([])
    })
    db.close()
    return (userGames || []).find((item) => item.id === id) || null
  }

  window.addEventListener('message', (event) => {
    const data = event.data || {}
    if (data.source !== 'nostalgia-emu-host') return
    if (data.type === 'boot' && data.game) void boot(data.game)
    if (data.type === 'keydown' || data.type === 'keyup') {
      const event = new KeyboardEvent(data.type, {
        key: data.key,
        code: data.code,
        bubbles: true,
        cancelable: true,
        shiftKey: Boolean(data.shiftKey),
        ctrlKey: Boolean(data.ctrlKey),
        altKey: Boolean(data.altKey),
      })
      Object.defineProperty(event, 'keyCode', { get: () => data.keyCode || 0 })
      Object.defineProperty(event, 'which', { get: () => data.keyCode || 0 })
      window.dispatchEvent(event)
    }
    if (data.type === 'fullscreen') {
      const node = document.documentElement
      if (node.requestFullscreen) void node.requestFullscreen()
    }
    if (data.type === 'pause' || data.type === 'resume') {
      parent.postMessage({ source: 'nostalgia-emu', type: 'status', text: data.type === 'pause' ? 'Pausado' : 'Em execução' }, '*')
    }
    if (data.type === 'destroy') void shutdown()
  })

  async function shutdown() {
    try {
      await cleanup()
    } catch (err) {
      /* ignore */
    }
    cleanup = async () => {}
    stage.innerHTML = ''
    loaded.clear()
  }

  window.addEventListener('pagehide', () => {
    void shutdown()
  })

  window.addEventListener('gamepadconnected', () => {
    setStatus('Gamepad conectado', true)
  })

  resolveGame()
    .then((game) => {
      if (game) return boot(game)
      setStatus('Aguardando o jogo...')
      parent.postMessage({ source: 'nostalgia-emu', type: 'awaiting' }, '*')
    })
    .catch((err) => setStatus(String(err)))
})()
