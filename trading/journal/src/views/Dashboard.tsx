import { useMemo, useState } from 'react'
import type { Account, Trade } from '../db'
import { computeStats, dailyPnl, equityCurve, groupBy, insights, rMultiple, sessionOf, WEEKDAYS } from '../stats'
import { AlertGlyph, EquityChart, HBars, I, Kpi, PnlBars, Seg } from '../ui'
import { fmtDateTime, fmtMoney, fmtNum, fmtPct, fmtPrice, pnlClass } from '../util'
import { RuleCard } from './Accounts'
import { BrandMark } from '../ui'

type Period = '7' | '30' | 'mes' | 'todo'

export function filterPeriod(trades: Trade[], p: Period) {
  const now = new Date()
  if (p === 'todo') return trades
  if (p === 'mes') { const s = new Date(now.getFullYear(), now.getMonth(), 1).getTime(); return trades.filter((t) => t.closeTime >= s) }
  const s = Date.now() - Number(p) * 864e5
  return trades.filter((t) => t.closeTime >= s)
}

export function TradeRow({ t, cur, onOpen }: { t: Trade; cur: string; onOpen: (t: Trade) => void }) {
  const r = rMultiple(t)
  return (
    <tr className="click" onClick={() => onOpen(t)}>
      <td>
        <b>{t.symbol}</b> <span className={`tag ${t.side === 'BUY' ? 'buy' : 'sell'}`}>{t.side === 'BUY' ? 'C' : 'V'}</span>
        {t.exitReason && t.exitReason !== 'Manual' && <> <span className={`tag ${t.exitReason === 'Take profit' ? 'exit-tp' : 'exit-sl'}`}>{t.exitReason === 'Take profit' ? 'TP' : t.exitReason === 'Stop loss' ? 'SL' : 'Stop out'}</span></>}
        <span className="sltp">SL {t.sl ? fmtPrice(t.sl) : '—'} · TP {t.tp ? fmtPrice(t.tp) : '—'}</span>
      </td>
      <td className="muted">{fmtDateTime(t.closeTime)}</td>
      <td className="hide-m">{t.setup || <span className="faint">—</span>}</td>
      <td className="hide-m num r">{fmtNum(t.lots, 2)}</td>
      <td className="hide-m num r faint">{fmtMoney(t.commission + t.swap, cur)}</td>
      <td className={`num r ${pnlClass(t.net)}`}><b>{fmtMoney(t.net, cur, true)}</b></td>
      <td className={`num r hide-m ${pnlClass(r ?? 0)}`}>{r === undefined ? '—' : `${r.toFixed(2)}R`}</td>
      <td className="hide-m">{t.mistakes.length ? <span className="tag bad">{t.mistakes.length} error{t.mistakes.length > 1 ? 'es' : ''}</span> : t.reviewed ? <span className="tag">revisada</span> : <span className="tag honey">pendiente</span>}</td>
      <td className="chev">{I.chev}</td>
    </tr>
  )
}

