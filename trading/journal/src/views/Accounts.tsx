import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, newAccount, type Account, type Phase, type Trade } from '../db'
import { ruleStatus } from '../stats'
import { Alert, I, Modal, toast } from '../ui'
import { fmtDate, fmtMoney, fmtPct, pnlClass } from '../util'

const PHASES: Phase[] = ['Fase 1', 'Fase 2', 'Fondeada', 'Instantánea', 'Personal']

export function RuleCard({ acc, trades }: { acc: Account; trades: Trade[] }) {
  const r = ruleStatus(acc, trades)
  const cur = acc.currency
  const ddAmount = (acc.startBalance * acc.maxDDPct) / 100
  const ddUsed = ddAmount ? Math.min(1, Math.max(0, 1 - r.roomToFloor / ddAmount)) : 0
  const dailyUsed = acc.dailyDDPct ? Math.min(1, Math.max(0, -r.todayDD / -r.dailyLimit)) : 0
  const pctOf = (v: number) => fmtPct(v / acc.startBalance, 2)
  return (
    <div className="card">
      <div className="row between" style={{ marginBottom: 14 }}>
        <div>
          <div style={{ fontWeight: 700 }}>{acc.name}</div>
          <div className="faint" style={{ fontSize: 12.5 }}>{acc.firm} · {acc.phase}{acc.traderLogin ? ` · #${acc.traderLogin}` : ''}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="faint" style={{ fontSize: 11.5, textTransform: 'uppercase' }}>Balance</div>
          <div className="num" style={{ fontWeight: 700, fontSize: 18 }}>{fmtMoney(r.balance, cur)}</div>
          <div className={`num ${pnlClass(r.profit)}`} style={{ fontSize: 13, fontWeight: 600 }}>Total {fmtMoney(r.profit, cur, true)} · {fmtPct(r.profitPct, 2)}</div>
        </div>
      </div>
      {(r.breachedMax || r.breachedDaily) && <Alert style={{ marginBottom: 12 }}><b>Límite {r.breachedMax ? 'de pérdida máxima' : 'diario'} superado</b>Según tus operaciones cerradas. Revisa el estado de la cuenta en Funded Hive.</Alert>}
      {!r.breachedDaily && !r.breachedMax && dailyUsed >= 0.66 && <Alert style={{ marginBottom: 12 }}><b>Cerca del límite diario</b>Hoy tu caída llega a {fmtMoney(r.todayDD, cur)} de {fmtMoney(r.dailyLimit, cur)}. Valora parar por hoy.</Alert>}
      {!r.breachedMax && ddUsed >= 0.66 && <Alert style={{ marginBottom: 12 }}><b>Cerca del suelo de la cuenta</b>Te quedan {fmtMoney(r.roomToFloor, cur)} hasta la pérdida máxima.</Alert>}
      <div className="stack" style={{ gap: 12 }}>
        {acc.targetPct > 0 && (
          <div className="rule">
            <div className="t"><span>Objetivo {acc.targetPct}%</span><b>{fmtMoney(Math.max(0, r.target - r.balance), cur)} restantes</b></div>
            <div className="bar pos"><i style={{ width: `${Math.min(100, r.targetProgress * 100)}%` }} /></div>
          </div>
        )}
        <div className="rule">
          <div className="t"><span>Drawdown diario hoy (límite {acc.dailyDDPct}%)</span><b className={pnlClass(r.todayDD)}>{fmtMoney(r.todayDD, cur)} / {fmtMoney(r.dailyLimit, cur)}</b></div>
          <div className={`bar ${dailyUsed > 0.66 ? 'neg' : ''}`}><i style={{ width: `${dailyUsed * 100}%` }} /></div>
        </div>
        <div className="rule">
          <div className="t"><span>Margen hasta el suelo ({acc.maxDDPct}% {acc.ddType})</span><b>{fmtMoney(r.roomToFloor, cur)}</b></div>
          <div className={`bar ${ddUsed > 0.66 ? 'neg' : ''}`}><i style={{ width: `${ddUsed * 100}%` }} /></div>
        </div>
        <div className="ddgrid">
          <div><span>DD diario hoy</span><b className={pnlClass(r.todayDD)}>{fmtMoney(r.todayDD, cur)}</b><small>{pctOf(r.todayDD)} · hoy P&L {fmtMoney(r.todayPnl, cur, true)}</small></div>
          <div><span>DD diario máximo</span><b className={pnlClass(r.worstDailyDD)}>{fmtMoney(r.worstDailyDD, cur)}</b><small>{pctOf(r.worstDailyDD)}{r.worstDailyDDDay ? ` · ${r.worstDailyDDDay.split('-').reverse().join('/')}` : ''}</small></div>
          <div><span>DD total actual</span><b className={pnlClass(r.totalDDNow)}>{fmtMoney(r.totalDDNow, cur)}</b><small>{pctOf(r.totalDDNow)} bajo el inicial · desde el pico {fmtMoney(r.peakDDNow, cur)}</small></div>
          <div><span>DD total máximo</span><b className={pnlClass(r.maxTotalDD)}>{fmtMoney(r.maxTotalDD, cur)}</b><small>{pctOf(r.maxTotalDD)} de {acc.maxDDPct}% · desde el pico {fmtMoney(r.maxPeakDD, cur)}</small></div>
        </div>
        <div className="faint" style={{ fontSize: 11.5 }}>Calculado con operaciones cerradas: las pérdidas flotantes de posiciones abiertas no se ven aquí.</div>
        <div className="row between faint" style={{ fontSize: 12.5 }}>
          <span>Riesgo por operación: <b className="honey">{fmtMoney(r.riskPerTrade, cur)}</b></span>
          <span>Días operados: {r.tradingDays}{acc.minDays ? ` / ${acc.minDays}` : ''}</span>
        </div>
        {acc.brokerBalance !== undefined && Math.abs(acc.brokerBalance - r.balance) > 1 && (
          <div className="faint" style={{ fontSize: 12 }}>Balance en cTrader: {fmtMoney(acc.brokerBalance, cur)} (la diferencia suele ser operaciones previas a la fecha de compra o depósitos).</div>
        )}
      </div>
    </div>
  )
}

