import { describe, expect, it } from 'vitest'
import { buildTrades, type RawDeal } from '../src/ctrader'
import { computeStats, ruleStatus, insights } from '../src/stats'
import { newAccount, newTrade } from '../src/db'
import { parseNum, parseDate, parseCsv } from '../src/views/CsvImport'

const base = { orderId: 1, symbolId: 41, createTimestamp: 0, moneyDigits: 2, dealStatus: 2 } as const
const open = (id: number, pos: number, ts: number, side: number, vol: number, price: number, comm: number): RawDeal =>
  ({ ...base, dealId: id, positionId: pos, volume: vol, filledVolume: vol, executionTimestamp: ts, tradeSide: side, executionPrice: price, commission: comm })
const close = (id: number, pos: number, ts: number, side: number, vol: number, price: number, comm: number, gross: number, swap: number, detailComm: number): RawDeal =>
  ({ ...open(id, pos, ts, side, vol, price, comm), closePositionDetail: { entryPrice: 0, grossProfit: gross, swap, commission: detailComm, balance: 0, closedVolume: vol, moneyDigits: 2 } })

describe('buildTrades', () => {
  it('suma comisión de apertura y cierre sin duplicar', () => {
    const t = buildTrades([open(1, 10, 1000, 1, 10000, 2000, -350), close(2, 10, 5000, 2, 10000, 2010, -350, 10000, -120, -350)])
    expect(t).toHaveLength(1)
    expect(t[0]).toMatchObject({ side: 'BUY', gross: 100, swap: -1.2, commission: -7, net: 91.8, entryPrice: 2000, exitPrice: 2010 })
  })
  it('usa la comisión del detalle si incluye ida y vuelta', () => {
    const t = buildTrades([open(1, 11, 1000, 2, 10000, 2000, 0), close(2, 11, 5000, 1, 10000, 1990, 0, 10000, 0, -700)])
    expect(t[0]).toMatchObject({ side: 'SELL', commission: -7, net: 93 })
  })
  it('cierres parciales: espera al cierre total y suma todo', () => {
    const deals = [open(1, 12, 1000, 1, 20000, 100, -200), close(2, 12, 2000, 2, 10000, 101, -100, 5000, 0, -100)]
    expect(buildTrades(deals)).toHaveLength(0)
    deals.push(close(3, 12, 3000, 2, 10000, 103, -100, 15000, 0, -100))
    const [t] = buildTrades(deals)
    expect(t).toMatchObject({ gross: 200, commission: -4, net: 196, exitPrice: 102, closeTime: 3000 })
  })
  it('ignora posiciones abiertas y deals rechazados', () => {
    expect(buildTrades([open(1, 13, 1, 1, 100, 1, 0), { ...close(2, 14, 2, 2, 100, 1, 0, 1, 0, 0), dealStatus: 4 }])).toHaveLength(0)
  })
  it('sin deal de apertura (anterior al rango) deduce la dirección', () => {
    const [t] = buildTrades([close(2, 15, 5000, 2, 10000, 2010, -350, 10000, 0, -350)])
    expect(t.side).toBe('BUY')
  })
})

describe('estadísticas', () => {
  const acc = newAccount({ startBalance: 5000, dailyDDPct: 3, maxDDPct: 10, targetPct: 8 })
  const mk = (net: number, day: number, extra = {}) => newTrade(acc.id, { net, gross: net + 5, commission: -5, openTime: Date.UTC(2026, 10, day, 9), closeTime: Date.UTC(2026, 10, day, 10), ...extra })
  const ts = [mk(100, 2), mk(-50, 2, { mistakes: ['FOMO / entrada tardía'] }), mk(200, 3), mk(-160, 4, { mistakes: ['FOMO / entrada tardía'] }), mk(80, 5)]
  it('calcula KPIs', () => {
    const s = computeStats(ts)
    expect(s.net).toBe(170)
    expect(s.winRate).toBeCloseTo(0.6)
    expect(s.profitFactor).toBeCloseTo(380 / 210)
    expect(s.maxDrawdown).toBe(-160)
    expect(s.commission).toBe(-25)
    expect(s.tradingDays).toBe(4)
  })
  it('reglas de la cuenta', () => {
    const r = ruleStatus(acc, ts, Date.UTC(2026, 10, 4, 12))
    expect(r.balance).toBe(5170)
    expect(r.floor).toBe(4500)
    expect(r.todayPnl).toBe(-160)
    expect(r.breachedDaily).toBe(true) // −160 < −150 (3 % de 5.000)
    expect(ruleStatus(acc, ts.filter((t) => t.net !== -160)).breachedDaily).toBe(false)
    expect(ruleStatus({ ...acc, ddType: 'trailing' }, ts).floor).toBe(4750) // pico 5250 − 500
  })
  it('detecta el error más caro', () => {
    expect(insights(ts)[0].title).toContain('FOMO')
  })
})

