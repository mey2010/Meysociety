import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, uid, type Account, type Expense, type ExpenseType, type Payout, type Trade } from '../db'
import { monthKey } from '../stats'
import { I, Kpi, Modal, toast } from '../ui'
import { fmtMoney, fmtPct, monthLabel, pnlClass } from '../util'

const TYPES: ExpenseType[] = ['Reset / reintento', 'Suscripción', 'Formación', 'VPS / software', 'Datos / señales', 'Otro']

export function Money({ accounts, trades, cur }: { accounts: Account[]; trades: Trade[]; cur: string }) {
  const expenses = useLiveQuery(() => db.expenses.orderBy('date').reverse().toArray(), []) ?? []
  const payouts = useLiveQuery(() => db.payouts.orderBy('date').reverse().toArray(), []) ?? []
  const [form, setForm] = useState<'exp' | 'pay'>()
  const ids = new Set(accounts.map((a) => a.id))
  const exp = expenses.filter((e) => !e.accountId || ids.has(e.accountId))
  const pay = payouts.filter((p) => ids.has(p.accountId))

  const fees = accounts.reduce((s, a) => s + a.fee, 0)
  const other = exp.reduce((s, e) => s + e.amount, 0)
  const commissions = -trades.reduce((s, t) => s + t.commission + t.swap, 0)
  const earned = pay.reduce((s, p) => s + p.amount, 0)
  const spent = fees + other
  const net = earned - spent
  const tradingNet = trades.reduce((s, t) => s + t.net, 0)
  const passed = accounts.filter((a) => a.status === 'aprobada' || a.phase === 'Fondeada').length
  const failed = accounts.filter((a) => a.status === 'suspendida').length

  // por mes
  const months = new Map<string, { fees: number; other: number; earned: number; trading: number }>()
  const row = (k: string) => { if (!months.has(k)) months.set(k, { fees: 0, other: 0, earned: 0, trading: 0 }); return months.get(k)! }
  for (const a of accounts) row(a.purchaseDate.slice(0, 7)).fees += a.fee
  for (const e of exp) row(e.date.slice(0, 7)).other += e.amount
  for (const p of pay) row(p.date.slice(0, 7)).earned += p.amount
  for (const t of trades) row(monthKey(t.closeTime)).trading += t.net
  const rows = [...months.entries()].sort().reverse()

  const name = (id?: string) => accounts.find((a) => a.id === id)?.name ?? '—'

  return (
    <div className="stack">
      <div className="grid g4">
        <Kpi hero label="Resultado real (cobrado − gastado)" value={fmtMoney(net, cur, true)} cls={pnlClass(net)} sub={spent > 0 ? `ROI ${fmtPct(net / spent, 0)}` : 'Añade lo que pagas por las cuentas'} />
        <Kpi label="Dinero gastado" value={fmtMoney(spent, cur)} cls="neg" sub={`Cuentas ${fmtMoney(fees, cur)} · otros ${fmtMoney(other, cur)}`} />
        <Kpi label="Dinero cobrado" value={fmtMoney(earned, cur)} cls="pos" sub={`${pay.length} pagos (payouts)`} />
        <Kpi label="P&L de trading" value={fmtMoney(tradingNet, cur, true)} cls={pnlClass(tradingNet)} sub={`Comisiones+swap pagadas ${fmtMoney(commissions, cur)}`} />
      </div>
      <div className="grid g4">
        <Kpi label="Cuentas compradas" value={String(accounts.length)} sub={`${passed} aprobadas/fondeadas · ${failed} perdidas`} />
        <Kpi label="Tasa de aprobación" value={passed + failed ? fmtPct(passed / (passed + failed), 0) : '—'} sub="Sobre cuentas terminadas" />
        <Kpi label="Coste medio por cuenta" value={accounts.length ? fmtMoney(fees / accounts.length, cur) : '—'} />
        <Kpi label="Para recuperar la inversión" value={net >= 0 ? '✓ Recuperada' : fmtMoney(-net, cur)} cls={net >= 0 ? 'pos' : ''} sub="Pagos que faltan" />
      </div>

      <div className="card">
        <h3>Mes a mes</h3>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Mes</th><th className="r">Cuentas</th><th className="r">Otros gastos</th><th className="r">Cobrado</th><th className="r">Resultado real</th><th className="r hide-m">P&L trading</th></tr></thead>
            <tbody>
              {rows.map(([k, v]) => {
                const n = v.earned - v.fees - v.other
                return <tr key={k}><td>{monthLabel(k)}</td><td className="num r neg">{fmtMoney(-v.fees, cur)}</td><td className="num r neg">{fmtMoney(-v.other, cur)}</td><td className="num r pos">{fmtMoney(v.earned, cur)}</td><td className={`num r ${pnlClass(n)}`}><b>{fmtMoney(n, cur, true)}</b></td><td className={`num r hide-m ${pnlClass(v.trading)}`}>{fmtMoney(v.trading, cur, true)}</td></tr>
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid g2">
        <div className="card">
          <h3>Pagos recibidos<span className="grow" /><button className="btn sm" onClick={() => setForm('pay')}>{I.plus} Añadir</button></h3>
          {pay.length ? pay.map((p) => (
            <div key={p.id} className="row between" style={{ padding: '8px 0', borderBottom: '1px solid var(--line2)' }}>
              <span><b>{p.date}</b> <span className="faint" style={{ fontSize: 12.5 }}>{name(p.accountId)} {p.note && `· ${p.note}`}</span></span>
              <span className="row"><b className="num pos">{fmtMoney(p.amount, cur)}</b><button className="btn ghost sm" onClick={() => db.payouts.delete(p.id)}>{I.trash}</button></span>
            </div>
          )) : <span className="faint" style={{ fontSize: 13.5 }}>Cuando Funded Hive te pague, regístralo aquí (lo que te llega a ti, después del reparto).</span>}
        </div>
        <div className="card">
          <h3>Otros gastos<span className="grow" /><button className="btn sm" onClick={() => setForm('exp')}>{I.plus} Añadir</button></h3>
          <div className="faint" style={{ fontSize: 12.5, marginBottom: 8 }}>El precio de cada cuenta se pone en la propia cuenta. Aquí van resets, VPS, cursos…</div>
          {exp.length ? exp.map((e) => (
            <div key={e.id} className="row between" style={{ padding: '8px 0', borderBottom: '1px solid var(--line2)' }}>
              <span><b>{e.date}</b> <span className="faint" style={{ fontSize: 12.5 }}>{e.type}{e.accountId ? ` · ${name(e.accountId)}` : ''}{e.note && ` · ${e.note}`}</span></span>
              <span className="row"><b className="num neg">{fmtMoney(-e.amount, cur)}</b><button className="btn ghost sm" onClick={() => db.expenses.delete(e.id)}>{I.trash}</button></span>
            </div>
          )) : <span className="faint" style={{ fontSize: 13.5 }}>Sin gastos extra.</span>}
        </div>
      </div>
      {form && <MoneyForm kind={form} accounts={accounts} onClose={() => setForm(undefined)} />}
    </div>
  )
}

function MoneyForm({ kind, accounts, onClose }: { kind: 'exp' | 'pay'; accounts: Account[]; onClose: () => void }) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [amount, setAmount] = useState('')
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '')
  const [type, setType] = useState<ExpenseType>('Reset / reintento')
  const [note, setNote] = useState('')
  const save = async () => {
    const a = Math.abs(Number(amount.replace(',', '.')))
    if (!a) return toast('Pon un importe')
    if (kind === 'pay') {
      if (!accountId) return toast('Elige la cuenta')
      await db.payouts.put({ id: uid(), date, amount: a, accountId, note } satisfies Payout)
    } else await db.expenses.put({ id: uid(), date, amount: a, accountId: accountId || undefined, type, note } satisfies Expense)
    toast('Guardado')
    onClose()
  }
  return (
    <Modal onClose={onClose}>
      <h2 style={{ marginTop: 0 }}>{kind === 'pay' ? 'Pago recibido' : 'Gasto'}</h2>
      <div className="ios-form one">
        <label className="f">Fecha<input className="in" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="f">Importe<input className="in num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus /></label>
        <label className="f">Cuenta<select className="in" value={accountId} onChange={(e) => setAccountId(e.target.value)}>{kind === 'exp' && <option value="">General</option>}{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        {kind === 'exp' && <label className="f">Tipo<select className="in" value={type} onChange={(e) => setType(e.target.value as ExpenseType)}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>}
        <label className="f">Nota<input className="in" value={note} placeholder="Opcional" onChange={(e) => setNote(e.target.value)} /></label>
      </div>
      <div className="row end" style={{ marginTop: 18 }}><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" onClick={save}>Guardar</button></div>
    </Modal>
  )
}
