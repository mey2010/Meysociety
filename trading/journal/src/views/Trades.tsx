import { useMemo, useState } from 'react'
import type { Trade } from '../db'
import { computeStats } from '../stats'
import { I, Seg } from '../ui'
import { exportCsv, fmtMoney, fmtPct, pnlClass } from '../util'
import { TradeRow } from './Dashboard'
import { CsvImport } from './CsvImport'

type Res = 'all' | 'win' | 'loss' | 'todo'

export function Trades({ trades, cur, onOpen, onNew }: { trades: Trade[]; cur: string; onOpen: (t: Trade) => void; onNew: () => void }) {
  const [q, setQ] = useState('')
  const [res, setRes] = useState<Res>('all')
  const [setup, setSetup] = useState('')
  const [mistake, setMistake] = useState('')
  const [month, setMonth] = useState('')
  const [limit, setLimit] = useState(100)
  const [importing, setImporting] = useState(false)

  const setups = useMemo(() => [...new Set(trades.map((t) => t.setup).filter(Boolean))].sort(), [trades])
  const mistakes = useMemo(() => [...new Set(trades.flatMap((t) => t.mistakes))].sort(), [trades])
  const months = useMemo(() => [...new Set(trades.map((t) => new Date(t.closeTime).toISOString().slice(0, 7)))].sort().reverse(), [trades])

  const list = useMemo(() => {
    const qq = q.trim().toLowerCase()
    return trades
      .filter((t) => !qq || `${t.symbol} ${t.notes} ${t.lesson} ${t.tags.join(' ')} ${t.positionId ?? ''}`.toLowerCase().includes(qq))
      .filter((t) => res === 'all' || (res === 'win' ? t.net > 0 : res === 'loss' ? t.net < 0 : !t.reviewed))
      .filter((t) => !setup || t.setup === setup)
      .filter((t) => !mistake || t.mistakes.includes(mistake))
      .filter((t) => !month || new Date(t.closeTime).toISOString().startsWith(month))
      .sort((a, b) => b.closeTime - a.closeTime)
  }, [trades, q, res, setup, mistake, month])
  const s = computeStats(list)

  return (
    <div className="stack">
      <div className="card">
        <div className="row">
          <input className="in" style={{ maxWidth: 260 }} placeholder="Buscar símbolo, nota, etiqueta…" value={q} onChange={(e) => setQ(e.target.value)} />
          <Seg value={res} onChange={setRes} options={[{ v: 'all', l: 'Todas' }, { v: 'win', l: 'Ganadoras' }, { v: 'loss', l: 'Perdedoras' }, { v: 'todo', l: 'Sin revisar' }]} />
          <select className="in" style={{ width: 'auto' }} value={month} onChange={(e) => setMonth(e.target.value)}><option value="">Todos los meses</option>{months.map((m) => <option key={m}>{m}</option>)}</select>
          <select className="in" style={{ width: 'auto' }} value={setup} onChange={(e) => setSetup(e.target.value)}><option value="">Todos los setups</option>{setups.map((m) => <option key={m}>{m}</option>)}</select>
          <select className="in" style={{ width: 'auto' }} value={mistake} onChange={(e) => setMistake(e.target.value)}><option value="">Todos los errores</option>{mistakes.map((m) => <option key={m}>{m}</option>)}</select>
        </div>
      </div>
      <div className="row between">
        <div className="row" style={{ gap: 18, fontSize: 13.5 }}>
          <span className="muted">{list.length} operaciones</span>
          <span>Neto <b className={`num ${pnlClass(s.net)}`}>{fmtMoney(s.net, cur, true)}</b></span>
          <span>Acierto <b className="num">{fmtPct(s.winRate, 0)}</b></span>
          <span className="hide-m">Comisiones <b className="num neg">{fmtMoney(s.commission, cur)}</b></span>
        </div>
        <div className="row">
          <button className="btn sm" onClick={() => setImporting(true)}>{I.up} Importar CSV</button>
          <button className="btn sm" onClick={() => exportCsv(list)}>{I.down} Exportar</button>
          <button className="btn primary sm" onClick={onNew}>{I.plus} Nueva</button>
        </div>
      </div>
      <div className="card">
        {list.length ? (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Símbolo</th><th>Cierre</th><th className="hide-m">Setup</th><th className="hide-m r">Lotes</th><th className="hide-m r">Costes</th><th className="r">Neto</th><th className="hide-m r">R</th><th className="hide-m">Estado</th><th /></tr></thead>
              <tbody>{list.slice(0, limit).map((t) => <TradeRow key={t.id} t={t} cur={cur} onOpen={onOpen} />)}</tbody>
            </table>
          </div>
        ) : <div className="empty">No hay operaciones con estos filtros.</div>}
        {list.length > limit && <div className="row" style={{ justifyContent: 'center', marginTop: 14 }}><button className="btn" onClick={() => setLimit(limit + 200)}>Mostrar más</button></div>}
      </div>
      {importing && <CsvImport onClose={() => setImporting(false)} />}
    </div>
  )
}
