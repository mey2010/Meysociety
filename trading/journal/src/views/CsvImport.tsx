import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, newTrade, uid, type Trade } from '../db'
import { I, Modal, toast } from '../ui'
import { riskFromSl } from '../stats'

export function parseCsv(text: string): string[][] {
  const first = text.split(/\r?\n/)[0] ?? ''
  const delim = [';', '\t', ','].sort((a, b) => first.split(b).length - first.split(a).length)[0]
  const rows: string[][] = []
  let row: string[] = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ } else if (c === '"') q = false; else cell += c
    } else if (c === '"') q = true
    else if (c === delim) { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = '' }
    else cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows.filter((r) => r.some((c) => c.trim()))
}

export function parseNum(s: string | undefined): number {
  if (!s) return 0
  let v = s.replace(/[^\d,.\-−]/g, '').replace('−', '-')
  const lc = v.lastIndexOf(','), ld = v.lastIndexOf('.')
  if (lc > ld) v = v.replace(/\./g, '').replace(',', '.')
  else v = v.replace(/,/g, '')
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

export function parseDate(s: string | undefined): number {
  if (!s) return NaN
  const m = s.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?/)
  if (m) return new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +(m[6] ?? 0)).getTime()
  return Date.parse(s)
}

const FIELDS = [
  { k: 'symbol', l: 'Símbolo', re: /symbol|s[ií]mbolo|instrument/i },
  { k: 'side', l: 'Dirección', re: /direction|direcci[oó]n|side|type|tipo/i },
  { k: 'openTime', l: 'Fecha apertura', re: /(open|apertura|entry).*(time|date|fecha|hora)|^(time|fecha)/i },
  { k: 'closeTime', l: 'Fecha cierre', re: /(clos|cierre).*(time|date|fecha|hora)/i },
  { k: 'entryPrice', l: 'Precio entrada', re: /(entry|open|apertura|entrada).*(price|precio)/i },
  { k: 'exitPrice', l: 'Precio salida', re: /(clos|exit|cierre|salida).*(price|precio)/i },
  { k: 'lots', l: 'Lotes / volumen', re: /lot|quantity|cantidad|volum/i },
  { k: 'gross', l: 'Bruto', re: /gross|bruto/i },
  { k: 'commission', l: 'Comisión', re: /commission|comisi/i },
  { k: 'swap', l: 'Swap', re: /swap/i },
  { k: 'net', l: 'Neto', re: /net|neto|p&l|profit|beneficio/i },
  { k: 'sl', l: 'Stop loss', re: /stop.?loss|^s\/?l$/i },
  { k: 'tp', l: 'Take profit', re: /take.?profit|^t\/?p$/i },
  { k: 'positionId', l: 'ID posición', re: /position|posici[oó]n|^id$|ticket/i },
] as const
type FK = (typeof FIELDS)[number]['k']

