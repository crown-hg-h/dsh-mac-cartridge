// DSH Mac Cartridge — host half.
// Runs the native docking helper, serves the cartridge list/icons, receives the slot
// rect from the client panel, and tells the bound conversation what is in the slot.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

const PREFIX = '/cartridge'
const SESSION = /^cartridge-[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i
const BUNDLE_ID = /^[A-Za-z0-9][A-Za-z0-9.-]{1,200}$/
export const DEFAULT_CARTRIDGES = [
  { name: '同花顺', bundleId: 'cn.com.10jqka.macstockPro' },
  { name: '微信', bundleId: 'com.tencent.xinWeChat' },
]
export const configFile = join(homedir(), '.dsh', 'mac-cartridge', 'cartridges.json')

/** Stable per-app conversation id, so each cartridge keeps its own chat history. */
export function sessionFor(bundleId) {
  const h = createHash('sha1').update('dsh-mac-cartridge:' + bundleId).digest('hex')
  return `cartridge-${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`
}

export async function loadCartridges(file = configFile) {
  let list
  try { list = JSON.parse(await readFile(file, 'utf8')) }
  catch (error) {
    if (error.code !== 'ENOENT') console.warn('[cartridge] cannot read', file, error.message)
    list = DEFAULT_CARTRIDGES
    if (error.code === 'ENOENT') await saveCartridges(list, file).catch(() => {})
  }
  return normalize(list)
}

function normalize(list) {
  return (Array.isArray(list) ? list : [])
    .filter(c => c && typeof c.name === 'string' && c.name.trim() && BUNDLE_ID.test(c.bundleId ?? ''))
    .slice(0, 48)
    .map(c => ({ key: c.bundleId, name: c.name.trim().slice(0, 40), bundleId: c.bundleId, sessionId: sessionFor(c.bundleId) }))
}

export async function saveCartridges(list, file = configFile) {
  await mkdir(join(file, '..'), { recursive: true })
  const clean = normalize(list).map(({ name, bundleId }) => ({ name, bundleId }))
  await writeFile(file, JSON.stringify(clean, null, 2) + '\n')
  return normalize(clean)
}

/** JSON-lines client for the Swift helper (`cartridge-helper serve`). */
export class Helper {
  constructor(bin = fileURLToPath(new URL('./bin/cartridge-helper', import.meta.url))) {
    this.bin = bin
    this.proc = null
    this.seq = 0
    this.pending = new Map()
  }

  start() {
    if (this.proc) return
    const proc = spawn(this.bin, ['serve'], { stdio: ['pipe', 'pipe', 'pipe'] })
    this.proc = proc
    createInterface({ input: proc.stdout }).on('line', line => {
      let msg
      try { msg = JSON.parse(line) } catch { return }
      const waiter = this.pending.get(msg.id)
      if (!waiter) return
      this.pending.delete(msg.id)
      clearTimeout(waiter.timer)
      waiter.resolve(msg)
    })
    createInterface({ input: proc.stderr }).on('line', line => console.log(line))
    proc.on('error', error => console.warn('[cartridge] helper failed to start:', error.message))
    proc.on('exit', code => {
      if (this.proc === proc) this.proc = null
      for (const [id, waiter] of this.pending) { clearTimeout(waiter.timer); waiter.reject(Error(`helper exited (${code})`)); this.pending.delete(id) }
    })
  }

  request(cmd, params = {}, timeout = 2000) {
    this.start()
    const id = ++this.seq
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(Error(`helper timeout: ${cmd}`)) }, timeout)
      this.pending.set(id, { resolve, reject, timer })
      this.proc.stdin.write(JSON.stringify({ id, cmd, ...params }) + '\n')
    })
  }

  stop() {
    const proc = this.proc
    if (!proc) return
    this.proc = null
    proc.stdin.end()  // the helper ejects the cartridge and exits when stdin closes
    setTimeout(() => proc.kill(), 1500).unref()
  }
}

function json(res, status, value) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(value))
}

async function readJson(req, max = 4096) {
  const site = req.headers['sec-fetch-site']
  if (site && site !== 'same-origin' && site !== 'none') throw Object.assign(Error('Cross-site writes forbidden'), { status: 403 })
  let size = 0
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > max) throw Object.assign(Error('Request too large'), { status: 413 })
    chunks.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') }
  catch { throw Object.assign(Error('Invalid JSON'), { status: 400 }) }
}

const finite = v => typeof v === 'number' && Number.isFinite(v)

