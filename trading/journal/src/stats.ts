import type { Account, Trade } from './db'

export const dayKey = (ms: number) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const monthKey = (ms: number) => dayKey(ms).slice(0, 7)

/** Sesión por hora UTC de apertura. */
export function sessionOf(ms: number): string {
  const h = new Date(ms).getUTCHours()
  if (h >= 12 && h < 16) return 'Solape Londres-NY'
  if (h >= 7 && h < 12) return 'Londres'
  if (h >= 16 && h < 21) return 'Nueva York'
  return 'Asia'
}

export const WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

/**
 * Riesgo real en dinero según el stop loss: distancia entrada→SL × (dinero por unidad de precio),
 * donde el dinero por unidad sale del propio resultado bruto de la operación. Sin tablas de contrato.
 */
export function riskFromSl(t: Pick<Trade, 'sl' | 'entryPrice' | 'exitPrice' | 'gross'>) {
  if (!t.sl || !t.entryPrice || !t.exitPrice || t.exitPrice === t.entryPrice || !t.gross) return undefined
  const perUnit = Math.abs(t.gross / (t.exitPrice - t.entryPrice))
  const r = Math.abs(t.entryPrice - t.sl) * perUnit
  return r > 0 ? Math.round(r * 100) / 100 : undefined
}

/** Peor caída dentro de cada día (sobre operaciones cerradas en orden): 0 o negativa. */
export function intradayDrawdowns(trades: Trade[]) {
  const m = new Map<string, { cum: number; low: number }>()
  for (const t of sortByClose(trades)) {
    const k = dayKey(t.closeTime)
    const d = m.get(k) ?? { cum: 0, low: 0 }
    d.cum += t.net
    d.low = Math.min(d.low, d.cum)
    m.set(k, d)
  }
  return new Map([...m].map(([k, v]) => [k, v.low]))
}

export const rMultiple = (t: Trade) => (t.riskAmount && t.riskAmount > 0 ? t.net / t.riskAmount : undefined)

