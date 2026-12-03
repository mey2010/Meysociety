import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, getKV, setKV, type Account, type Trade } from '../db'
import { computeStats, dailyPnl, dayKey, groupBy, insights, monthKey, sessionOf } from '../stats'
import { AlertGlyph, HBars, I, Kpi } from '../ui'
import { fmtDateTime, fmtMoney, fmtNum, fmtPct, monthLabel, pnlClass } from '../util'

function Delta({ a, b, money, cur }: { a: number; b: number; money?: boolean; cur: string }) {
  const d = a - b
  if (!Number.isFinite(d) || (a === 0 && b === 0)) return null
  return <span className={pnlClass(d)} style={{ fontSize: 11.5 }}>{d >= 0 ? '▲' : '▼'} {money ? fmtMoney(Math.abs(d), cur) : fmtPct(Math.abs(d), 0)} vs mes ant.</span>
}

export function Calendar({ month, trades }: { month: string; trades: Trade[] }) {
  const [y, m] = month.split('-').map(Number)
  const days = dailyPnl(trades)
  const counts = new Map<string, number>()
  for (const t of trades) counts.set(dayKey(t.closeTime), (counts.get(dayKey(t.closeTime)) ?? 0) + 1)
  const first = new Date(y, m - 1, 1)
  const offset = (first.getDay() + 6) % 7
  const n = new Date(y, m, 0).getDate()
  const max = Math.max(1, ...[...days.values()].map(Math.abs))
  const cells = [...Array(offset).fill(null), ...Array.from({ length: n }, (_, i) => i + 1)]
  const today = dayKey(Date.now())
  // Total semanal
  return (
    <div className="cal">
      {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => <div key={d} className="h">{d}</div>)}
      {cells.map((d, i) => {
        if (d === null) return <div key={i} className="d x" />
        const k = `${month}-${String(d).padStart(2, '0')}`
        const v = days.get(k)
        const a = v === undefined ? 0 : 0.1 + (Math.abs(v) / max) * 0.4
        const bg = v === undefined ? undefined : v >= 0 ? `rgba(47,212,138,${a})` : `rgba(255,92,108,${a})`
        return (
          <div key={i} className={`d ${k === today ? 'today' : ''}`} style={{ background: bg, borderColor: bg ? 'transparent' : undefined }}>
            <span className="n">{d}</span>
            {v !== undefined && <span className={`p ${pnlClass(v)}`}>{v > 0 ? '+' : v < 0 ? '−' : ''}{Math.round(Math.abs(v)).toLocaleString('es-ES')}</span>}
            {v !== undefined && <span className="c">{counts.get(k)} op.</span>}
          </div>
        )
      })}
    </div>
  )
}