export function AccountForm({ acc, onClose }: { acc: Account; onClose: () => void }) {
  const [a, setA] = useState(acc)
  const set = <K extends keyof Account>(k: K, v: Account[K]) => setA((p) => ({ ...p, [k]: v }))
  const n = (k: keyof Account, label: string, step = 'any') => (
    <label className="f">{label}<input className="in num" type="number" step={step} inputMode="decimal" value={(a[k] as number) ?? ''} onChange={(e) => set(k, Number(e.target.value) as never)} /></label>
  )
  const save = async () => {
    await db.accounts.put(a)
    toast('Cuenta guardada')
    onClose()
  }
  const remove = async () => {
    const count = await db.trades.where('accountId').equals(a.id).count()
    if (!confirm(`¿Borrar la cuenta «${a.name}» y sus ${count} operaciones? No se puede deshacer.`)) return
    const ids = await db.trades.where('accountId').equals(a.id).primaryKeys()
    await db.shots.where('tradeId').anyOf(ids as string[]).delete()
    await db.trades.where('accountId').equals(a.id).delete()
    await db.accounts.delete(a.id)
    onClose()
  }
  return (
    <Modal onClose={onClose}>
      <div className="row between" style={{ marginBottom: 16 }}>
        <h2 style={{ margin: 0, letterSpacing: '-0.02em' }}>{acc.name ? 'Cuenta de fondeo' : 'Nueva cuenta'}</h2>
        <button className="btn ghost sm" onClick={onClose}>{I.x}</button>
      </div>
      <div className="ios-form">
        <label className="f">Nombre<input className="in" value={a.name} onChange={(e) => set('name', e.target.value)} /></label>
        <label className="f">Empresa<input className="in" value={a.firm} onChange={(e) => set('firm', e.target.value)} /></label>
        <label className="f">Fase<select className="in" value={a.phase} onChange={(e) => set('phase', e.target.value as Phase)}>{PHASES.map((p) => <option key={p}>{p}</option>)}</select></label>
        <label className="f">Estado<select className="in" value={a.status} onChange={(e) => set('status', e.target.value as Account['status'])}>
          <option value="activa">Activa</option><option value="aprobada">Aprobada (pasó la fase)</option><option value="suspendida">Suspendida / perdida</option><option value="cerrada">Cerrada</option>
        </select></label>
        {n('size', 'Tamaño de la cuenta')}
        {n('startBalance', 'Balance inicial')}
        <label className="f">Moneda<select className="in" value={a.currency} onChange={(e) => set('currency', e.target.value)}>{['USD', 'EUR', 'GBP'].map((c) => <option key={c}>{c}</option>)}</select></label>
        {n('fee', 'Precio pagado por la cuenta')}
        <label className="f">Fecha de compra / inicio<input className="in" type="date" value={a.purchaseDate} onChange={(e) => set('purchaseDate', e.target.value)} /></label>
        {n('riskPerTradePct', 'Riesgo por operación (%)')}
      </div>
      <div className="section-t">Reglas</div>
      <div className="note" style={{ marginBottom: 12 }}>Valores iniciales del plan Moderate de FundedHive usados en el bot de este repo. Compruébalos en tu panel de Funded Hive y ajústalos.</div>
      <div className="ios-form">
        {n('dailyDDPct', 'Pérdida diaria máx. (%)')}
        {n('maxDDPct', 'Pérdida total máx. (%)')}
        <label className="f">Tipo de pérdida máxima<select className="in" value={a.ddType} onChange={(e) => set('ddType', e.target.value as Account['ddType'])}><option value="estático">Estática (desde el inicial)</option><option value="trailing">Trailing (sigue al pico)</option></select></label>
        {n('targetPct', 'Objetivo de beneficio (%)')}
        {n('minDays', 'Días mínimos de trading', '1')}
        {n('profitSplitPct', 'Reparto de beneficios para ti (%)')}
      </div>
      <label className="f" style={{ marginTop: 14 }}>Notas<textarea className="in" value={a.notes} onChange={(e) => set('notes', e.target.value)} /></label>
      {a.ctidTraderAccountId && <div className="faint" style={{ fontSize: 12.5, marginTop: 10 }}>Vinculada a cTrader: cuenta {a.traderLogin ?? a.ctidTraderAccountId} ({a.isLive ? 'live' : 'demo'}){a.lastSyncAt ? ` · sincronizada ${fmtDate(a.lastSyncAt)}` : ''}</div>}
      <div className="row between" style={{ marginTop: 20 }}>
        {acc.name ? <button className="btn danger" onClick={remove}>{I.trash} Borrar</button> : <span />}
        <button className="btn primary" onClick={save}>Guardar cuenta</button>
      </div>
    </Modal>
  )
}

export function Accounts({ trades }: { trades: Trade[] }) {
  const accounts = useLiveQuery(() => db.accounts.toArray(), []) ?? []
  const [edit, setEdit] = useState<Account>()
  return (
    <div className="stack">
      <div className="row end"><button className="btn primary" onClick={() => setEdit(newAccount({ name: '' }))}>{I.plus} Nueva cuenta</button></div>
      {!accounts.length && <div className="card empty"><h2>Añade tu primera cuenta de Funded Hive</h2><p>Con el tamaño, el precio pagado y las reglas, la app vigila tu pérdida diaria, el suelo y el objetivo.</p></div>}
      <div className="grid g3">
        {accounts.map((a) => (
          <div key={a.id} onClick={() => setEdit(a)} style={{ cursor: 'pointer' }}>
            <RuleCard acc={a} trades={trades.filter((t) => t.accountId === a.id)} />
          </div>
        ))}
      </div>
      {edit && <AccountForm acc={edit} onClose={() => setEdit(undefined)} />}
    </div>
  )
}