export function createHandler(ctx, helper, state) {
  const icons = new Map()
  return async (req, res) => {
    try {
      const connection = ctx.get('connection')
      const rejection = typeof connection?.requestRejection === 'function' ? await connection.requestRejection({ headers: req.headers }) : 403
      if (rejection) return json(res, rejection, { error: 'Unauthorized' })
      const url = new URL(req.url || '/', 'http://local')
      const path = url.pathname.slice(PREFIX.length)

      if (path === '/list' && req.method === 'GET') {
        state.cartridges = await loadCartridges()
        return json(res, 200, { cartridges: state.cartridges, configFile })
      }
      if (path === '/list' && req.method === 'POST') {
        const body = await readJson(req, 64 * 1024)
        state.cartridges = await saveCartridges(body.cartridges)
        return json(res, 200, { cartridges: state.cartridges })
      }
      if (path === '/apps' && req.method === 'GET') {
        if (!state.apps || url.searchParams.has('refresh')) {
          const reply = await helper.request('apps', {}, 8000)
          state.apps = (reply.apps || []).filter(a => BUNDLE_ID.test(a.bundleId ?? '')).map(a => ({
            key: a.bundleId, name: String(a.name).slice(0, 40), bundleId: a.bundleId, sessionId: sessionFor(a.bundleId),
          }))
        }
        return json(res, 200, { apps: state.apps })
      }
      if (path === '/icon' && req.method === 'GET') {
        const app = url.searchParams.get('app') ?? ''
        if (!BUNDLE_ID.test(app)) return json(res, 400, { error: 'Invalid app' })
        if (!icons.has(app)) {
          const reply = await helper.request('icon', { target: app, size: 32 }, 4000)
          icons.set(app, reply.ok && reply.png ? Buffer.from(reply.png, 'base64') : null)
        }
        const png = icons.get(app)
        if (!png) return json(res, 404, { error: 'No icon' })
        res.setHeader('content-type', 'image/png')
        res.setHeader('cache-control', 'max-age=3600')
        return res.end(png)
      }
      if (path === '/slot' && req.method === 'POST') {
        const body = await readJson(req)
        const r = body.rect, v = body.viewport
        const widthGain = finite(body.widthGain) && body.widthGain >= 0.5 && body.widthGain <= 1 ? body.widthGain : 1
        const valid = BUNDLE_ID.test(body.bundleId ?? '') && r && [r.x, r.y, r.w, r.h].every(finite) && v && [v.w, v.h].every(finite)
        state.active = valid ? body.bundleId : null
        if (valid && typeof body.name === 'string') state.names.set(body.bundleId, body.name.slice(0, 40))
        await helper.request('slot', valid
          ? { target: body.bundleId, rect: { x: r.x, y: r.y, w: r.w, h: r.h }, viewport: { w: v.w, h: v.h }, widthGain, inlinePreview: body.inlinePreview === true }
          : { target: null, rect: null })
        return json(res, 200, { ok: true })
      }
      if (path === '/preview' && req.method === 'GET') {
        const site = req.headers['sec-fetch-site']
        if (site && site !== 'same-origin' && site !== 'none') return json(res, 403, { error: 'Cross-site preview forbidden' })
        const target = url.searchParams.get('app')
        if (!target || target !== state.active) return json(res, 404, { error: 'No active preview' })
        const after = Number(url.searchParams.get('after'))
        // Restoring a minimized app and bringing up its HiDPI display can take several seconds.
        const cursor = Number.isSafeInteger(after) && after >= 0 ? after : 0
        const reply = await helper.request('preview', { target, after: cursor }, cursor ? 2000 : 7000)
        res.setHeader('cache-control', 'no-store')
        res.setHeader('cross-origin-resource-policy', 'same-origin')
        const image = reply.png || reply.jpeg
        if (!image || target !== state.active) { res.statusCode = 204; return res.end() }
        res.setHeader('content-type', reply.png ? 'image/png' : 'image/jpeg')
        res.setHeader('x-cartridge-sequence', String(reply.sequence))
        res.setHeader('x-cartridge-width', String(reply.width))
        res.setHeader('x-cartridge-height', String(reply.height))
        return res.end(Buffer.from(image, 'base64'))
      }
      if (path === '/preview-input' && req.method === 'POST') {
        const { bundleId, sequence, kind, x, y, width, height, button, count, flags, dx, dy, code, text } = await readJson(req)
        if (!bundleId || bundleId !== state.active) return json(res, 404, { error: 'No active preview' })
        if (!Number.isSafeInteger(sequence) || sequence < 1) return json(res, 400, { error: 'Invalid preview sequence' })
        const args = { target: bundleId, sequence, kind, flags: Number.isInteger(flags) && flags >= 0 && flags <= 15 ? flags : 0 }
        const point = [x, y, width, height].every(finite) && x >= 0 && x < 1 && y >= 0 && y < 1 && width > 0 && height > 0
        if (kind === 'click' && point) {
          Object.assign(args, { x, y, width, height, button: button === 2 ? 2 : 0, count: Number.isInteger(count) && count >= 1 && count <= 3 ? count : 1 })
        } else if (kind === 'scroll' && point && [dx, dy].every(delta => Number.isInteger(delta) && Math.abs(delta) <= 4000)) {
          Object.assign(args, { x, y, width, height, dx, dy })
        } else if (kind === 'key' && Number.isInteger(code) && code >= 0 && code <= 127) {
          args.code = code
        } else if (kind === 'text' && typeof text === 'string' && text.length > 0 && text.length <= 512) {
          args.text = text
        } else {
          return json(res, 400, { error: 'Invalid preview input' })
        }
        const result = await helper.request('previewInput', args)
        return json(res, result.ok ? 200 : 409, { ok: result.ok })
      }
      if (path === '/state' && req.method === 'GET') {
        const reply = await helper.request('state')
        return json(res, 200, reply.state)
      }
      if (path === '/permissions' && req.method === 'POST') {
        const { permission } = await readJson(req)
        if (permission !== 'accessibility' && permission !== 'screenRecording') {
          return json(res, 400, { error: 'Invalid permission' })
        }
        await helper.request('requestPermission', { permission }, 30000)
        return json(res, 200, { ok: true })
      }
      return json(res, 404, { error: 'Not found' })
    } catch (error) {
      if (!res.destroyed) json(res, error.status || 500, { error: error.status ? error.message : 'Cartridge request failed' })
    }
  }
}

