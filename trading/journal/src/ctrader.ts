/**
 * Cliente de cTrader Open API (JSON sobre WebSocket, puerto 5036) que corre en el navegador.
 * Códigos y campos según spotware/openapi-proto-messages.
 */
import { db, getKV, newTrade, setKV, type Account, type Trade } from './db'
import { riskFromSl } from './stats'

export const PT = {
  HEARTBEAT: 51,
  APP_AUTH_REQ: 2100, APP_AUTH_RES: 2101,
  ACCOUNT_AUTH_REQ: 2102, ACCOUNT_AUTH_RES: 2103,
  SYMBOLS_LIST_REQ: 2114, SYMBOLS_LIST_RES: 2115,
  SYMBOL_BY_ID_REQ: 2116, SYMBOL_BY_ID_RES: 2117,
  TRADER_REQ: 2121, TRADER_RES: 2122,
  EXECUTION_EVENT: 2126,
  DEAL_LIST_REQ: 2133, DEAL_LIST_RES: 2134,
  ORDER_LIST_REQ: 2175, ORDER_LIST_RES: 2176,
  ERROR_RES: 2142,
  TOKEN_INVALIDATED: 2147,
  CLIENT_DISCONNECT: 2148,
  ACCOUNTS_BY_TOKEN_REQ: 2149, ACCOUNTS_BY_TOKEN_RES: 2150,
  REFRESH_TOKEN_REQ: 2173, REFRESH_TOKEN_RES: 2174,
} as const

/**
 * Lista blanca de mensajes que la app puede ENVIAR. Solo lectura + autenticación:
 * aunque hubiera un fallo en el código o un script inyectado, este cliente no puede
 * abrir, modificar ni cerrar órdenes o posiciones.
 */
export const ALLOWED_OUT: ReadonlySet<number> = new Set([
  PT.HEARTBEAT, PT.APP_AUTH_REQ, PT.ACCOUNT_AUTH_REQ, PT.SYMBOLS_LIST_REQ, PT.SYMBOL_BY_ID_REQ,
  PT.TRADER_REQ, PT.DEAL_LIST_REQ, PT.ORDER_LIST_REQ, PT.ACCOUNTS_BY_TOKEN_REQ, PT.REFRESH_TOKEN_REQ,
])
/** Únicos servidores a los que se conecta (TLS). No configurables desde la interfaz. */
export const HOSTS = { live: 'wss://live.ctraderapi.com:5036', demo: 'wss://demo.ctraderapi.com:5036' } as const

export class TradeScopeError extends Error {
  constructor() {
    super('Este token tiene permiso para OPERAR. Por seguridad la app solo acepta tokens de solo lectura: genera uno nuevo en Playground con el permiso «Account info» y revoca el anterior.')
  }
}
/** SCOPE_TRADE = 1 (enum ProtoOAClientPermissionScope); por JSON puede llegar como número o como nombre. */
export const isTradeScope = (s: unknown) => s === 1 || s === 'SCOPE_TRADE'

export interface Credentials {
  clientId: string
  clientSecret: string
  accessToken: string
  refreshToken: string
  autoSync: boolean
}
export const EMPTY_CREDS: Credentials = { clientId: '', clientSecret: '', accessToken: '', refreshToken: '', autoSync: true }
export const loadCreds = () => getKV<Credentials>('ctrader', EMPTY_CREDS)
export const saveCreds = (c: Credentials) => setKV('ctrader', c)

export interface CtAccount {
  ctidTraderAccountId: number
  isLive?: boolean
  traderLogin?: number
  brokerTitleShort?: string
  lastClosingDealTimestamp?: number
}

export interface RawDeal {
  dealId: number
  orderId: number
  positionId: number
  volume: number
  filledVolume: number
  symbolId: number
  createTimestamp: number
  executionTimestamp: number
  executionPrice?: number
  tradeSide: number | string // 1 BUY, 2 SELL (o el nombre del enum)
  dealStatus: number | string // 2 FILLED, 3 PARTIALLY_FILLED
  commission?: number
  moneyDigits?: number
  label?: string
  comment?: string
  closePositionDetail?: {
    entryPrice: number
    grossProfit: number
    swap: number
    commission: number
    balance: number
    closedVolume?: number
    moneyDigits?: number
    pnlConversionFee?: number
  }
}