export function CsvImport({ onClose }: { onClose: () => void }) {
  const accounts = useLiveQuery(() => db.accounts.toArray(), []) ?? []
  const [rows, setRows] = useState<string[][]>()
  const [map, setMap] = useState<Record<FK, number>>({} as Record<FK, number>)
  const [accountId, setAccountId] = useState('')

  const load = async (f: File) => {
    const r = parseCsv(await f.text())
    const head = r[0] ?? []
    const m = {} as Record<FK, number>
    const used = new Set<number>()
    for (const fd of FIELDS) {
      const i = head.findIndex((h, idx) => !used.has(idx) && fd.re.test(h))
      m[fd.k] = i
      if (i >= 0) used.add(i)
    }
    setMap(m)
    setRows(r)
  }

  const run = async () => {
    const acc = accounts.find((a) => a.id === (accountId || accounts[0]?.id))
    if (!acc || !rows) return
    const get = (r: string[], k: FK) => (map[k] >= 0 ? r[map[k]] : undefined)
    const out: Trade[] = []
    for (const r of rows.slice(1)) {
      const close = parseDate(get(r, 'closeTime'))
      const open = parseDate(get(r, 'openTime'))
      if (!Number.isFinite(close) && !Number.isFinite(open)) continue
      const gross = parseNum(get(r, 'gross')), commission = -Math.abs(parseNum(get(r, 'commission'))), swap = parseNum(get(r, 'swap'))
      const netRaw = get(r, 'net')
      const pid = get(r, 'positionId')
      const side = /sell|venta|short/i.test(get(r, 'side') ?? '') ? 'SELL' : 'BUY'
      out.push(newTrade(acc.id, {
        id: pid ? `csv-${acc.id}-${pid}` : uid(),
        source: 'csv',
        positionId: pid ? Number(pid.replace(/\D/g, '')) || undefined : undefined,
        symbol: (get(r, 'symbol') ?? '').replace('/', '').toUpperCase(),
        side,
        openTime: Number.isFinite(open) ? open : close,
        closeTime: Number.isFinite(close) ? close : open,
        entryPrice: parseNum(get(r, 'entryPrice')),
        exitPrice: parseNum(get(r, 'exitPrice')),
        lots: parseNum(get(r, 'lots')),
        gross,
        commission,
        swap,
        net: netRaw !== undefined ? parseNum(netRaw) : gross + commission + swap,
        sl: parseNum(get(r, 'sl')) || undefined,
        tp: parseNum(get(r, 'tp')) || undefined,
        riskAmount: (acc.startBalance * acc.riskPerTradePct) / 100 || undefined,
      }))
      const last = out[out.length - 1]
      last.riskAmount = riskFromSl(last) ?? last.riskAmount
    }
    // No pisar el análisis de operaciones ya importadas
    const existing = new Map((await db.trades.bulkGet(out.map((t) => t.id))).filter(Boolean).map((t) => [t!.id, t!]))
    await db.trades.bulkPut(out.map((t) => {
      const e = existing.get(t.id)
      return e ? { ...e, ...pick(t), updatedAt: Date.now() } : t
    }))
    toast(`${out.length} operaciones importadas`)
    onClose()
  }

  return (
    <Modal onClose={onClose}>
      <div className="row between" style={{ marginBottom: 14 }}>
        <h2 style={{ margin: 0 }}>Importar CSV</h2>
        <button className="btn ghost sm" onClick={onClose}>{I.x}</button>
      </div>
      {!rows ? (
        <div className="stack">
          <div className="note">Plan B si no usas la conexión directa: en cTrader, pestaña <b>Historial</b>, exporta las operaciones (o usa el CSV de otro journal). La app detecta las columnas; tú confirmas.</div>
          <label className="drop" style={{ aspectRatio: 'auto', padding: 34 }}>
            {I.up}<b>Elegir archivo .csv</b>
            <input type="file" accept=".csv,text/csv,text/plain" hidden onChange={(e) => e.target.files?.[0] && load(e.target.files[0])} />
          </label>
        </div>
      ) : (
        <div className="stack">
          <label className="f">Cuenta destino
            <select className="in" value={accountId} onChange={(e) => setAccountId(e.target.value)}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
          </label>
          <div className="ios-form one">
            {FIELDS.map((f) => (
              <label className="f" key={f.k}>{f.l}
                <select className="in" value={map[f.k]} onChange={(e) => setMap({ ...map, [f.k]: Number(e.target.value) })}>
                  <option value={-1}>— (no hay)</option>
                  {rows[0].map((h, i) => <option key={i} value={i}>{h} · {rows[1]?.[i]}</option>)}
                </select>
              </label>
            ))}
          </div>
          <div className="row between">
            <span className="muted">{rows.length - 1} filas</span>
            <button className="btn primary" disabled={!accounts.length} onClick={run}>{accounts.length ? 'Importar' : 'Crea antes una cuenta'}</button>
          </div>
        </div>
      )}
    </Modal>
  )
}

const pick = (t: Trade) => ({ sl: t.sl, tp: t.tp, riskAmount: t.riskAmount, symbol: t.symbol, side: t.side, openTime: t.openTime, closeTime: t.closeTime, entryPrice: t.entryPrice, exitPrice: t.exitPrice, lots: t.lots, gross: t.gross, commission: t.commission, swap: t.swap, net: t.net })