export function Dashboard({ trades, accounts, cur, onOpen, onNew }: { trades: Trade[]; accounts: Account[]; cur: string; onOpen: (t: Trade) => void; onNew: () => void }) {
  const [period, setPeriod] = useState<Period>('todo')
  const ts = useMemo(() => filterPeriod(trades, period), [trades, period])
  const s = useMemo(() => computeStats(ts), [ts])
  const ins = useMemo(() => insights(ts), [ts])
  const days = useMemo(() => [...dailyPnl(ts).entries()].sort().slice(-30).map(([k, v]) => ({ k: k.slice(5).split('-').reverse().join('/'), v: Math.round(v * 100) / 100 })), [ts])
  const weekdays = useMemo(() => {
    const g = groupBy(ts, (t) => WEEKDAYS[new Date(t.openTime).getDay()])
    return [1, 2, 3, 4, 5, 6, 0].map((d) => g.find((x) => x.key === WEEKDAYS[d])).filter(Boolean).map((x) => ({ k: x!.key, v: Math.round(x!.net * 100) / 100 }))
  }, [ts])
  const hours = useMemo(() => {
    const g = groupBy(ts, (t) => String(new Date(t.openTime).getHours()).padStart(2, '0') + 'h')
    return g.sort((a, b) => a.key.localeCompare(b.key)).map((x) => ({ k: x.key, v: Math.round(x.net * 100) / 100 }))
  }, [ts])
  const active = accounts.filter((a) => a.status === 'activa')
  const base = accounts.length === 1 ? accounts[0].startBalance : 0

  if (!trades.length) {
    return (
      <div className="card empty">
        <BrandMark size={84} />
        <h2>Tu journal está vacío</h2>
        <p>Conecta cTrader para importar tus operaciones con comisiones y swaps, o registra la primera a mano.</p>
        <div className="row" style={{ justifyContent: 'center', marginTop: 16 }}>
          <button className="btn primary" onClick={onNew}>Registrar operación</button>
          <a className="btn" href="#sync">Conectar cTrader</a>
        </div>
      </div>
    )
  }

  return (
    <div className="stack">
      <div className="row between">
        <Seg value={period} onChange={setPeriod} options={[{ v: '7', l: '7 días' }, { v: '30', l: '30 días' }, { v: 'mes', l: 'Este mes' }, { v: 'todo', l: 'Todo' }]} />
        <span className="faint" style={{ fontSize: 13 }}>{s.count} operaciones · {s.tradingDays} días operados</span>
      </div>

      <div className="grid g4">
        <div className="span2"><Kpi hero label="Beneficio neto" value={fmtMoney(s.net, cur, true)} cls={pnlClass(s.net)} sub={<>Bruto {fmtMoney(s.brokerGross, cur)} · comisiones {fmtMoney(s.commission, cur)} · swap {fmtMoney(s.swap, cur)}</>} /></div>
        <Kpi label="Tasa de acierto" value={fmtPct(s.winRate, 0)} sub={`${s.wins} G · ${s.losses} P · ${s.breakeven} BE`} />
        <Kpi label="Profit factor" value={Number.isFinite(s.profitFactor) ? fmtNum(s.profitFactor) : '∞'} cls={s.profitFactor >= 1 ? 'pos' : 'neg'} sub="Ganado ÷ perdido" />
      </div>
      <div className="grid g6">
        <Kpi label="Expectativa" value={fmtMoney(s.expectancy, cur)} cls={pnlClass(s.expectancy)} sub="Por operación" />
        <Kpi label="R medio" value={s.avgR === undefined ? '—' : `${s.avgR.toFixed(2)}R`} cls={pnlClass(s.avgR ?? 0)} sub={s.totalR === undefined ? 'Añade riesgo' : `Total ${s.totalR.toFixed(1)}R`} />
        <Kpi label="Ganancia media" value={fmtMoney(s.avgWin, cur)} cls="pos" sub={`Ratio ${fmtNum(s.payoff)}`} />
        <Kpi label="Pérdida media" value={fmtMoney(s.avgLoss, cur)} cls="neg" sub={`Peor ${fmtMoney(s.largestLoss, cur)}`} />
        <Kpi label="Drawdown máx." value={fmtMoney(s.maxDrawdown, cur)} cls="neg" sub={`Racha −${s.maxLossStreak} / +${s.maxWinStreak}`} />
        <Kpi label="Plan cumplido" value={s.planRate === undefined ? '—' : fmtPct(s.planRate, 0)} sub={`Días verdes ${s.tradingDays ? fmtPct(s.greenDays / s.tradingDays, 0) : '—'}`} />
      </div>

      {active.length > 0 && (
        <div className="grid gfit">{active.slice(0, 3).map((a) => <RuleCard key={a.id} acc={a} trades={trades.filter((t) => t.accountId === a.id)} />)}</div>
      )}

      <div className="grid g3">
        <div className="card span2"><h3>Curva de balance</h3><EquityChart data={equityCurve(ts, base)} base={base} cur={cur} /></div>
        <div className="card" style={{ maxHeight: 340, overflowY: 'auto' }}>
          <h3>Diagnóstico</h3>
          {ins.length ? ins.map((x, i) => (
            <div key={i} className={`ins ${x.tone}`}>
              <div className="dot">{x.tone === 'bad' ? <AlertGlyph /> : x.tone === 'good' ? '✓' : 'i'}</div>
              <div><b>{x.title}</b><span>{x.detail}</span></div>
            </div>
          )) : <div className="faint" style={{ fontSize: 13.5 }}>Con 5 operaciones o más verás aquí qué te está costando dinero.</div>}
        </div>
      </div>

      <div className="grid g2">
        <div className="card"><h3>Neto por día (últimos 30 días operados)</h3><PnlBars data={days} cur={cur} /></div>
        <div className="card"><h3>Neto por día de la semana</h3><PnlBars data={weekdays} cur={cur} /></div>
      </div>
      <div className="grid g2">
        <div className="card"><h3>Coste de cada error</h3><HBars rows={groupBy(ts, (t) => t.mistakes).sort((a, b) => a.net - b.net)} cur={cur} extra={(r) => `${r.count}×`} /></div>
        <div className="card"><h3>Por setup</h3><HBars rows={groupBy(ts, (t) => t.setup || 'Sin setup')} cur={cur} extra={(r) => `${r.count} · ${Math.round(r.winRate * 100)}%`} /></div>
        <div className="card"><h3>Por sesión</h3><HBars rows={groupBy(ts, (t) => sessionOf(t.openTime))} cur={cur} extra={(r) => `${r.count} · ${Math.round(r.winRate * 100)}%`} /></div>
        <div className="card"><h3>Por símbolo</h3><HBars rows={groupBy(ts, (t) => t.symbol)} cur={cur} extra={(r) => `${r.count} · ${Math.round(r.winRate * 100)}%`} /></div>
        <div className="card"><h3>Por emoción antes de entrar</h3><HBars rows={groupBy(ts, (t) => t.emotionBefore || undefined)} cur={cur} extra={(r) => `${r.count} · ${Math.round(r.winRate * 100)}%`} /></div>
        <div className="card"><h3>Por hora de entrada</h3><PnlBars data={hours} cur={cur} height={200} /></div>
      </div>

      <div className="card">
        <h3>Últimas operaciones<span className="grow" /><a href="#trades" style={{ fontSize: 12, textTransform: 'none', letterSpacing: 0 }}>Ver todas</a></h3>
        <div className="tbl-wrap">
          <table className="tbl"><tbody>{[...ts].sort((a, b) => b.closeTime - a.closeTime).slice(0, 8).map((t) => <TradeRow key={t.id} t={t} cur={cur} onOpen={onOpen} />)}</tbody></table>
        </div>
      </div>
    </div>
  )
}