export function cartridgeContext(cartridge, live) {
  const status = live?.docked
    ? `应用已显示在卡带中间。${live.frontmost ? '应用在前台' : '应用在后台'}` +
      (live.windowTitle ? `；窗口标题（界面数据）${JSON.stringify(live.windowTitle.slice(0, 180))}` : '') +
      (live.windowSize ? `；窗口 ${live.windowSize[0]}×${live.windowSize[1]} pt` : '') + '。'
    : '卡带中间暂未显示这个应用。观察前先确认该应用是否有可用窗口。'
  return [
    `这个对话绑定了 DSH 卡带里的 macOS 应用「${cartridge.name}」（bundle ID: ${cartridge.bundleId}）。${status}`,
    '用户说「这里 / 这个 / 当前页面 / 它 / 帮我看看」时，指的就是这个应用里正在显示的内容。回答关于应用内容的问题前，先观察，不要凭记忆猜测。',
    `通过 Computer Use 观察和操作这个应用：在 run_code 中用 \`const app = await cua.getApp('${cartridge.bundleId}')\` 选择它，再用 app.getWindows() / app.getWindow(windowId) 取得窗口，用窗口截图或 getAccessibilityTree() 看清当前界面后再点击、输入或按键。每次操作后重新截图核实结果，再告诉用户。`,
    '优先在后台观察和输入，不要调用 app.activate()，除非后台输入无效。不要移动、缩放、最小化或关闭这个窗口，也不要切换到其他应用：窗口位置由掌机管理。',
    '如果没有可用的 cua / Computer Use 工具，告诉用户：在 DSH「插件 → 更多 → 实验性」中开启 Computer Use，并给「DSH Computer Use.app」授予辅助功能和屏幕录制权限。',
    '涉及交易、付款、发送消息或删除数据的操作，执行前先向用户确认。用简短中文回复。',
  ].join('\n')
}

export const name = 'dsh-mac-cartridge'
export const inject = ['webServer', 'connection']

export function apply(ctx) {
  const helper = new Helper()
  const state = { cartridges: [], apps: null, active: null, names: new Map() }
  void loadCartridges().then(list => { state.cartridges = list })

  ctx.on('system-prompt/assemble', async (_assembly, context, next) => {
    const assembly = await next()
    const sessionId = context.agent?.session?.id
    if (!sessionId || !SESSION.test(sessionId)) return assembly
    if (!state.cartridges.length) state.cartridges = await loadCartridges()
    let cartridge = state.cartridges.find(c => c.sessionId === sessionId) ?? state.apps?.find(a => a.sessionId === sessionId)
    if (!cartridge && state.active && sessionFor(state.active) === sessionId)
      cartridge = { bundleId: state.active, name: state.names.get(state.active) ?? state.active }
    if (!cartridge) return assembly
    let live = null
    if (state.active === cartridge.bundleId) {
      try {
        const { state: observed } = await helper.request('state', {}, 800)
        if (observed?.target === cartridge.bundleId) live = observed
      } catch { /* Continue with the app binding when the native helper is unavailable. */ }
    }
    return { ...assembly, contexts: [...assembly.contexts, { name: 'cartridge:' + cartridge.bundleId, text: cartridgeContext(cartridge, live) }] }
  })

  ctx.effect(() => ctx.webServer.register({ kind: 'prefix', path: PREFIX, handler: createHandler(ctx, helper, state) }), 'cartridge HTTP routes')
  ctx.effect(() => () => helper.stop(), 'cartridge helper')
}

export default { name, inject, apply }