export interface Stats {
  count: number
  wins: number
  losses: number
  breakeven: number
  winRate: number
  net: number
  grossProfit: number // suma de operaciones ganadoras (netas)
  grossLoss: number // suma de perdedoras (negativa)
  brokerGross: number // P&L bruto antes de costes
  commission: number
  swap: number
  costPctOfGross: number // costes / bruto ganado
  profitFactor: number
  avgWin: number
  avgLoss: number
  payoff: number
  expectancy: number
  avgR?: number
  totalR?: number
  rCount: number
  largestWin: number
  largestLoss: number
  maxWinStreak: number
  maxLossStreak: number
  maxDrawdown: number // en dinero, negativo
  avgHoldWinMin: number
  avgHoldLossMin: number
  tradingDays: number
  greenDays: number
  bestDay: number
  worstDay: number
  planRate?: number // % de operaciones con el plan cumplido (sobre las evaluadas)
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
const avg = (xs: number[]) => (xs.length ? sum(xs) / xs.length : 0)

export function sortByClose(trades: Trade[]) {
  return [...trades].sort((a, b) => a.closeTime - b.closeTime)
}

export function computeStats(input: Trade[]): Stats {
  const trades = sortByClose(input)
  const wins = trades.filter((t) => t.net > 0)
  const losses = trades.filter((t) => t.net < 0)
  const grossProfit = sum(wins.map((t) => t.net))
  const grossLoss = sum(losses.map((t) => t.net))
  const net = grossProfit + grossLoss
  const commission = sum(trades.map((t) => t.commission))
  const swap = sum(trades.map((t) => t.swap))
  const brokerGross = sum(trades.map((t) => t.gross))
  const rs = trades.map(rMultiple).filter((r): r is number => r !== undefined)

  let ws = 0, ls = 0, maxWs = 0, maxLs = 0
  let eq = 0, peak = 0, maxDD = 0
  for (const t of trades) {
    if (t.net > 0) { ws++; ls = 0 } else if (t.net < 0) { ls++; ws = 0 } else { ws = 0; ls = 0 }
    maxWs = Math.max(maxWs, ws); maxLs = Math.max(maxLs, ls)
    eq += t.net; peak = Math.max(peak, eq); maxDD = Math.min(maxDD, eq - peak)
  }

  const days = dailyPnl(trades)
  const dayVals = [...days.values()]
  const evaluated = trades.filter((t) => t.followedPlan !== null)
  const avgWin = avg(wins.map((t) => t.net))
  const avgLoss = avg(losses.map((t) => t.net))
  const holdMin = (t: Trade) => (t.closeTime - t.openTime) / 60000

  return {
    count: trades.length,
    wins: wins.length,
    losses: losses.length,
    breakeven: trades.length - wins.length - losses.length,
    winRate: trades.length ? wins.length / trades.length : 0,
    net,
    grossProfit,
    grossLoss,
    brokerGross,
    commission,
    swap,
    costPctOfGross: brokerGross > 0 ? -(commission + swap) / brokerGross : 0,
    profitFactor: grossLoss < 0 ? grossProfit / -grossLoss : grossProfit > 0 ? Infinity : 0,
    avgWin,
    avgLoss,
    payoff: avgLoss < 0 ? avgWin / -avgLoss : 0,
    expectancy: trades.length ? net / trades.length : 0,
    avgR: rs.length ? avg(rs) : undefined,
    totalR: rs.length ? sum(rs) : undefined,
    rCount: rs.length,
    largestWin: wins.length ? Math.max(...wins.map((t) => t.net)) : 0,
    largestLoss: losses.length ? Math.min(...losses.map((t) => t.net)) : 0,
    maxWinStreak: maxWs,
    maxLossStreak: maxLs,
    maxDrawdown: maxDD,
    avgHoldWinMin: avg(wins.map(holdMin)),
    avgHoldLossMin: avg(losses.map(holdMin)),
    tradingDays: days.size,
    greenDays: dayVals.filter((v) => v > 0).length,
    bestDay: dayVals.length ? Math.max(...dayVals) : 0,
    worstDay: dayVals.length ? Math.min(...dayVals) : 0,
    planRate: evaluated.length ? evaluated.filter((t) => t.followedPlan).length / evaluated.length : undefined,
  }
}

export function dailyPnl(trades: Trade[]) {
  const m = new Map<string, number>()
  for (const t of trades) m.set(dayKey(t.closeTime), (m.get(dayKey(t.closeTime)) ?? 0) + t.net)
  return m
}

export interface Group {
  key: string
  count: number
  net: number
  winRate: number
  expectancy: number
}

export function groupBy(trades: Trade[], keyFn: (t: Trade) => string | string[] | undefined): Group[] {
  const m = new Map<string, Trade[]>()
  for (const t of trades) {
    const k = keyFn(t)
    const keys = Array.isArray(k) ? k : k ? [k] : []
    for (const key of keys) {
      if (!m.has(key)) m.set(key, [])
      m.get(key)!.push(t)
    }
  }
  return [...m.entries()]
    .map(([key, ts]) => {
      const net = sum(ts.map((t) => t.net))
      return { key, count: ts.length, net, winRate: ts.filter((t) => t.net > 0).length / ts.length, expectancy: net / ts.length }
    })
    .sort((a, b) => b.net - a.net)
}

export function equityCurve(trades: Trade[], start = 0) {
  let eq = start
  return sortByClose(trades).map((t, i) => {
    eq += t.net
    return { i: i + 1, time: t.closeTime, equity: Math.round(eq * 100) / 100, net: t.net }
  })
}

/** Estado de las reglas de la cuenta de fondeo, calculado sobre operaciones cerradas. */
export function ruleStatus(acc: Account, trades: Trade[], now = Date.now()) {
  const ts = sortByClose(trades)
  const start = acc.startBalance
  let bal = start, peak = start, minBalance = start, maxPeakDD = 0
  for (const t of ts) { bal += t.net; peak = Math.max(peak, bal); minBalance = Math.min(minBalance, bal); maxPeakDD = Math.min(maxPeakDD, bal - peak) }
  const target = start * (1 + acc.targetPct / 100)
  const ddAmount = start * (acc.maxDDPct / 100)
  // Trailing: el suelo sube con el pico de balance y se congela al llegar al balance inicial.
  const floor = acc.ddType === 'trailing' ? Math.min(peak - ddAmount, start) : start - ddAmount
  const days = dailyPnl(ts)
  const today = days.get(dayKey(now)) ?? 0
  const dailyLimit = -start * (acc.dailyDDPct / 100)
  const worstDay = Math.min(0, ...days.values())
  const idd = intradayDrawdowns(ts)
  let worstDailyDD = 0, worstDailyDDDay = ''
  for (const [k, v] of idd) if (v < worstDailyDD) { worstDailyDD = v; worstDailyDDDay = k }
  const todayDD = idd.get(dayKey(now)) ?? 0
  const breachedDaily = acc.dailyDDPct > 0 && worstDailyDD <= dailyLimit
  const breachedMax = minBalance <= floor && acc.maxDDPct > 0
  return {
    balance: bal,
    profit: bal - start,
    profitPct: (bal - start) / start,
    target,
    targetProgress: acc.targetPct > 0 ? Math.max(0, (bal - start) / (target - start)) : 0,
    floor,
    roomToFloor: bal - floor,
    todayPnl: today,
    dailyLimit,
    dailyRoom: today - dailyLimit,
    worstDay,
    /** Drawdown diario: peor caída dentro de un día (hoy y el máximo histórico). */
    todayDD,
    worstDailyDD,
    worstDailyDDDay,
    /** Drawdown total: bajo el balance inicial (lo que mide la regla estática) y desde el pico. */
    totalDDNow: Math.min(0, bal - start),
    maxTotalDD: Math.min(0, minBalance - start),
    peakDDNow: bal - peak,
    maxPeakDD,
    breachedDaily,
    breachedMax,
    tradingDays: days.size,
    daysLeftMin: Math.max(0, acc.minDays - days.size),
    riskPerTrade: start * (acc.riskPerTradePct / 100),
  }
}

export interface Insight {
  tone: 'bad' | 'good' | 'info'
  title: string
  detail: string
}

const money = (n: number) => `${n < 0 ? '−' : ''}${Math.abs(n).toLocaleString('es-ES', { maximumFractionDigits: 0 })}`

/** Diagnóstico automático: detecta dónde se pierde dinero. */
export function insights(trades: Trade[]): Insight[] {
  const out: Insight[] = []
  if (trades.length < 5) return out
  const s = computeStats(trades)

  const mistakes = groupBy(trades, (t) => t.mistakes).sort((a, b) => a.net - b.net)
  const clean = trades.filter((t) => t.mistakes.length === 0)
  if (mistakes.length && mistakes[0].net < 0) {
    const m = mistakes[0]
    out.push({ tone: 'bad', title: `Tu error más caro: «${m.key}»`, detail: `${m.count} operaciones, ${money(m.net)} en total (${money(m.expectancy)} por operación).` })
  }
  const withMistake = trades.filter((t) => t.mistakes.length > 0)
  if (withMistake.length >= 3 && clean.length >= 3) {
    const a = computeStats(clean).expectancy, b = computeStats(withMistake).expectancy
    out.push({ tone: b < a ? 'bad' : 'info', title: 'Operaciones limpias vs. con errores', detail: `Sin errores ganas ${money(a)} por operación; con algún error, ${money(b)}. Coste total de los errores: ${money(computeStats(withMistake).net)}.` })
  }

  const plan = trades.filter((t) => t.followedPlan === true), noPlan = trades.filter((t) => t.followedPlan === false)
  if (plan.length >= 3 && noPlan.length >= 2) {
    const a = computeStats(plan), b = computeStats(noPlan)
    out.push({ tone: b.expectancy < a.expectancy ? 'bad' : 'info', title: 'Cumplir el plan paga', detail: `Con plan: ${Math.round(a.winRate * 100)}% acierto y ${money(a.expectancy)}/op. Sin plan: ${Math.round(b.winRate * 100)}% y ${money(b.expectancy)}/op.` })
  }

  const sess = groupBy(trades, (t) => sessionOf(t.openTime)).filter((g) => g.count >= 3)
  if (sess.length > 1) {
    const worst = sess[sess.length - 1], best = sess[0]
    if (worst.net < 0) out.push({ tone: 'bad', title: `Pierdes en la sesión de ${worst.key}`, detail: `${worst.count} operaciones, ${money(worst.net)}. Tu mejor sesión es ${best.key} (${money(best.net)}).` })
  }
  const wd = groupBy(trades, (t) => WEEKDAYS[new Date(t.openTime).getDay()]).filter((g) => g.count >= 3)
  if (wd.length > 1 && wd[wd.length - 1].net < 0) {
    const w = wd[wd.length - 1]
    out.push({ tone: 'bad', title: `El ${w.key} es tu peor día`, detail: `${w.count} operaciones, ${money(w.net)}, ${Math.round(w.winRate * 100)}% de acierto.` })
  }
  const sym = groupBy(trades, (t) => t.symbol).filter((g) => g.count >= 3)
  if (sym.length > 1 && sym[sym.length - 1].net < 0) {
    const w = sym[sym.length - 1]
    out.push({ tone: 'bad', title: `${w.key} te resta dinero`, detail: `${w.count} operaciones, ${money(w.net)}.` })
  }

  if (s.avgHoldLossMin > s.avgHoldWinMin * 1.5 && s.losses >= 3 && s.wins >= 3) {
    out.push({ tone: 'bad', title: 'Mantienes las perdedoras más que las ganadoras', detail: `Perdedoras: ${Math.round(s.avgHoldLossMin)} min de media; ganadoras: ${Math.round(s.avgHoldWinMin)} min. Señal de esperar a que «vuelva».` })
  }
  if (s.payoff > 0 && s.payoff < 1 && s.winRate < 0.6) {
    out.push({ tone: 'bad', title: 'Tus pérdidas medias superan a tus ganancias medias', detail: `Ratio ${s.payoff.toFixed(2)} con ${Math.round(s.winRate * 100)}% de acierto: necesitas dejar correr más o cortar antes.` })
  }

  // Venganza: operación abierta < 15 min después de cerrar una pérdida
  const sorted = [...trades].sort((a, b) => a.openTime - b.openTime)
  const revenge: Trade[] = []
  for (let i = 1; i < sorted.length; i++) {
    const prevLoss = sorted.slice(0, i).filter((p) => p.net < 0 && p.closeTime <= sorted[i].openTime && sorted[i].openTime - p.closeTime < 15 * 60000)
    if (prevLoss.length) revenge.push(sorted[i])
  }
  if (revenge.length >= 2) {
    const r = computeStats(revenge)
    out.push({ tone: r.net < 0 ? 'bad' : 'info', title: 'Operas justo después de perder', detail: `${revenge.length} operaciones abiertas menos de 15 min tras una pérdida: ${money(r.net)}, ${Math.round(r.winRate * 100)}% de acierto.` })
  }

  // Sobreoperar: días con más operaciones que tu mediana
  const perDay = new Map<string, Trade[]>()
  for (const t of trades) { const k = dayKey(t.openTime); perDay.set(k, [...(perDay.get(k) ?? []), t]) }
  const busy = [...perDay.values()].filter((d) => d.length >= 4).flat()
  if (busy.length >= 4) {
    const b = computeStats(busy)
    if (b.expectancy < s.expectancy) out.push({ tone: 'bad', title: 'Los días de 4+ operaciones te salen peor', detail: `En esos días: ${money(b.expectancy)}/op frente a ${money(s.expectancy)}/op de media.` })
  }

  if (s.costPctOfGross > 0.15) {
    out.push({ tone: 'bad', title: 'Las comisiones se comen tu ventaja', detail: `Comisiones + swap = ${Math.round(s.costPctOfGross * 100)}% de tu beneficio bruto.` })
  }
  const unreviewed = trades.filter((t) => !t.reviewed).length
  if (unreviewed > 0) out.push({ tone: 'info', title: `${unreviewed} operaciones sin revisar`, detail: 'Anota setup, emoción y errores: el diagnóstico mejora con cada revisión.' })
  if (s.profitFactor > 1.5 && s.count >= 10) out.push({ tone: 'good', title: 'Ventaja positiva', detail: `Profit factor ${s.profitFactor.toFixed(2)} en ${s.count} operaciones.` })
  return out
}
