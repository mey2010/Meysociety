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
