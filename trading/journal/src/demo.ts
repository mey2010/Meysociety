/** Datos de ejemplo para la versión de demostración (solo se compila con VITE_DEMO=1). */
import { db, newAccount, newTrade } from './db'

export async function seedDemo() {
  // Los datos de ejemplo se regeneran cuando cambia su versión
  const DEMO_VERSION = 2
  if ((await db.kv.get('demoVersion'))?.value === DEMO_VERSION) return
  await Promise.all([db.accounts.clear(), db.trades.clear(), db.payouts.clear(), db.shots.clear()])
  await db.kv.put({ key: 'demoVersion', value: DEMO_VERSION })
  const acc = newAccount({ id: 'demo-a1', name: 'Funded Hive 5K · Fase 1', fee: 49, purchaseDate: '2026-10-01', traderLogin: 3087654 })
  await db.accounts.bulkPut([acc, newAccount({ id: 'demo-a0', name: 'Funded Hive 10K (perdida)', status: 'suspendida', fee: 89, purchaseDate: '2026-09-02', size: 10000, startBalance: 10000 })])
  const setups = ['Ruptura', 'Pullback', 'Liquidez / barrida', 'Rango']
  const mist = ['FOMO / entrada tardía', 'Moví el stop', 'Trade de venganza', 'Sobreoperar', 'Fuera de mi horario']
  let seed = 7
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280
  const now = new Date()
  const trades = []
  for (let i = 0; i < 64; i++) {
    const day = new Date(now.getFullYear(), now.getMonth() - 1, 1 + Math.floor(i * 0.85) + 1)
    if (day.getDay() === 0) day.setDate(day.getDate() + 1)
    if (day.getDay() === 6) day.setDate(day.getDate() + 2)
    if (day > now) break
    const h = [3, 8, 9, 10, 14, 15, 16, 20][Math.floor(rnd() * 8)]
    const open = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, Math.floor(rnd() * 60)).getTime()
    const r = rnd()
    const gross = r < 0.06 ? 0 : r < 0.55 ? 30 + rnd() * 90 : -(25 + rnd() * 60)
    const bad = gross < 0 && rnd() < 0.7 ? [mist[Math.floor(rnd() * mist.length)]] : []
    const commission = -Math.round((3 + rnd() * 4) * 100) / 100
    const price = Math.round((2650 + rnd() * 40) * 100) / 100
    const side = rnd() < 0.5 ? 'BUY' : 'SELL'
    const dir = side === 'BUY' ? 1 : -1
    trades.push(newTrade(acc.id, {
      id: `demo-t${i}`, source: 'ctrader', positionId: 9000 + i, symbol: rnd() < 0.75 ? 'XAUUSD' : 'EURUSD', side,
      openTime: open, closeTime: open + (gross > 0 ? 40 : 95) * 60000 * (0.4 + rnd()), entryPrice: price, exitPrice: Math.round((price + dir * gross / 50) * 100) / 100,
      sl: Math.round((price - dir * 5) * 100) / 100, tp: Math.round((price + dir * 10) * 100) / 100,
      exitReason: gross > 60 ? 'Take profit' : gross < -50 ? 'Stop loss' : 'Manual',
      volumeUnits: 50, lots: 0.5, gross: Math.round(gross * 100) / 100, commission, swap: rnd() < 0.2 ? -1.4 : 0,
      net: Math.round((gross + commission) * 100) / 100, riskAmount: 50, setup: setups[Math.floor(rnd() * 4)], timeframe: 'M15',
      emotionBefore: bad.length ? 'Impaciente' : 'Tranquilo', followedPlan: bad.length ? false : i % 5 ? true : null,
      rating: gross > 0 ? 4 : 2, mistakes: bad, reviewed: i % 4 !== 0,
    }))
  }
  await db.trades.bulkPut(trades)
  await db.payouts.put({ id: 'demo-p1', date: new Date().toISOString().slice(0, 10), accountId: acc.id, amount: 180, note: 'Primer pago' })
}
