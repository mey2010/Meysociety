import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db, newAccount, setKV } from '../src/db'
import { syncAll } from '../src/ctrader'

/**
 * Servidor de cTrader simulado. Por cuenta: en qué servidores responde ('demo' | 'live').
 * Si se pide una cuenta en el servidor donde no está → CANT_ROUTE_REQUEST, como el real.
 */
const WHERE: Record<number, string[]> = { 1: ['demo'], 2: ['live'], 3: [], 4: ['demo'], 5: ['demo'] }
const sent: { host: string; type: number; id?: number }[] = []

class FakeWS {
  static OPEN = 1
  readyState = 0
  onopen?: () => void; onmessage?: (e: { data: string }) => void; onclose?: () => void; onerror?: () => void
  constructor(public url: string) { setTimeout(() => { this.readyState = 1; this.onopen?.() }, 0) }
  close() { this.readyState = 3; this.onclose?.() }
  send(raw: string) {
    const m = JSON.parse(raw); const host = this.url.includes('live') ? 'live' : 'demo'
    const id = m.payload?.ctidTraderAccountId
    sent.push({ host, type: m.payloadType, id })
    const reply = (payloadType: number, payload: object) => setTimeout(() => this.onmessage?.({ data: JSON.stringify({ clientMsgId: m.clientMsgId, payloadType, payload }) }), 0)
    const routeErr = () => reply(2142, { errorCode: 'CANT_ROUTE_REQUEST', description: 'Cannot route request' })
    if (id !== undefined && m.payloadType !== 2149 && !WHERE[id].includes(host)) return routeErr()
    if (id === 5 && m.payloadType === 2102 && m.payload.accessToken !== 'nuevo') return routeErr() // token viejo
    switch (m.payloadType) {
      case 2100: return reply(2101, {})
      case 2149: return reply(2150, { permissionScope: 0, ctidTraderAccount: [1, 2, 3, 4, 5].map((x) => ({ ctidTraderAccountId: x, isLive: false })) })
      case 2102: return reply(2103, {})
      case 2114: return reply(2115, { symbol: [{ symbolId: 41, symbolName: 'XAUUSD' }] })
      case 2116: return reply(2117, { symbol: [{ symbolId: 41, lotSize: 10000 }] })
      case 2133: {
        const t = m.payload.fromTimestamp
        // una operación por cuenta, en la primera ventana
        const deals = t < Date.now() - 700 * 864e5 ? [
          { dealId: id * 10, orderId: 1, positionId: id * 100, volume: 5000, filledVolume: 5000, symbolId: 41, createTimestamp: t + 1000, executionTimestamp: t + 1000, executionPrice: 2000, tradeSide: 1, dealStatus: 2, commission: -350, moneyDigits: 2 },
          { dealId: id * 10 + 1, orderId: 2, positionId: id * 100, volume: 5000, filledVolume: 5000, symbolId: 41, createTimestamp: t + 5000, executionTimestamp: t + 5000, executionPrice: 2010, tradeSide: 2, dealStatus: 2, commission: -350, moneyDigits: 2, closePositionDetail: { entryPrice: 2000, grossProfit: 10000, swap: 0, commission: -350, balance: 0, closedVolume: 5000, moneyDigits: 2 } },
        ] : []
        return reply(2134, { deal: deals, hasMore: false })
      }
      case 2175: return reply(2176, { order: [], hasMore: false })
      case 2173: return reply(2174, { accessToken: 'nuevo', refreshToken: 'nuevo-r', tokenType: 'bearer', expiresIn: 2628000 })
      case 2121: return reply(2122, { trader: { ctidTraderAccountId: id, balance: 510000, moneyDigits: 2, traderLogin: 3000 + id } })
      case 51: return
      default: return reply(2142, { errorCode: 'UNEXPECTED', description: String(m.payloadType) })
    }
  }
}

describe('sincronización con varias cuentas (servidor simulado)', () => {
  beforeEach(async () => {
    vi.stubGlobal('WebSocket', FakeWS)
    vi.stubGlobal('window', globalThis)
    vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval'], shouldAdvanceTime: true, advanceTimeDelta: 50 })
    await db.delete(); await db.open()
    sent.length = 0
    await setKV('ctrader', { clientId: 'a', clientSecret: 'b', accessToken: 'c', refreshToken: 'd', autoSync: true })
    for (const n of [1, 2, 3, 4, 5]) await db.accounts.put(newAccount({ id: 'acc' + n, name: 'Cuenta ' + n, ctidTraderAccountId: n, isLive: false, autoSetup: true }))
  })

  it('una cuenta que falla no impide sincronizar las demás, y se prueba el otro servidor', async () => {
    const run = syncAll(() => {})
    await vi.runAllTimersAsync()
    const r = await run
    const byId = Object.fromEntries(r.map((x) => [x.account.match(/#300(\d)|Cuenta (\d)/)!.slice(1).find(Boolean), x]))
    expect(byId['1'].error).toBeUndefined()
    expect(byId['2'].error).toBeUndefined() // demo → CANT_ROUTE → live → OK
    expect(byId['4'].error).toBeUndefined()
    expect(byId['3'].error).toMatch(/no da acceso/)
    expect(byId['3'].error).toMatch(/autorizar la cuenta · servidor demo y live · CANT_ROUTE_REQUEST/)
    expect(byId['5'].error).toBeUndefined() // token viejo → se renueva solo → OK
    expect((await db.trades.toArray()).length).toBe(4)
    expect((await db.kv.get('ctrader'))!.value).toMatchObject({ accessToken: 'nuevo', refreshToken: 'nuevo-r' })
    // la cuenta 2 queda marcada como live para la próxima vez
    expect((await db.accounts.get('acc2'))!.isLive).toBe(true)
    expect((await db.accounts.get('acc1'))!.isLive).toBe(false)
    // nunca se envió nada fuera de la lista de solo lectura
    expect(sent.every((m) => [51, 2100, 2102, 2114, 2116, 2121, 2133, 2149, 2173, 2175].includes(m.type))).toBe(true)
  }, 60000)
})