export function Monthly({ trades, accounts, cur, onOpen }: { trades: Trade[]; accounts: Account[]; cur: string; onOpen: (t: Trade) => void }) {
  const months = useMemo(() => {
    const set = new Set(trades.map((t) => monthKey(t.closeTime)))
    set.add(monthKey(Date.now()))
    return [...set].sort().reverse()
  }, [trades])
  const [month, setMonth] = useState(months[0])
  const [plan, setPlan] = useState('')
  useEffect(() => { getKV(`plan-${month}`, '').then(setPlan) }, [month])

  const prevKey = (() => { const [y, m] = month.split('-').map(Number); return monthKey(new Date(y, m - 2, 1).getTime()) })()
  const mt = useMemo(() => trades.filter((t) => monthKey(t.closeTime) === month), [trades, month])
  const pt = useMemo(() => trades.filter((t) => monthKey(t.closeTime) === prevKey), [trades, prevKey])
  const s = computeStats(mt), p = computeStats(pt)
  const ins = insights(mt)

  const ids = new Set(accounts.map((a) => a.id))
  const expenses = useLiveQuery(() => db.expenses.toArray(), []) ?? []
  const payouts = useLiveQuery(() => db.payouts.toArray(), []) ?? []
  const fees = accounts.filter((a) => a.purchaseDate.startsWith(month)).reduce((x, a) => x + a.fee, 0)
  const exp = expenses.filter((e) => e.date.startsWith(month) && (!e.accountId || ids.has(e.accountId))).reduce((x, e) => x + e.amount, 0)
  const pay = payouts.filter((e) => e.date.startsWith(month) && ids.has(e.accountId)).reduce((x, e) => x + e.amount, 0)

  const weeks = useMemo(() => {
    const m = new Map<string, Trade[]>()
    for (const t of mt) {
      const d = new Date(t.closeTime); const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7))
      const k = dayKey(monday.getTime()); m.set(k, [...(m.get(k) ?? []), t])
    }
    return [...m.entries()].sort().map(([k, ts]) => ({ k, s: computeStats(ts) }))
  }, [mt])
  const sorted = [...mt].sort((a, b) => b.net - a.net)
  const losers = mt.filter((t) => t.net < 0)

  return (
    <div className="stack">
      <div className="row between">
        <select className="in" style={{ width: 'auto', fontWeight: 650 }} value={month} onChange={(e) => setMonth(e.target.value)}>
          {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
        </select>
        <button className="btn sm noprint" onClick={() => window.print()}>{I.print} Imprimir / PDF</button>
      </div>

      <div className="grid g4">
        <Kpi hero label="Neto del mes" value={fmtMoney(s.net, cur, true)} cls={pnlClass(s.net)} right={<Delta a={s.net} b={p.net} money cur={cur} />} sub={`${s.count} operaciones · ${s.tradingDays} días`} />
        <Kpi label="Acierto" value={fmtPct(s.winRate, 0)} right={<Delta a={s.winRate} b={p.winRate} cur={cur} />} sub={`${s.wins} ganadoras · ${s.losses} perdedoras`} />
        <Kpi label="Profit factor" value={Number.isFinite(s.profitFactor) ? fmtNum(s.profitFactor) : '∞'} cls={s.profitFactor >= 1 ? 'pos' : 'neg'} sub={`Expectativa ${fmtMoney(s.expectancy, cur)}`} />
        <Kpi label="Comisiones + swap" value={fmtMoney(s.commission + s.swap, cur)} cls="neg" sub={`Bruto ${fmtMoney(s.brokerGross, cur)}`} />
      </div>

      <div className="grid g3">
        <div className="card span2"><h3>Calendario</h3><Calendar month={month} trades={mt} /></div>
        <div className="stack">
          <div className="card">
            <h3>Dinero del mes</h3>
            <div className="stack" style={{ gap: 10, fontSize: 14 }}>
              <div className="row between"><span className="muted">Compra de cuentas</span><b className="num neg">{fmtMoney(-fees, cur)}</b></div>
              <div className="row between"><span className="muted">Otros gastos</span><b className="num neg">{fmtMoney(-exp, cur)}</b></div>
              <div className="row between"><span className="muted">Pagos recibidos</span><b className="num pos">{fmtMoney(pay, cur)}</b></div>
              <div className="row between" style={{ borderTop: '1px solid var(--line)', paddingTop: 10 }}><b>Resultado real</b><b className={`num ${pnlClass(pay - fees - exp)}`}>{fmtMoney(pay - fees - exp, cur, true)}</b></div>
            </div>
          </div>
          <div className="card">
            <h3>Semanas</h3>
            {weeks.length ? weeks.map((w) => (
              <div key={w.k} className="row between" style={{ padding: '6px 0', fontSize: 13.5 }}>
                <span className="muted">Sem. {w.k.slice(8)}/{w.k.slice(5, 7)}</span>
                <span className="faint">{w.s.count} op · {fmtPct(w.s.winRate, 0)}</span>
                <b className={`num ${pnlClass(w.s.net)}`}>{fmtMoney(w.s.net, cur, true)}</b>
              </div>
            )) : <span className="faint">Sin operaciones.</span>}
          </div>
        </div>
      </div>

      <div className="grid g2">
        <div className="card">
          <h3>Por qué perdiste este mes</h3>
          <div className="muted" style={{ fontSize: 13, marginBottom: 10 }}>{losers.length} perdedoras · {losers.filter((t) => t.mistakes.length).length} con errores anotados · {losers.filter((t) => !t.reviewed).length} sin revisar</div>
          <HBars rows={groupBy(losers, (t) => (t.mistakes.length ? t.mistakes : ['Sin error anotado'])).sort((a, b) => a.net - b.net)} cur={cur} extra={(r) => `${r.count}×`} />
        </div>
        <div className="card">
          <h3>Diagnóstico del mes</h3>
          {ins.length ? ins.slice(0, 6).map((x, i) => (
            <div key={i} className={`ins ${x.tone}`}><div className="dot">{x.tone === 'bad' ? <AlertGlyph /> : x.tone === 'good' ? '✓' : 'i'}</div><div><b>{x.title}</b><span>{x.detail}</span></div></div>
          )) : <span className="faint" style={{ fontSize: 13.5 }}>Necesitas al menos 5 operaciones en el mes.</span>}
        </div>
        <div className="card"><h3>Por setup</h3><HBars rows={groupBy(mt, (t) => t.setup || 'Sin setup')} cur={cur} extra={(r) => `${r.count} · ${Math.round(r.winRate * 100)}%`} /></div>
        <div className="card"><h3>Por sesión</h3><HBars rows={groupBy(mt, (t) => sessionOf(t.openTime))} cur={cur} extra={(r) => `${r.count} · ${Math.round(r.winRate * 100)}%`} /></div>
      </div>

      <div className="grid g2">
        {[['Mejores operaciones', sorted.slice(0, 3)], ['Peores operaciones', sorted.slice(-3).reverse().filter((t) => t.net < 0)]].map(([title, list]) => (
          <div className="card" key={title as string}>
            <h3>{title as string}</h3>
            {(list as Trade[]).map((t) => (
              <div key={t.id} className="row between" style={{ padding: '8px 0', cursor: 'pointer', borderBottom: '1px solid var(--line2)' }} onClick={() => onOpen(t)}>
                <span><b>{t.symbol}</b> <span className="faint" style={{ fontSize: 12.5 }}>{fmtDateTime(t.closeTime)} · {t.setup || 'sin setup'}</span></span>
                <b className={`num ${pnlClass(t.net)}`}>{fmtMoney(t.net, cur, true)}</b>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="card">
        <h3>Plan de mejora para el mes siguiente</h3>
        <textarea className="in" style={{ minHeight: 120 }} value={plan} placeholder="1. No operar después de 2 pérdidas seguidas&#10;2. Solo setups A+ en la sesión de Londres&#10;3. …"
          onChange={(e) => setPlan(e.target.value)} onBlur={() => setKV(`plan-${month}`, plan)} />
        <div className="faint" style={{ fontSize: 12, marginTop: 6 }}>Se guarda solo al salir del campo.</div>
      </div>
    </div>
  )
}
