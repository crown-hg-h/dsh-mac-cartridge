/**
 * DSH Mac Cartridge — client half.
 *
 * One left-sidebar entry ("卡带"). Its main panel is a handheld:
 *   [ center: Android-style home screen, or the inserted app | right: bound conversation ]
 * The center slot is an empty placeholder while an app is inserted; the host's native
 * helper glues the real macOS app window over it.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-mac-cartridge',
  factory(require) {
    const React = require('react')
    const { useEffect, useMemo, useRef, useState } = React
    const h = React.createElement

    const NS = 'cartridge'
    const PANEL_ID = 'cartridge'
    const chatSize = { narrowShare: 0.48, preferredShare: 0.28, minimumRem: 17, maximumRem: 28.75 }
    const zh = {
      panel: '卡带',
      home: '主屏',
      backHome: '返回桌面',
      openNative: '操作应用',
      allApps: '所有应用',
      search: '搜索应用',
      emptyHome: '主屏还没有应用。打开「所有应用」，点一个应用就会插入卡带槽并固定到主屏。',
      remove: '从主屏移除',
      removeConfirm: '从主屏移除「{name}」？',
      connected: '已连接',
      slotHint: '正在把应用插入卡带槽…',
      slotAccessibility: '在「系统设置 → 隐私与安全性 → 辅助功能」中开启 DeepSeek Harness，才能在中间摆放应用窗口。',
      slotScreenRecording: '在「系统设置 → 隐私与安全性 → 屏幕与系统音频录制」中开启 DeepSeek Harness，才能在聊天时显示应用画面。',
      requestPermission: '请求权限',
      waitForPermission: '等待系统授权…',
      permissionRequestFailed: '请在系统设置中手动开启对应权限。',
      slotTooSmall: '当前屏幕放不下应用的最小窗口及右侧对话。可把 DSH 移到更大的屏幕。',
      slotLaunchFailed: '无法打开此应用。请确认 Mac 上还安装着它。',
      slotWaitingForWindow: '等待应用打开窗口…',
      slotFitting: '正在调整窗口大小…',
      slotWaitingForFrame: '正在等待应用画面…',
      slotReady: '应用窗口已连接。',
      slotUnavailable: '卡带连接暂不可用，正在重试…',
      loadingConversation: '正在打开这个应用的对话…',
      conversationFailed: '无法打开这个应用的对话。',
      retry: '重试',
      background: '后台',
      foreground: '你正在操作',
      homeChatTitle: 'DSH',
      homeChatHint: '在中间选择一个应用。插入后，这里就是和它绑定的对话：DSH 能看到应用当前的界面，并替你操作它。',
      loading: '正在读取应用…',
    }
    const en = {
      panel: 'Cartridge',
      home: 'Home',
      backHome: 'Back to desktop',
      openNative: 'Control the app',
      allApps: 'All apps',
      search: 'Search apps',
      emptyHome: 'No apps on the home screen yet. Open All apps and pick one to insert and pin it.',
      remove: 'Remove from home',
      removeConfirm: 'Remove “{name}” from the home screen?',
      connected: 'Connected',
      slotHint: 'Inserting the app into the cartridge slot…',
      slotAccessibility: 'Enable DeepSeek Harness under System Settings → Privacy & Security → Accessibility to place the window here.',
      slotScreenRecording: 'Enable DeepSeek Harness under System Settings → Privacy & Security → Screen & System Audio Recording to show the app while chatting.',
      requestPermission: 'Request permission',
      waitForPermission: 'Waiting for macOS…',
      permissionRequestFailed: 'Enable the permission manually in System Settings.',
      slotTooSmall: 'This display is too small for the app and its chat. Move DSH to a larger display.',
      slotLaunchFailed: 'Could not open this app. Check that it is still installed.',
      slotWaitingForWindow: 'Waiting for the app window…',
      slotFitting: 'Resizing the windows…',
      slotWaitingForFrame: 'Waiting for the app preview…',
      slotReady: 'App window connected.',
      slotUnavailable: 'Cartridge connection unavailable. Retrying…',
      loadingConversation: 'Opening this app’s conversation…',
      conversationFailed: 'Could not open this app’s conversation.',
      retry: 'Retry',
      background: 'Background',
      foreground: 'You are using it',
      homeChatTitle: 'DSH',
      homeChatHint: 'Pick an app in the middle. Once inserted, this is its bound conversation: DSH sees the app and operates it for you.',
      loading: 'Loading apps…',
    }

    const CSS = `
.cart-root{
  --cart-base:var(--dsw-alias-bg-base,Canvas);
  --cart-text:var(--dsw-alias-label-primary,CanvasText);
  --cart-muted:var(--dsw-alias-label-secondary,CanvasText);
  --cart-line:var(--dsw-alias-border-l2,color-mix(in srgb,var(--cart-text) 18%,transparent));
  --cart-hover:var(--dsw-alias-interactive-bg-hover,color-mix(in srgb,var(--cart-text) 9%,transparent));
  display:flex;height:100%;min-height:0;background:var(--cart-base);color:var(--cart-text)
}
.cart-center{position:relative;flex:1 1 auto;min-width:0;min-height:0;display:flex;flex-direction:column}
.cart-toolbar{position:relative;display:flex;align-items:center;flex:none;min-height:48px;padding-inline:14px;border-block-end:1px solid var(--cart-line);user-select:none;-webkit-app-region:drag;app-region:drag}
.cart-toolbar::after{content:'';position:absolute;inset-inline-start:calc(50% - 16px);inline-size:32px;block-size:3px;border-radius:2px;background:color-mix(in srgb,var(--cart-muted) 72%,transparent);pointer-events:none}
.cart-toolbar .cart-btn{display:inline-flex;align-items:center;gap:8px;min-block-size:32px;-webkit-app-region:no-drag;app-region:no-drag}
.cart-slot{position:relative;flex:1;min-width:0;display:flex;align-items:center;justify-content:center;
  background:repeating-linear-gradient(135deg,transparent 0 10px,color-mix(in srgb,var(--cart-line) 45%,transparent) 10px 11px)}
.cart-preview{position:absolute;inset:0;inline-size:100%;block-size:100%;display:block;padding:0;border:0;background:var(--cart-base);cursor:pointer}
.cart-preview[hidden]{display:none}
.cart-preview:focus-within{outline:2px solid var(--dsw-alias-state-business-primary,Highlight);outline-offset:-3px}
.cart-preview canvas{display:block;inline-size:100%;block-size:100%;object-fit:fill;overscroll-behavior:contain}
.cart-preview textarea{position:absolute;inset:50% auto auto 50%;width:1px;height:1px;opacity:0;pointer-events:none}
.cart-slot-hint{display:flex;flex-direction:column;align-items:center;gap:10px;color:var(--cart-muted);font-size:12.5px;text-align:center;max-width:320px;padding:16px}
.cart-slot-hint img{width:64px;height:64px}
.cart-slot-hint b{color:var(--cart-text);font-size:15px;font-weight:620}

/* Android-style home screen */
.cart-home{position:relative;flex:1;min-width:0;display:flex;flex-direction:column;overflow:hidden;color:#fff;
  background:radial-gradient(120% 80% at 15% 0%,#3b6e8f 0%,transparent 60%),radial-gradient(90% 70% at 100% 100%,#5b3f86 0%,transparent 60%),linear-gradient(160deg,#1d2b3a,#141a26)}
.cart-clock{padding:44px 40px 8px;display:flex;flex-direction:column;gap:2px}
.cart-clock b{font-size:56px;font-weight:300;letter-spacing:-.02em;line-height:1}
.cart-clock span{font-size:14px;opacity:.8}
.cart-grid{flex:1;min-height:0;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,96px),1fr));align-content:start;gap:22px 8px;padding:28px 32px}
.cart-app{display:flex;flex-direction:column;align-items:center;gap:8px;padding:8px 4px;border:0;border-radius:16px;background:transparent;color:inherit;font:inherit;cursor:pointer;transition:background .15s,transform .15s}
.cart-app:hover{background:rgba(255,255,255,.08)}
.cart-app:active{transform:scale(.94)}
.cart-app img{width:60px;height:60px;filter:drop-shadow(0 4px 10px rgba(0,0,0,.35))}
.cart-app span{max-width:100%;font-size:12.5px;line-height:1.25;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-shadow:0 1px 2px rgba(0,0,0,.5)}
.cart-empty{grid-column:1/-1;max-width:420px;margin:24px auto;opacity:.85;font-size:13px;text-align:center;line-height:1.6}
.cart-dock{display:flex;justify-content:center;padding:0 0 22px}
.cart-dock button{display:flex;align-items:center;gap:8px;height:40px;padding:0 18px;border:0;border-radius:20px;background:rgba(255,255,255,.16);backdrop-filter:blur(12px);color:#fff;font:inherit;font-size:13px;cursor:pointer}
.cart-dock button:hover{background:rgba(255,255,255,.24)}
.cart-drawer{position:absolute;inset:0;display:flex;flex-direction:column;background:rgba(18,22,32,.86);backdrop-filter:blur(18px);animation:cart-up .22s cubic-bezier(.2,.8,.2,1) both}
@keyframes cart-up{from{transform:translateY(24px);opacity:0}to{transform:none;opacity:1}}
.cart-drawer-head{display:flex;align-items:center;gap:10px;padding:18px 28px 6px}
.cart-drawer-head input{flex:1;min-inline-size:0;height:38px;padding:0 16px;border:0;border-radius:19px;background:rgba(255,255,255,.12);color:#fff;font:inherit;font-size:13px}
.cart-drawer-head input::placeholder{color:rgba(255,255,255,.55)}
.cart-drawer-head button{width:38px;height:38px;border:0;border-radius:19px;background:rgba(255,255,255,.12);color:#fff;font-size:18px;cursor:pointer}

/* Right: bound conversation */
.cart-chat{flex:0 0 clamp(min(${chatSize.narrowShare * 100}%,${chatSize.minimumRem}rem),${chatSize.preferredShare * 100}%,${chatSize.maximumRem}rem);min-width:0;min-height:0;display:flex;flex-direction:column;
  border-inline-start:1px solid var(--cart-line);background:var(--cart-base)}
.cart-chat-head{display:flex;align-items:center;gap:10px;height:52px;min-height:52px;padding:0 48px 0 14px;border-bottom:1px solid var(--cart-line)}
.cart-chat-head img{width:22px;height:22px;flex:none}
.cart-chat-head strong{font-size:13.5px;font-weight:620;max-inline-size:40%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cart-chat-head span{flex:1;min-inline-size:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11.5px;color:var(--cart-muted);
  padding-inline-start:10px;border-inline-start:1px solid var(--cart-line)}
.cart-dot{width:7px;height:7px;border-radius:50%;background:#3fae6a;flex:none;box-shadow:0 0 0 3px color-mix(in srgb,#3fae6a 18%,transparent)}
.cart-dot.is-off{background:#c9a23a;box-shadow:0 0 0 3px color-mix(in srgb,#c9a23a 18%,transparent)}
.cart-chat-body{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}
.cart-chat-body>*{min-height:0}
.cart-status{margin:0;padding:12px 16px;color:var(--cart-muted);font-size:12.5px;display:flex;gap:8px;align-items:center}
.cart-hint{margin:auto 0;padding:24px;color:var(--cart-muted);font-size:13px;line-height:1.7;text-align:center}
.cart-btn{height:28px;padding:0 10px;border:1px solid var(--cart-line);border-radius:6px;background:transparent;color:var(--cart-text);font:inherit;font-size:12px;cursor:pointer;white-space:nowrap}
.cart-btn:hover{background:var(--cart-hover)}
@media (prefers-reduced-motion:reduce){.cart-drawer{animation:none}.cart-app{transition:none}}
`

    const iconUrl = (bundleId) => '/cartridge/icon?app=' + encodeURIComponent(bundleId)

    async function api(path, body) {
      const response = await fetch('/cartridge' + path, body === undefined ? { cache: 'no-store' } : {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
      })
      if (!response.ok) throw Object.assign(Error('cartridge request failed: ' + path), { status: response.status })
      return response.json()
    }

    let slotRequests = Promise.resolve()
    function updateSlot(body) {
      const request = slotRequests.then(() => api('/slot', body))
      slotRequests = request.catch(() => {})
      return request
    }

    /** Polls what the helper sees in the slot (window title, foreground, permissions). */
    function useLiveState(bundleId) {
      const [live, setLive] = useState(null)
      useEffect(() => {
        setLive(null)
        if (!bundleId) return
        let alive = true
        let timer
        const poll = async () => {
          try {
            const state = await api('/state')
            if (alive) setLive(state.target === bundleId ? state : null)
          } catch {
            if (alive) setLive({ phase: 'unavailable' })
          }
          if (alive) timer = setTimeout(poll, 1500)
        }
        void poll()
        return () => { alive = false; clearTimeout(timer) }
      }, [bundleId])
      return live
    }

    function useClock() {
      const [now, setNow] = useState(() => new Date())
      useEffect(() => { const timer = setInterval(() => setNow(new Date()), 15000); return () => clearInterval(timer) }, [])
      return now
    }

    // ---------- center: home screen ----------

    function Home({ pinned, onOpen, onUnpin, t }) {
      const now = useClock()
      const [drawer, setDrawer] = useState(false)
      const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      const date = now.toLocaleDateString([], { month: 'long', day: 'numeric', weekday: 'long' })
      return h('div', { className: 'cart-home' },
        h('div', { className: 'cart-clock' }, h('b', null, time), h('span', null, date)),
        h('div', { className: 'cart-grid' },
          pinned === null ? h('p', { className: 'cart-empty' }, t('loading'))
            : pinned.length === 0 ? h('p', { className: 'cart-empty' }, t('emptyHome'))
              : pinned.map(app => h(AppTile, {
                key: app.bundleId, app, onClick: () => onOpen(app),
                onContextMenu: (event) => {
                  event.preventDefault()
                  if (window.confirm(t('removeConfirm').replace('{name}', app.name))) onUnpin(app)
                },
              })),
        ),
        h('div', { className: 'cart-dock' },
          h('button', { type: 'button', onClick: () => setDrawer(true) }, '⋯ ', t('allApps'))),
        drawer && h(Drawer, { t, onClose: () => setDrawer(false), onOpen: (app) => { setDrawer(false); onOpen(app) } }),
      )
    }

    function AppTile({ app, onClick, onContextMenu }) {
      return h('button', { type: 'button', className: 'cart-app', title: app.name, onClick, onContextMenu },
        h('img', { src: iconUrl(app.bundleId), alt: '', loading: 'lazy' }),
        h('span', null, app.name))
    }

    function Drawer({ t, onClose, onOpen }) {
      const [apps, setApps] = useState(null)
      const [query, setQuery] = useState('')
      const input = useRef(null)
      useEffect(() => {
        input.current?.focus()
        api('/apps').then(r => setApps(r.apps || []), () => setApps([]))
        const onKey = (event) => { if (event.key === 'Escape') onClose() }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [])
      const shown = useMemo(() => {
        const q = query.trim().toLowerCase()
        return (apps || []).filter(a => !q || a.name.toLowerCase().includes(q) || a.bundleId.toLowerCase().includes(q))
      }, [apps, query])
      return h('div', { className: 'cart-drawer' },
        h('div', { className: 'cart-drawer-head' },
          h('input', { ref: input, value: query, placeholder: t('search'), 'aria-label': t('search'), onChange: e => setQuery(e.target.value) }),
          h('button', { type: 'button', 'aria-label': t('home'), onClick: onClose }, '×')),
        h('div', { className: 'cart-grid' },
          apps === null ? h('p', { className: 'cart-empty' }, t('loading'))
            : shown.map(app => h(AppTile, { key: app.bundleId, app, onClick: () => onOpen(app) }))),
      )
    }

    // ---------- center: inserted app ----------

    const macKeys = {
      Enter: 36, NumpadEnter: 76, Tab: 48, Escape: 53, Backspace: 51, Delete: 117,
      ArrowLeft: 123, ArrowRight: 124, ArrowDown: 125, ArrowUp: 126,
      Home: 115, End: 119, PageUp: 116, PageDown: 121,
      KeyA: 0, KeyS: 1, KeyD: 2, KeyF: 3, KeyH: 4, KeyG: 5, KeyZ: 6, KeyX: 7,
      KeyC: 8, KeyV: 9, KeyB: 11, KeyQ: 12, KeyW: 13, KeyE: 14, KeyR: 15,
      KeyY: 16, KeyT: 17, KeyO: 31, KeyU: 32, KeyI: 34, KeyP: 35,
      KeyL: 37, KeyJ: 38, KeyK: 40, KeyN: 45, KeyM: 46,
    }
    const modifiers = event => (event.shiftKey ? 1 : 0) | (event.ctrlKey ? 2 : 0) |
      (event.altKey ? 4 : 0) | (event.metaKey ? 8 : 0)

    function AppPreview({ app, enabled, t }) {
      const canvasRef = useRef(null)
      const inputRef = useRef(null)
      const frame = useRef(null)
      const inputSession = useRef(null)
      const composing = useRef(false)
      const compositionText = useRef(null)
      const [ready, setReady] = useState(false)

      useEffect(() => {
        frame.current = null
        setReady(false)
        if (!enabled) return
        const controller = new AbortController()
        const session = { signal: controller.signal, pending: Promise.resolve(), wheel: null }
        inputSession.current = session
        const canvas = canvasRef.current
        const context = canvas.getContext('2d', { alpha: false })
        if (!context) {
          inputSession.current = null
          return
        }
        let previous = 0
        let timer
        let redrawTimer
        let retained
        const slot = canvas.closest('.cart-slot')
        const draw = image => {
          // Downsample a minimum-size app window once, to actual screen pixels. Keep
          // input in logical points and never manufacture pixels on a smaller source.
          const box = slot.getBoundingClientRect()
          const ratio = window.devicePixelRatio || 1
          const w = Math.min(image.width, Math.round(box.width * ratio) || image.width)
          const h = Math.min(image.height, Math.round(box.height * ratio) || image.height)
          if (canvas.width !== w) canvas.width = w
          if (canvas.height !== h) canvas.height = h
          context.imageSmoothingQuality = 'high'
          context.drawImage(image, 0, 0, w, h)
        }
        // A constrained source window can keep its size even after the pane changes.
        // Redraw from the original pixels in that case, without waiting for another frame.
        const observer = new ResizeObserver(() => {
          clearTimeout(redrawTimer)
          redrawTimer = setTimeout(() => { if (retained) draw(retained) }, 140)
        })
        observer.observe(slot)

        const poll = async () => {
          const started = performance.now()
          let interval = 40
          let bitmap
          try {
            if (document.visibilityState === 'visible') {
              const query = new URLSearchParams({ app: app.bundleId, after: String(previous) })
              const response = await fetch('/cartridge/preview?' + query, { signal: controller.signal, cache: 'no-store' })
              if (response.status === 200) {
                const sequence = Number(response.headers.get('x-cartridge-sequence'))
                const width = Number(response.headers.get('x-cartridge-width'))
                const height = Number(response.headers.get('x-cartridge-height'))
                bitmap = await createImageBitmap(await response.blob())
                if (controller.signal.aborted) return
                draw(bitmap)
                retained?.close()
                retained = bitmap
                bitmap = null
                frame.current = { width, height, sequence }
                previous = sequence
                setReady(true)
              } else if (response.status !== 204) {
                interval = 150
              }
            } else {
              interval = 150
            }
          } catch {
            interval = 150
          } finally {
            bitmap?.close()
            if (!controller.signal.aborted) timer = setTimeout(poll, Math.max(0, interval - (performance.now() - started)))
          }
        }

        const onWheel = event => {
          const point = getPoint(event)
          if (!point) return
          event.preventDefault()
          event.stopPropagation()
          const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1
          send({ kind: 'scroll', ...point, dx: event.deltaX * unit, dy: event.deltaY * unit, flags: modifiers(event) })
        }
        canvas.addEventListener('wheel', onWheel, { passive: false })
        void poll()
        return () => {
          canvas.removeEventListener('wheel', onWheel)
          observer.disconnect()
          clearTimeout(redrawTimer)
          retained?.close()
          controller.abort()
          inputSession.current = null
          composing.current = false
          compositionText.current = null
          clearTimeout(timer)
        }
      }, [app.bundleId, enabled])

      const send = (input) => {
        const session = inputSession.current
        const current = frame.current
        if (!session || !current) return
        if (input.kind === 'scroll') {
          const pending = session.wheel
          if (pending && pending.width === input.width && pending.height === input.height &&
              pending.flags === input.flags && Math.abs(pending.x - input.x) < 0.02 &&
              Math.abs(pending.y - input.y) < 0.02) {
            pending.dx += input.dx
            pending.dy += input.dy
            return
          }
          session.wheel = input
        } else {
          session.wheel = null
        }
        session.pending = session.pending.then(async () => {
          if (session.signal.aborted) return
          if (session.wheel === input) session.wheel = null
          if (input.kind === 'scroll') {
            const limit = value => Math.max(-4000, Math.min(4000, Math.round(value)))
            input.dx = limit(input.dx)
            input.dy = limit(input.dy)
            if (input.dx === 0 && input.dy === 0) return
          }
          await api('/preview-input', { bundleId: app.bundleId, sequence: current.sequence, ...input })
        }).catch(error => console.warn('[cartridge] preview input failed', error.status))
      }

      const getPoint = (event) => {
        const current = frame.current
        if (!current) return null
        const r = canvasRef.current.getBoundingClientRect()
        if (r.width <= 0 || r.height <= 0) return null
        const x = (event.clientX - r.left) / r.width
        const y = (event.clientY - r.top) / r.height
        if (x < 0 || x >= 1 || y < 0 || y >= 1) return null
        return { x, y, width: current.width, height: current.height }
      }

      const click = event => {
        if (event.button !== 0 && event.button !== 2) return
        const point = getPoint(event)
        if (!point) return
        event.preventDefault()
        inputRef.current.focus({ preventScroll: true })
        send({ kind: 'click', ...point, button: event.button, count: Math.max(1, Math.min(3, event.detail)), flags: modifiers(event) })
      }

      const keyDown = event => {
        event.stopPropagation()
        if (composing.current || event.nativeEvent.isComposing || event.keyCode === 229) return
        compositionText.current = null
        const code = macKeys[event.code]
        const shortcut = event.metaKey || event.ctrlKey
        const printable = event.key.length === 1
        if (event.metaKey && event.code === 'KeyV') return
        if (code === undefined || (printable && !shortcut) || (event.key === 'Tab' && event.shiftKey)) return
        event.preventDefault()
        send({ kind: 'key', code, flags: modifiers(event) })
      }

      const sendText = text => {
        if (!text) return
        // Keep Unicode characters together and keep each request below the server's body limit.
        for (const part of text.match(/[\s\S]{1,256}/gu) ?? []) send({ kind: 'text', text: part })
      }

      const input = event => {
        if (composing.current || event.nativeEvent.isComposing) return
        const value = event.currentTarget.value
        event.currentTarget.value = ''
        if (compositionText.current !== value) sendText(value)
        compositionText.current = null
      }

      const finishComposition = event => {
        composing.current = false
        compositionText.current = event.data
        sendText(event.data)
        event.currentTarget.value = ''
      }

      return h('div', { className: 'cart-preview', hidden: !enabled || !ready,
        onMouseDown: click, onContextMenu: event => event.preventDefault(),
      }, h('canvas', { ref: canvasRef, 'aria-hidden': 'true' }),
      h('textarea', { ref: inputRef, 'aria-label': t('openNative') + ' ' + app.name,
        autoCapitalize: 'off', autoComplete: 'off', spellCheck: false,
        onKeyDown: keyDown, onInput: input, onCompositionStart: () => { composing.current = true },
        onCompositionEnd: finishComposition,
        onPaste: event => {
          const text = event.clipboardData.getData('text/plain')
          if (!text) return
          event.preventDefault()
          sendText(text)
        },
      }))
    }

    /** Applies the latest center-pane size after the resize settles. */
    function Slot({ app, live, t }) {
      const ref = useRef(null)
      const [request, setRequest] = useState(null)
      useEffect(() => {
        let last
        let pending
        let resizeTimer
        const report = () => {
          const el = ref.current
          let rect = null
          if (el && el.offsetParent !== null) {
            const r = el.getBoundingClientRect()
            if (r.width < 1 || r.height < 1) return
            rect = { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }
          }
          const size = rect ? rect.w + 'x' + rect.h : null
          if (size === pending) return
          clearTimeout(resizeTimer)
          pending = undefined
          if (size === last) return
          const update = () => {
            pending = undefined
            last = size
            const viewport = { w: window.innerWidth, h: window.innerHeight }
            updateSlot(rect ? { bundleId: app.bundleId, name: app.name, rect, viewport, inlinePreview: true } : { bundleId: null, rect: null })
              .catch(() => { if (last === size) last = undefined })
          }
          if (!last || !size) update()
          else {
            pending = size
            resizeTimer = setTimeout(update, 140)
          }
        }
        const observer = new ResizeObserver(report)
        observer.observe(ref.current)
        const timer = setInterval(report, 150)
        window.addEventListener('resize', report)
        document.addEventListener('visibilitychange', report)
        report()
        return () => {
          observer.disconnect()
          clearTimeout(resizeTimer)
          clearInterval(timer)
          window.removeEventListener('resize', report)
          document.removeEventListener('visibilitychange', report)
          updateSlot({ bundleId: null, rect: null }).catch(() => {})
        }
      }, [app.bundleId])
      const permission = live?.accessibility === false ? 'accessibility'
        : live?.screenRecording === false ? 'screenRecording' : null
      const hints = {
        accessibility: 'slotAccessibility', screenRecording: 'slotScreenRecording',
        tooSmall: 'slotTooSmall', launchFailed: 'slotLaunchFailed', waitingForWindow: 'slotWaitingForWindow',
        fitting: 'slotFitting', waitingForFrame: 'slotWaitingForFrame', unavailable: 'slotUnavailable', ready: 'slotReady',
      }
      const requestPermission = async () => {
        setRequest('pending')
        try { await api('/permissions', { permission }); setRequest(null) }
        catch { setRequest('failed') }
      }
      return h('div', { ref, className: 'cart-slot' },
        h('div', { className: 'cart-slot-hint' },
          h('img', { src: iconUrl(app.bundleId), alt: '' }),
          h('b', null, app.name),
          h('span', { role: 'status' }, t(hints[permission ?? live?.phase] ?? 'slotHint')),
          permission && h('button', { type: 'button', className: 'cart-btn', disabled: request === 'pending', onClick: requestPermission },
            t(request === 'pending' ? 'waitForPermission' : 'requestPermission')),
          permission && request === 'failed' && h('span', { role: 'alert' }, t('permissionRequestFailed')),
        ),
        h(AppPreview, { app, t, enabled: !permission && live?.phase !== 'launchFailed' }),
      )
    }

    // ---------- right: bound conversation ----------

    function Conversation({ app, sessions, SessionProvider, renderSlot, t }) {
      const [reference, setReference] = useState(null)
      const [failed, setFailed] = useState(false)
      const [attempt, setAttempt] = useState(0)
      useEffect(() => {
        const controller = new AbortController()
        let retained
        setFailed(false)
        setReference(null)
        const open = async () => {
          try {
            const id = app.sessionId
            if (!sessions.list.getSnapshot().byId[id]) {
              // Computer Use is offered to PTC sessions; fall back to the default preset if PTC is unavailable.
              let created
              try { created = await sessions.create({ sessionId: id, agentPreset: 'ptc' }) }
              catch (error) { console.warn('[cartridge] ptc preset unavailable, using default', error); created = await sessions.create({ sessionId: id }) }
              if (created !== id) throw Error('Unexpected cartridge session id')
            }
            controller.signal.throwIfAborted()
            retained = sessions.retain(id, { source: 'cartridge', signal: controller.signal })
            await retained.ready
            controller.signal.throwIfAborted()
            setReference(retained)
          } catch (error) {
            retained?.release()
            retained = undefined
            if (!controller.signal.aborted) { console.warn('[cartridge] conversation failed to open', error); setFailed(true) }
          }
        }
        void open()
        return () => { controller.abort(); retained?.release() }
      }, [app.sessionId, attempt, sessions])

      if (reference) return h(SessionProvider, { session: reference }, renderSlot('cartridge.conversation', {}))
      return h('p', { className: 'cart-status', role: 'status' },
        t(failed ? 'conversationFailed' : 'loadingConversation'),
        failed && h('button', { type: 'button', className: 'cart-btn', onClick: () => setAttempt(attempt + 1) }, t('retry')))
    }

    function ConversationView({ renderSlot }) {
      return renderSlot('conversation.session', { view: 'chat' })
    }

    function NativeConversation({ renderFactorySlot }) {
      return renderFactorySlot('conversation.content', { variant: 'embedded', phase: 'active', hero: false }, { slots: { views: ConversationView } })
    }

    // ---------- the handheld ----------

    function Handheld({ t, sessions, SessionProvider, renderSlot }) {
      const [pinned, setPinned] = useState(null)
      const [current, setCurrent] = useState(null)
      const live = useLiveState(current?.bundleId)

      useEffect(() => { api('/list').then(r => setPinned(r.cartridges || []), () => setPinned([])) }, [])

      const savePins = (list) => {
        setPinned(list)
        api('/list', { cartridges: list.map(({ name, bundleId }) => ({ name, bundleId })) })
          .then(r => setPinned(r.cartridges || list), error => console.warn('[cartridge] save pins failed', error))
      }
      const open = (app) => {
        const next = { name: app.name, bundleId: app.bundleId, sessionId: app.sessionId }
        setCurrent(next)
        if (pinned && !pinned.some(p => p.bundleId === app.bundleId)) savePins([...pinned, next])
      }
      const goHome = () => setCurrent(null)

      const docked = current && live?.target === current.bundleId && live.docked === true && live.accessibility && live.screenRecording
      const detail = docked ? [live.frontmost ? t('foreground') : t('background'), live.windowTitle].filter(Boolean).join(' · ') : ''

      return h('div', { className: 'cart-root' },
        h('style', null, CSS),
        h('div', { className: 'cart-center' },
          current
            ? h(React.Fragment, null,
              h('header', { className: 'cart-toolbar' },
                h('button', { type: 'button', className: 'cart-btn', onClick: goHome },
                  h('span', { 'aria-hidden': 'true' }, '←'), t('backHome'))),
              h(Slot, { key: current.bundleId, app: current, live, t }))
            : h(Home, { pinned, t, onOpen: open, onUnpin: (app) => savePins(pinned.filter(p => p.bundleId !== app.bundleId)) })),
        h('aside', { className: 'cart-chat', 'aria-label': current ? current.name : t('homeChatTitle') },
          current
            ? h('header', { className: 'cart-chat-head' },
              h('img', { src: iconUrl(current.bundleId), alt: '' }),
              h('strong', null, current.name),
              h('i', { className: docked ? 'cart-dot' : 'cart-dot is-off', title: docked ? t('connected') : '' }),
              h('span', { title: detail }, detail))
            : h('header', { className: 'cart-chat-head' }, h('strong', null, t('homeChatTitle'))),
          h('div', { className: 'cart-chat-body' },
            current
              ? h(Conversation, { key: current.sessionId, app: current, sessions, SessionProvider, renderSlot, t })
              : h('p', { className: 'cart-hint' }, t('homeChatHint'))),
        ),
      )
    }

    function PanelIcon(props) {
      const size = (props && props.size) || 16
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true', style: { display: 'block' } },
        h('rect', { x: 2, y: 6, width: 20, height: 12, rx: 4 }),
        h('path', { d: 'M6 12h4M8 10v4' }),
        h('circle', { cx: 15.5, cy: 11, r: 0.6, fill: 'currentColor' }),
        h('circle', { cx: 17.5, cy: 13, r: 0.6, fill: 'currentColor' }))
    }

    return {
      inject: ['slots', 'layout', 'locale', 'sessions'],
      apply(ctx) {
        const t = ctx.locale.bind(NS)
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'cartridge: locale')
        console.info('[cartridge] client apply')

        // Same shape as other built-in panels: declare the panel with its child conversation slot, then fill the slot.
        ctx.slots.inject('main', function* () {
          yield ctx.slots.register(
            { name: 'main', key: PANEL_ID, locale: NS, children: { 'cartridge.conversation': { kind: 'single', scope: 'session' } } },
            (props) => h(Handheld, { ...props, t, sessions: ctx.sessions }),
          )
          yield ctx.slots.register({ name: 'cartridge.conversation' }, NativeConversation)
          console.info('[cartridge] main panel registered')
        })

        ctx.slots.inject('sidebar.panellist', () => {
          let release = null
          const mount = () => {
            if (release) release()
            release = ctx.slots.register({ name: 'sidebar.panellist', id: PANEL_ID, order: 29, locale: NS, label: () => t('panel') }, PanelIcon)
          }
          mount()
          const off = ctx.on('locale/change', mount)
          return () => { off(); if (release) release() }
        })
      },
    }
  },
})