describe('CSV', () => {
  it('números y fechas en formato europeo', () => {
    expect(parseNum('1.234,56 €')).toBe(1234.56)
    expect(parseNum('-1,234.5')).toBe(-1234.5)
    expect(new Date(parseDate('05/11/2026 14:30:00')).getMonth()).toBe(10)
    expect(parseCsv('a;b\n"x;1";2\n')).toEqual([['a', 'b'], ['x;1', '2']])
  })
})

import { inferStart, syncStart, HISTORY_DAYS } from '../src/ctrader'
describe('primera sincronización de cuentas que ya tienen operaciones', () => {
  const now = Date.UTC(2026, 10, 29)
  it('una cuenta creada hoy importa el historial completo, no solo desde hoy', () => {
    expect(syncStart({ purchaseDate: '2026-11-29' }, now)).toBe(now - HISTORY_DAYS * 864e5)
  })
  it('si la fecha de inicio es más antigua, empieza ahí', () => {
    expect(syncStart({ purchaseDate: '2024-01-10' }, now)).toBe(new Date('2024-01-10').getTime() - 864e5)
  })
  it('después, solo lo nuevo (con 3 días de margen)', () => {
    expect(syncStart({ purchaseDate: '2026-11-29', lastSyncAt: now }, now)).toBe(now - 3 * 864e5)
  })
  it('deduce el balance inicial y el tamaño', () => {
    expect(inferStart(5230.5, 230.5)).toEqual({ startBalance: 5000, size: 5000 })
    expect(inferStart(9870, -110)).toEqual({ startBalance: 10000, size: 10000 })
  })
})

import { protections, type RawOrder } from '../src/ctrader'
import { riskFromSl } from '../src/stats'
describe('stop loss, take profit y drawdown', () => {
  const o = (x: Partial<RawOrder>): RawOrder => ({ orderId: Math.random(), orderType: 1, orderStatus: 2, utcLastUpdateTimestamp: 1, ...x })
  it('SL y TP absolutos de la orden de apertura y cierre por TP', () => {
    const p = protections([o({ positionId: 1, stopLoss: 1990, takeProfit: 2030 }), o({ positionId: 1, orderType: 4, executionPrice: 2030, utcLastUpdateTimestamp: 2 })], [{ positionId: 1, side: 'BUY', entryPrice: 2000 }])
    expect(p.get(1)).toEqual({ sl: 1990, tp: 2030, exitReason: 'Take profit' })
  })
  it('SL relativo en una venta y cierre por SL', () => {
    const p = protections([o({ positionId: 2, relativeStopLoss: 500000 }), o({ positionId: 2, orderType: 'STOP_LOSS_TAKE_PROFIT', orderStatus: 'ORDER_STATUS_FILLED', executionPrice: 2005, utcLastUpdateTimestamp: 2 })], [{ positionId: 2, side: 'SELL', entryPrice: 2000 }])
    expect(p.get(2)).toMatchObject({ sl: 2005, exitReason: 'Stop loss' })
  })
  it('cierre manual y stop out', () => {
    const p = protections([o({ positionId: 3, closingOrder: true, executionPrice: 2001 }), o({ positionId: 4, closingOrder: true, isStopOut: true, executionPrice: 1900 })], [{ positionId: 3, side: 'BUY', entryPrice: 2000 }, { positionId: 4, side: 'BUY', entryPrice: 2000 }])
    expect(p.get(3)?.exitReason).toBe('Manual')
    expect(p.get(4)?.exitReason).toBe('Stop out')
  })
  it('riesgo en dinero según el SL (sin tablas de contrato)', () => {
    // compra 2000 → 2010 ganó 100: 10 por punto; SL a 1995 = 5 puntos = 50 de riesgo
    expect(riskFromSl({ entryPrice: 2000, exitPrice: 2010, gross: 100, sl: 1995 })).toBe(50)
    expect(riskFromSl({ entryPrice: 2000, exitPrice: 2000, gross: 0, sl: 1995 })).toBeUndefined()
  })
  it('drawdown diario intradía y total', () => {
    const acc = newAccount({ startBalance: 5000, dailyDDPct: 3, maxDDPct: 10 })
    const t = (net: number, h: number, day = 2) => newTrade(acc.id, { net, openTime: Date.UTC(2026, 10, day, h), closeTime: Date.UTC(2026, 10, day, h) })
    // día 2: −100, −60 (mín −160), +200 → cierra +40 pero tocó −160: supera −150
    const ts = [t(-100, 8), t(-60, 9), t(200, 10), t(-30, 9, 3)]
    const r = ruleStatus(acc, ts, Date.UTC(2026, 10, 3, 12))
    expect(r.worstDailyDD).toBe(-160)
    expect(r.worstDailyDDDay).toBe(new Date(Date.UTC(2026, 10, 2, 8)).toISOString().slice(0, 10))
    expect(r.breachedDaily).toBe(true)
    expect(r.todayDD).toBe(-30)
    expect(r.maxTotalDD).toBe(-160)
    expect(r.totalDDNow).toBe(0) // balance 5010 > inicial
    expect(r.peakDDNow).toBe(-30)
  })
})