type Msg = { clientMsgId?: string; payloadType: number; payload?: Record<string, unknown> }

export class CTraderError extends Error {
  code: string
  constructor(code: string, description?: string) {
    super(description ? `${code}: ${description}` : code)
    this.code = code
  }
}

export class CTraderClient {
  private ws?: WebSocket
  private pending = new Map<string, { resolve: (m: Msg) => void; reject: (e: Error) => void; expect: number }>()
  private hb?: number
  private seq = 0
  onEvent?: (m: Msg) => void
  onClose?: () => void
  readonly host: string

  constructor(live: boolean) {
    this.host = live ? HOSTS.live : HOSTS.demo
  }

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.host)
      this.ws = ws
      const t = setTimeout(() => reject(new Error('Tiempo de conexión agotado con cTrader')), 15000)
      ws.onopen = () => {
        clearTimeout(t)
        this.hb = window.setInterval(() => this.raw({ payloadType: PT.HEARTBEAT, payload: {} }), 10000)
        resolve()
      }
      ws.onerror = () => { clearTimeout(t); reject(new Error('No se pudo conectar con cTrader (revisa tu conexión)')) }
      ws.onclose = () => {
        clearInterval(this.hb)
        for (const p of this.pending.values()) p.reject(new Error('Conexión cerrada por cTrader'))
        this.pending.clear()
        this.onClose?.()
      }
      ws.onmessage = (ev) => {
        let m: Msg
        try { m = JSON.parse(ev.data) } catch { return }
        const p = m.clientMsgId ? this.pending.get(m.clientMsgId) : undefined
        if (p) {
          this.pending.delete(m.clientMsgId!)
          if (m.payloadType === PT.ERROR_RES || (m.payload && 'errorCode' in m.payload && m.payloadType !== p.expect)) {
            const pl = m.payload as { errorCode: string; description?: string }
            p.reject(new CTraderError(pl.errorCode, pl.description))
          } else p.resolve(m)
        } else if (m.payloadType !== PT.HEARTBEAT) this.onEvent?.(m)
      }
    })
  }

  private raw(m: Msg) {
    if (!ALLOWED_OUT.has(m.payloadType)) throw new Error(`Mensaje ${m.payloadType} bloqueado: la app es de solo lectura`)
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m))
  }

  request(payloadType: number, payload: Record<string, unknown>, expect: number, timeout = 30000): Promise<Msg> {
    const clientMsgId = `m${++this.seq}`
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => { this.pending.delete(clientMsgId); reject(new Error('cTrader no respondió a tiempo')) }, timeout)
      this.pending.set(clientMsgId, {
        resolve: (m) => { clearTimeout(t); resolve(m) },
        reject: (e) => { clearTimeout(t); reject(e) },
        expect,
      })
      try { this.raw({ clientMsgId, payloadType, payload }) } catch (e) { this.pending.delete(clientMsgId); clearTimeout(t); reject(e) }
    })
  }

  close() { clearInterval(this.hb); this.ws?.close() }
  get open() { return this.ws?.readyState === WebSocket.OPEN }

  authApp(c: Credentials) {
    return this.request(PT.APP_AUTH_REQ, { clientId: c.clientId.trim(), clientSecret: c.clientSecret.trim() }, PT.APP_AUTH_RES)
  }
  /** Cuentas del token. Rechaza tokens con permiso de operar (TradeScopeError). */
  async accounts(accessToken: string): Promise<CtAccount[]> {
    const r = await this.request(PT.ACCOUNTS_BY_TOKEN_REQ, { accessToken }, PT.ACCOUNTS_BY_TOKEN_RES)
    if (isTradeScope(r.payload?.permissionScope)) throw new TradeScopeError()
    return ((r.payload?.ctidTraderAccount as CtAccount[]) ?? []).map((a) => ({ ...a, ctidTraderAccountId: Number(a.ctidTraderAccountId) }))
  }
  authAccount(id: number, accessToken: string) {
    return this.request(PT.ACCOUNT_AUTH_REQ, { ctidTraderAccountId: id, accessToken }, PT.ACCOUNT_AUTH_RES)
  }
  async refresh(refreshToken: string) {
    const r = await this.request(PT.REFRESH_TOKEN_REQ, { refreshToken }, PT.REFRESH_TOKEN_RES)
    return r.payload as { accessToken: string; refreshToken: string; expiresIn: number }
  }
  async trader(id: number) {
    const r = await this.request(PT.TRADER_REQ, { ctidTraderAccountId: id }, PT.TRADER_RES)
    const t = r.payload?.trader as { balance: number; moneyDigits?: number; traderLogin?: number }
    return { balance: t.balance / 10 ** (t.moneyDigits ?? 2), traderLogin: t.traderLogin }
  }
  async symbolNames(id: number) {
    const r = await this.request(PT.SYMBOLS_LIST_REQ, { ctidTraderAccountId: id, includeArchivedSymbols: true }, PT.SYMBOLS_LIST_RES)
    const m = new Map<number, string>()
    for (const s of (r.payload?.symbol as { symbolId: number; symbolName?: string }[]) ?? []) m.set(Number(s.symbolId), s.symbolName ?? String(s.symbolId))
    for (const s of (r.payload?.archivedSymbol as { symbolId: number; name: string }[]) ?? []) if (!m.has(Number(s.symbolId))) m.set(Number(s.symbolId), s.name)
    return m
  }
  async lotSizes(id: number, symbolIds: number[]) {
    const m = new Map<number, number>()
    if (!symbolIds.length) return m
    const r = await this.request(PT.SYMBOL_BY_ID_REQ, { ctidTraderAccountId: id, symbolId: symbolIds }, PT.SYMBOL_BY_ID_RES)
    for (const s of (r.payload?.symbol as { symbolId: number; lotSize?: number }[]) ?? []) if (s.lotSize) m.set(Number(s.symbolId), s.lotSize)
    return m
  }
  /** Historial de órdenes (de él salen el SL, el TP y el motivo de cierre). Mismo troceo que los deals. */
  async orders(id: number, from: number, to: number): Promise<RawOrder[]> {
    const WEEK = 7 * 864e5
    const all = new Map<number, RawOrder>()
    for (let a = from; a < to; a += WEEK) {
      let b = Math.min(a + WEEK, to)
      for (;;) {
        const r = await this.request(PT.ORDER_LIST_REQ, { ctidTraderAccountId: id, fromTimestamp: a, toTimestamp: b }, PT.ORDER_LIST_RES)
        const list = (r.payload?.order as RawOrder[]) ?? []
        for (const o of list) all.set(Number(o.orderId), o)
        if (!r.payload?.hasMore || !list.length) break
        const minTs = Math.min(...list.map((o) => Number(o.utcLastUpdateTimestamp ?? a)))
        if (minTs <= a) break
        b = minTs
        await sleep(250)
      }
      await sleep(220)
    }
    return [...all.values()]
  }

  /** Descarga todos los deals en ventanas de 7 días (límite de la API) respetando hasMore. */
  async deals(id: number, from: number, to: number, onProgress?: (pct: number) => void): Promise<RawDeal[]> {
    const WEEK = 7 * 864e5
    const all = new Map<number, RawDeal>()
    for (let a = from; a < to; a += WEEK) {
      let b = Math.min(a + WEEK, to)
      for (;;) {
        const r = await this.request(PT.DEAL_LIST_REQ, { ctidTraderAccountId: id, fromTimestamp: a, toTimestamp: b }, PT.DEAL_LIST_RES)
        const list = (r.payload?.deal as RawDeal[]) ?? []
        for (const d of list) all.set(Number(d.dealId), d)
        if (!r.payload?.hasMore || !list.length) break
        const minTs = Math.min(...list.map((d) => Number(d.executionTimestamp)))
        if (minTs <= a) break
        b = minTs // pide lo que falta de la ventana
        await sleep(250)
      }
      onProgress?.(Math.min(1, (a + WEEK - from) / (to - from)))
      await sleep(220) // ~5 peticiones históricas/seg como máximo
    }
    return [...all.values()]
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

const isBuy = (s: number | string) => s === 1 || s === 'BUY'
const isFilled = (s: number | string) => s === 2 || s === 3 || s === 'FILLED' || s === 'PARTIALLY_FILLED'

export interface RawOrder {
  orderId: number
  positionId?: number
  orderType: number | string // 1 MARKET … 4 STOP_LOSS_TAKE_PROFIT
  orderStatus: number | string // 2 FILLED
  closingOrder?: boolean
  executionPrice?: number
  stopLoss?: number
  takeProfit?: number
  relativeStopLoss?: number
  relativeTakeProfit?: number
  isStopOut?: boolean
  utcLastUpdateTimestamp?: number
  tradeData?: { tradeSide?: number | string; openTimestamp?: number }
}

export interface Protection { sl?: number; tp?: number; exitReason?: string }

const isSlTpOrder = (t: number | string) => t === 4 || t === 'STOP_LOSS_TAKE_PROFIT'
const isFilledOrder = (s: number | string) => s === 2 || s === 'ORDER_STATUS_FILLED'
const px = (n: number) => Math.round(n * 1e5) / 1e5

/**
 * SL y TP iniciales de cada posición (de la primera orden que los lleve, absolutos o relativos)
 * y motivo de cierre: orden SL/TP ejecutada → «Stop loss» o «Take profit» según el lado; stop out; o manual.
 */
export function protections(orders: RawOrder[], trades: Pick<BuiltTrade, 'positionId' | 'side' | 'entryPrice'>[]) {
  const byPos = new Map<number, RawOrder[]>()
  for (const o of orders) {
    if (o.positionId === undefined) continue
    const k = Number(o.positionId)
    if (!byPos.has(k)) byPos.set(k, [])
    byPos.get(k)!.push(o)
  }
  const out = new Map<number, Protection>()
  for (const t of trades) {
    const os = (byPos.get(t.positionId) ?? []).sort((a, b) => Number(a.utcLastUpdateTimestamp ?? 0) - Number(b.utcLastUpdateTimestamp ?? 0))
    if (!os.length) continue
    const buy = t.side === 'BUY'
    const p: Protection = {}
    for (const o of os) {
      if (p.sl === undefined) {
        if (o.stopLoss) p.sl = px(o.stopLoss)
        else if (o.relativeStopLoss && t.entryPrice) p.sl = px(buy ? t.entryPrice - o.relativeStopLoss / 1e5 : t.entryPrice + o.relativeStopLoss / 1e5)
      }
      if (p.tp === undefined) {
        if (o.takeProfit) p.tp = px(o.takeProfit)
        else if (o.relativeTakeProfit && t.entryPrice) p.tp = px(buy ? t.entryPrice + o.relativeTakeProfit / 1e5 : t.entryPrice - o.relativeTakeProfit / 1e5)
      }
    }
    const closing = os.filter((o) => isFilledOrder(o.orderStatus) && (o.closingOrder || isSlTpOrder(o.orderType)))
    const last = closing[closing.length - 1]
    if (last) {
      if (last.isStopOut) p.exitReason = 'Stop out'
      else if (isSlTpOrder(last.orderType) && last.executionPrice && t.entryPrice) {
        const lost = buy ? last.executionPrice < t.entryPrice : last.executionPrice > t.entryPrice
        p.exitReason = lost ? 'Stop loss' : 'Take profit'
      } else p.exitReason = 'Manual'
    }
    out.set(t.positionId, p)
  }
  return out
}

export interface BuiltTrade {
  positionId: number
  symbolId: number
  side: 'BUY' | 'SELL'
  openTime: number
  closeTime: number
  entryPrice: number
  exitPrice: number
  volumeCents: number
  gross: number
  swap: number
  commission: number
  net: number
  label?: string
  comment?: string
}

const wavg = (xs: { p: number; v: number }[]) => {
  const v = xs.reduce((a, x) => a + x.v, 0)
  return v ? xs.reduce((a, x) => a + x.p * x.v, 0) / v : 0
}
const r2 = (n: number) => Math.round(n * 100) / 100

/**
 * Convierte deals en operaciones cerradas (una por posición).
 * Comisión: se usa la mayor (en valor absoluto) entre la suma de comisiones de todos los deals
 * de la posición y la comisión realizada de closePositionDetail, para no contarla dos veces ni dejar fuera la de apertura.
 */
export function buildTrades(deals: RawDeal[]): BuiltTrade[] {
  const byPos = new Map<number, RawDeal[]>()
  for (const d of deals) {
    if (!isFilled(d.dealStatus)) continue
    const k = Number(d.positionId)
    if (!byPos.has(k)) byPos.set(k, [])
    byPos.get(k)!.push(d)
  }
  const out: BuiltTrade[] = []
  for (const [positionId, ds] of byPos) {
    ds.sort((a, b) => a.executionTimestamp - b.executionTimestamp)
    const opens = ds.filter((d) => !d.closePositionDetail)
    const closes = ds.filter((d) => d.closePositionDetail)
    if (!closes.length) continue // posición aún abierta
    const openVol = opens.reduce((a, d) => a + Number(d.filledVolume), 0)
    const closedVol = closes.reduce((a, d) => a + Number(d.closePositionDetail!.closedVolume ?? d.filledVolume), 0)
    if (opens.length && closedVol < openVol) continue // cerrada a medias: esperar al cierre total
    const md = (d: RawDeal) => 10 ** (d.closePositionDetail?.moneyDigits ?? d.moneyDigits ?? 2)
    const gross = closes.reduce((a, d) => a + d.closePositionDetail!.grossProfit / md(d), 0)
    const swap = closes.reduce((a, d) => a + d.closePositionDetail!.swap / md(d), 0)
    const fee = closes.reduce((a, d) => a + (d.closePositionDetail!.pnlConversionFee ?? 0) / md(d), 0)
    const dealComm = ds.reduce((a, d) => a + (d.commission ?? 0) / 10 ** (d.moneyDigits ?? 2), 0)
    const detailComm = closes.reduce((a, d) => a + d.closePositionDetail!.commission / md(d), 0)
    const commission = (Math.abs(dealComm) >= Math.abs(detailComm) ? dealComm : detailComm) + fee
    const first = opens[0] ?? closes[0]
    const side: 'BUY' | 'SELL' = opens.length ? (isBuy(first.tradeSide) ? 'BUY' : 'SELL') : isBuy(closes[0].tradeSide) ? 'SELL' : 'BUY'
    const entryPrice = opens.length
      ? wavg(opens.map((d) => ({ p: d.executionPrice ?? 0, v: Number(d.filledVolume) })))
      : wavg(closes.map((d) => ({ p: d.closePositionDetail!.entryPrice, v: Number(d.filledVolume) })))
    out.push({
      positionId,
      symbolId: Number(first.symbolId),
      side,
      openTime: Number(first.executionTimestamp),
      closeTime: Number(closes[closes.length - 1].executionTimestamp),
      entryPrice: Math.round(entryPrice * 1e5) / 1e5,
      exitPrice: Math.round(wavg(closes.map((d) => ({ p: d.executionPrice ?? 0, v: Number(d.filledVolume) }))) * 1e5) / 1e5,
      volumeCents: opens.length ? openVol : closedVol,
      gross: r2(gross),
      swap: r2(swap),
      commission: r2(commission),
      net: r2(gross + swap + commission),
      label: first.label,
      comment: first.comment,
    })
  }
  return out.sort((a, b) => a.closeTime - b.closeTime)
}

/** Inserta o actualiza operaciones sin pisar lo que escribiste en el journal. */
export async function upsertTrades(acc: Account, built: BuiltTrade[], names: Map<number, string>, lots: Map<number, number>, prot: Map<number, Protection> = new Map()) {
  let added = 0, updated = 0
  await db.transaction('rw', db.trades, async () => {
    for (const b of built) {
      const id = `ct-${acc.ctidTraderAccountId}-${b.positionId}`
      const existing = await db.trades.get(id)
      const broker: Partial<Trade> = {
        accountId: acc.id,
        source: 'ctrader',
        positionId: b.positionId,
        symbol: (names.get(b.symbolId) ?? String(b.symbolId)).replace('/', ''),
        side: b.side,
        openTime: b.openTime,
        closeTime: b.closeTime,
        entryPrice: b.entryPrice,
        exitPrice: b.exitPrice,
        volumeUnits: b.volumeCents / 100,
        lots: lots.get(b.symbolId) ? r2(b.volumeCents / lots.get(b.symbolId)!) : r2(b.volumeCents / 100 / 100000),
        gross: b.gross,
        commission: b.commission,
        swap: b.swap,
        net: b.net,
        brokerLabel: b.label,
        brokerComment: b.comment,
      }
      const pr = prot.get(b.positionId)
      if (pr?.sl !== undefined) broker.sl = pr.sl
      if (pr?.tp !== undefined) broker.tp = pr.tp
      if (pr?.exitReason) broker.exitReason = pr.exitReason
      const slRisk = riskFromSl({ ...b, sl: broker.sl ?? existing?.sl })
      if (existing) {
        // El riesgo según el SL real sustituye a la estimación, salvo que ya revisaras la operación
        const riskAmount = slRisk && !existing.reviewed ? slRisk : existing.riskAmount
        await db.trades.put({ ...existing, ...broker, riskAmount, updatedAt: Date.now() })
        updated++
      } else {
        const riskAmount = slRisk ?? (acc.startBalance * (acc.riskPerTradePct / 100) || undefined)
        await db.trades.put(newTrade(acc.id, { ...broker, id, riskAmount }))
        added++
      }
    }
  })
  return { added, updated }
}

/** Primera sincronización: todo el historial (hasta 2 años) o desde la fecha de inicio si es anterior. */
export const HISTORY_DAYS = 730
export function syncStart(acc: Pick<Account, 'lastSyncAt' | 'purchaseDate'>, now = Date.now()) {
  if (acc.lastSyncAt) return acc.lastSyncAt - 3 * 864e5
  return Math.min(new Date(acc.purchaseDate).getTime() - 864e5, now - HISTORY_DAYS * 864e5)
}

const SIZES = [2500, 5000, 10000, 15000, 25000, 50000, 100000, 200000]
/** Deduce balance inicial y tamaño a partir del balance actual menos el resultado de todas las operaciones. */
export function inferStart(brokerBalance: number, netSum: number) {
  const start = Math.round((brokerBalance - netSum) * 100) / 100
  const size = SIZES.reduce((best, s) => (Math.abs(s - start) < Math.abs(best - start) ? s : best), SIZES[0])
  return { startBalance: Math.abs(size - start) / size < 0.02 ? size : start, size }
}

export interface SyncResult { account: string; added: number; updated: number; balance?: number; error?: string }

/** cTrader responde esto cuando se pide una cuenta al servidor equivocado (demo/live) o su servidor no está disponible. */
export const isRouteError = (e: unknown) => e instanceof CTraderError && /CANT_ROUTE|ROUTE|NOT_AUTHORIZED|ACCOUNT_NOT_FOUND|CH_CTID_TRADER_ACCOUNT_NOT_FOUND/i.test(e.code)

/** Mensaje claro para el error de una cuenta. */
export function friendlySyncError(e: unknown, triedBoth: boolean) {
  if (isRouteError(e)) {
    return triedBoth
      ? 'cTrader no da acceso a los datos de esta cuenta por Open API (pasa con cuentas cerradas, suspendidas o de un servidor que el broker no abre). Si es una cuenta activa, importa su historial con «Importar CSV».'
      : 'cTrader no encontró la cuenta en este servidor.'
  }
  if (e instanceof TradeScopeError) return e.message
  return e instanceof Error ? e.message : String(e)
}

/** Sincroniza una cuenta ya autorizada en la conexión `c`. */
/** Error con el paso en que ocurrió, para poder diagnosticar a distancia. */
export class StepError extends Error {
  step: string
  cause: unknown
  constructor(step: string, cause: unknown) {
    super(cause instanceof Error ? cause.message : String(cause))
    this.step = step
    this.cause = cause
  }
}
const step = async <T>(name: string, fn: () => Promise<T>): Promise<T> => {
  try { return await fn() } catch (e) { throw e instanceof StepError ? e : new StepError(name, e) }
}
const rootCause = (e: unknown) => (e instanceof StepError ? e.cause : e)

async function syncOne(c: CTraderClient, acc: Account, onStatus: (s: string) => void): Promise<SyncResult> {
  const id = acc.ctidTraderAccountId!
  const names = await step('leer símbolos', () => c.symbolNames(id))
  const from = syncStart(acc)
  const deals = await step('descargar historial', () => c.deals(id, from, Date.now() + 60000, (p) => onStatus(`Descargando operaciones de ${acc.name}… ${Math.round(p * 100)}%`)))
  const built = buildTrades(deals)
  const lots = await step('leer lotes', () => c.lotSizes(id, [...new Set(built.map((b) => b.symbolId))]))
  onStatus(`Leyendo stop loss y take profit de ${acc.name}…`)
  let prot = new Map<number, Protection>()
  try {
    prot = protections(await c.orders(id, from - 30 * 864e5, Date.now() + 60000), built)
  } catch (e) {
    if (!(e instanceof CTraderError)) throw e // si cTrader no da órdenes, se sigue sin SL/TP
  }
  const r = await upsertTrades(acc, built, names, lots, prot)
  const tr = await step('leer balance', () => c.trader(id))
  const patch: Partial<Account> = { lastSyncAt: Date.now(), brokerBalance: tr.balance, traderLogin: tr.traderLogin ?? acc.traderLogin, isLive: acc.isLive }
  if (acc.autoSetup) {
    const all = await db.trades.where('accountId').equals(acc.id).toArray()
    if (all.length) {
      const first = Math.min(...all.map((t) => t.openTime))
      Object.assign(patch, inferStart(tr.balance, all.reduce((s, t) => s + t.net, 0)), { purchaseDate: new Date(first).toISOString().slice(0, 10) })
      const sz = (patch.size ?? acc.size) / 1000
      patch.name = `Funded Hive ${sz}K #${tr.traderLogin ?? acc.traderLogin ?? id}`
      // el riesgo planeado de las operaciones importadas se recalcula con el balance real
      const risk = ((patch.startBalance ?? acc.startBalance) * acc.riskPerTradePct) / 100
      await db.trades.where('accountId').equals(acc.id).modify((t) => { if (t.source === 'ctrader' && !t.reviewed) t.riskAmount = risk })
    }
    patch.autoSetup = false
  }
  await db.accounts.update(acc.id, patch)
  return { account: patch.name ?? acc.name, ...r, balance: tr.balance }
}

/**
 * Sincroniza todas las cuentas vinculadas. Cada cuenta va por separado: si una falla, las demás siguen.
 * Si cTrader dice que una cuenta no está en ese servidor, se reintenta en el otro (demo ↔ live) y se recuerda.
 */
export async function syncAll(onStatus: (s: string) => void): Promise<SyncResult[]> {
  const creds = await loadCreds()
  if (!creds.clientId || !creds.accessToken) throw new Error('Falta configurar la conexión con cTrader')
  const linked = (await db.accounts.toArray()).filter((a) => a.ctidTraderAccountId)
  if (!linked.length) throw new Error('No hay cuentas vinculadas a cTrader')
  const results: SyncResult[] = []
  const pending = new Map<boolean, Account[]>([[false, linked.filter((a) => !a.isLive)], [true, linked.filter((a) => !!a.isLive)]])
  const tried = new Map<number, Set<boolean>>()
  let routeRefreshed = false

  for (let pass = 0; pass < 3; pass++) {
    for (const live of [false, true]) {
      const group = pending.get(live)!
      if (!group.length) continue
      pending.set(live, [])
      const c = new CTraderClient(live)
      onStatus(`Conectando con cTrader (${live ? 'live' : 'demo'})…`)
      await step(`conectar con el servidor ${live ? 'live' : 'demo'}`, () => c.connect()).catch((e) => { throw new Error(`Al conectar con el servidor ${live ? 'live' : 'demo'}: ${e.message}`) })
      try {
        await c.authApp(creds).catch((e) => { throw new Error(`Al autorizar la app (Client ID / Secret): ${e.message}`) })
        // En cada sincronización: el token sigue siendo de solo lectura y sigue dando acceso
        let allowed: CtAccount[]
        try { allowed = await c.accounts(creds.accessToken) } catch (e) {
          if (!isAuthError(e) || !creds.refreshToken) throw new Error(`Al leer tus cuentas con el token (servidor ${live ? 'live' : 'demo'}): ${e instanceof Error ? e.message : e}`)
          await refreshOnce(c, creds); allowed = await c.accounts(creds.accessToken)
        }
        const allowedIds = new Set(allowed.map((a) => a.ctidTraderAccountId))
        for (const acc of group) {
          const id = acc.ctidTraderAccountId!
          if (!tried.has(id)) tried.set(id, new Set())
          tried.get(id)!.add(live)
          if (!allowedIds.has(id)) {
            results.push({ account: acc.name, added: 0, updated: 0, error: 'El token ya no da acceso a esta cuenta. Vuelve a conectar en «cTrader» y marca esta cuenta al autorizar.' })
            continue
          }
          const attempt = async () => {
            onStatus(`Autorizando ${acc.name}…`)
            await step('autorizar la cuenta', () => authWithRefresh(c, id, creds))
            results.push(await syncOne(c, { ...acc, isLive: live }, onStatus))
          }
          try {
            try {
              await attempt()
            } catch (e) {
              // Un token «viejo» también provoca CANT_ROUTE_REQUEST: se renueva una vez y se reintenta aquí mismo
              if (!(isRouteError(rootCause(e)) && creds.refreshToken && !routeRefreshed)) throw e
              routeRefreshed = true
              onStatus('Renovando el acceso a cTrader…')
              await step('renovar el token', () => refreshOnce(c, creds))
              await attempt()
            }
          } catch (e) {
            const why = rootCause(e)
            if (isRouteError(why) && !tried.get(id)!.has(!live)) {
              pending.get(!live)!.push(acc) // probar en el otro servidor
            } else {
              const code = why instanceof CTraderError ? why.code : ''
              const where = e instanceof StepError ? e.step : 'sincronizar'
              const servers = [...tried.get(id)!].map((l) => (l ? 'live' : 'demo')).join(' y ')
              results.push({ account: `${acc.name} (cuenta ${acc.traderLogin ?? id})`, added: 0, updated: 0, error: `${friendlySyncError(why, tried.get(id)!.size > 1)} [Falló al ${where} · servidor ${servers}${code ? ` · ${code}` : ''}]` })
            }
          }
        }
      } finally {
        c.close()
      }
    }
    if (![...pending.values()].some((g) => g.length)) break
  }
  if (results.some((r) => !r.error)) await setKV('lastSync', Date.now())
  return results
}

/**
 * Renovación del token de una sola vez: cTrader invalida el refresh token al usarlo,
 * así que dos renovaciones simultáneas dejarían la conexión sin acceso.
 */
let refreshing: Promise<void> | undefined
async function refreshOnce(c: CTraderClient, creds: Credentials) {
  if (!refreshing) {
    refreshing = (async () => {
      const latest = await loadCreds()
      const t = await c.refresh(latest.refreshToken || creds.refreshToken)
      Object.assign(creds, { accessToken: t.accessToken, refreshToken: t.refreshToken })
      await saveCreds({ ...latest, accessToken: t.accessToken, refreshToken: t.refreshToken })
    })().finally(() => { refreshing = undefined })
  } else {
    await refreshing
    Object.assign(creds, await loadCreds())
    return
  }
  await refreshing
}
const isAuthError = (e: unknown) => e instanceof CTraderError && /TOKEN|AUTH|UNAUTHORIZED/i.test(e.code)

async function authWithRefresh(c: CTraderClient, id: number, creds: Credentials) {
  try {
    await c.authAccount(id, creds.accessToken)
  } catch (e) {
    if (isAuthError(e) && creds.refreshToken) {
      await refreshOnce(c, creds)
      await c.authAccount(id, creds.accessToken)
    } else throw e
  }
}

/** Lista las cuentas a las que da acceso el token (en demo y en live). */
/** Borra las claves de este dispositivo. Revócalas también en openapi.ctrader.com. */
export async function forgetCredentials() {
  await saveCreds({ ...EMPTY_CREDS, autoSync: false })
}

export async function discoverAccounts(creds: Credentials): Promise<CtAccount[]> {
  const c = new CTraderClient(false)
  await c.connect()
  try {
    await c.authApp(creds)
    try {
      return await c.accounts(creds.accessToken)
    } catch (e) {
      if (isAuthError(e) && creds.refreshToken) {
        await refreshOnce(c, creds)
        return await c.accounts(creds.accessToken)
      }
      throw e
    }
  } finally {
    c.close()
  }
}
