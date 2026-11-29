import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, getLists, newTrade, TIMEFRAMES, uid, type Lists, type Shot, type ShotKind, type Trade } from './db'
import { riskFromSl, rMultiple, sessionOf } from './stats'
import { I, Stars, toast, useObjectUrl } from './ui'
import { compressImage, fmtDuration, fmtMoney, fmtPrice, fromLocalInput, pnlClass, toLocalInput } from './util'

const KINDS: ShotKind[] = ['antes', 'entrada', 'salida', 'después']

function ShotThumb({ s, onOpen, onDelete }: { s: Shot; onOpen: (u: string) => void; onDelete: () => void }) {
  const url = useObjectUrl(s.blob)
  return (
    <div className="shot" onClick={() => url && onOpen(url)}>
      {url && <img src={url} alt={s.caption || s.kind} />}
      <span className="k tag honey">{s.kind}</span>
      <button className="x" onClick={(e) => { e.stopPropagation(); onDelete() }} aria-label="Borrar captura">✕</button>
    </div>
  )
}

export function TradeEditor({ trade, onClose }: { trade: Trade | 'new'; onClose: () => void }) {
  const accounts = useLiveQuery(() => db.accounts.toArray(), []) ?? []
  const [t, setT] = useState<Trade>(() => (trade === 'new' ? newTrade('') : trade))
  const [lists, setLists] = useState<Lists>()
  const [kind, setKind] = useState<ShotKind>('entrada')
  const [lightbox, setLightbox] = useState<string>()
  const [over, setOver] = useState(false)
  const [dirty, setDirty] = useState(trade === 'new')
  const shots = useLiveQuery(() => db.shots.where('tradeId').equals(t.id).toArray(), [t.id]) ?? []
  const fileRef = useRef<HTMLInputElement>(null)
  const isBroker = t.source === 'ctrader'

  useEffect(() => { getLists().then(setLists) }, [])
  useEffect(() => {
    if (!t.accountId && accounts.length) {
      const a = accounts.find((x) => x.status === 'activa') ?? accounts[0]
      setT((p) => ({ ...p, accountId: a.id, riskAmount: p.riskAmount ?? (a.startBalance * a.riskPerTradePct) / 100 }))
    }
  }, [accounts, t.accountId])

  const set = <K extends keyof Trade>(k: K, v: Trade[K]) => {
    setDirty(true)
    setT((p) => {
      const n = { ...p, [k]: v }
      if (k === 'sl' || k === 'entryPrice' || k === 'exitPrice' || k === 'gross') { const rk = riskFromSl(n); if (rk) n.riskAmount = rk }
      if (!isBroker && (k === 'gross' || k === 'commission' || k === 'swap')) n.net = Math.round((n.gross + n.commission + n.swap) * 100) / 100
      return n
    })
  }
  const toggle = (k: 'mistakes', v: string) => set(k, t[k].includes(v) ? t[k].filter((x) => x !== v) : [...t[k], v])

  const save = async (close = true) => {
    if (!t.accountId) return toast('Crea primero una cuenta en «Cuentas»')
    await db.trades.put({ ...t, updatedAt: Date.now() })
    setDirty(false)
    toast('Operación guardada')
    if (close) onClose()
  }
  const remove = async () => {
    if (!confirm('¿Borrar esta operación y sus capturas?')) return
    await db.shots.where('tradeId').equals(t.id).delete()
    await db.trades.delete(t.id)
    onClose()
  }
  const close = () => { if (!dirty || confirm('Tienes cambios sin guardar. ¿Salir igualmente?')) onClose() }

  const addFiles = async (files: Iterable<Blob>) => {
    let n = 0
    for (const f of files) {
      if (!f.type.startsWith('image/')) continue
      const blob = await compressImage(f)
      await db.shots.put({ id: uid(), tradeId: t.id, kind, caption: '', blob, createdAt: Date.now() })
      n++
    }
    if (n) {
      // Guardar la operación para que las capturas no queden huérfanas
      if (t.accountId) await db.trades.put({ ...t, updatedAt: Date.now() })
      toast(`${n} captura${n > 1 ? 's' : ''} añadida${n > 1 ? 's' : ''}`)
    }
  }

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.items ?? [])].filter((i) => i.type.startsWith('image/')).map((i) => i.getAsFile()).filter(Boolean) as File[]
      if (files.length) { e.preventDefault(); addFiles(files) }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  })

  const acc = accounts.find((a) => a.id === t.accountId)
  const cur = acc?.currency ?? 'USD'
  const r = rMultiple(t)
  const num = (k: keyof Trade, label: string, step = 'any', disabled = false) => (
    <label className="f">{label}
      <input className="in num" type="number" inputMode="decimal" step={step} disabled={disabled}
        value={(t[k] as number | undefined) ?? ''} onChange={(e) => set(k, (e.target.value === '' ? undefined : Number(e.target.value)) as never)} />
    </label>
  )

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="drawer">
        <div className="drawer-head">
          <button className="btn ghost sm" onClick={close} aria-label="Cerrar">{I.x}</button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 16 }}>
              {t.symbol || 'Nueva operación'} <span className={`tag ${t.side === 'BUY' ? 'buy' : 'sell'}`}>{t.side === 'BUY' ? 'COMPRA' : 'VENTA'}</span>
            </div>
            <div className="faint hide-m" style={{ fontSize: 12.5 }}>{isBroker ? `Sincronizada de cTrader · posición ${t.positionId}` : 'Registro manual'}</div>
          </div>
          <div className={`num ${pnlClass(t.net)}`} style={{ fontWeight: 700, fontSize: 18 }}>{fmtMoney(t.net, cur, true)}</div>
          <button className="btn primary sm" onClick={() => save()}>Guardar</button>
        </div>

        <div className="drawer-body">
          <div className="grid g4">
            <div className="card kpi"><div className="l">Resultado R</div><div className={`v ${pnlClass(r ?? 0)}`}>{r === undefined ? '—' : `${r > 0 ? '+' : ''}${r.toFixed(2)}R`}</div></div>
            <div className="card kpi"><div className="l">Duración</div><div className="v">{fmtDuration(t.closeTime - t.openTime)}</div></div>
            <div className="card kpi"><div className="l">Sesión</div><div className="v" style={{ fontSize: 17, fontFamily: 'var(--font)' }}>{sessionOf(t.openTime)}</div></div>
            <div className="card kpi"><div className="l">Costes</div><div className="v neg">{fmtMoney(t.commission + t.swap, cur)}</div></div>
            <div className="card kpi"><div className="l">Stop loss</div><div className="v neg">{t.sl ? fmtPrice(t.sl) : '—'}</div><div className="s">{t.sl && t.entryPrice ? `${fmtPrice(Math.abs(t.entryPrice - t.sl))} de distancia` : 'Sin SL registrado'}</div></div>
            <div className="card kpi"><div className="l">Take profit</div><div className="v pos">{t.tp ? fmtPrice(t.tp) : '—'}</div><div className="s">{t.tp && t.sl && t.entryPrice ? `Ratio ${(Math.abs(t.tp - t.entryPrice) / Math.abs(t.entryPrice - t.sl)).toFixed(2)} : 1` : t.tp ? '' : 'Sin TP registrado'}</div></div>
            <div className="card kpi"><div className="l">Cierre por</div><div className="v" style={{ fontSize: 18 }}>{t.exitReason ?? '—'}</div></div>
            <div className="card kpi"><div className="l">Riesgo</div><div className="v">{t.riskAmount ? fmtMoney(t.riskAmount, cur) : '—'}</div><div className="s">{t.sl && riskFromSl(t) ? 'Según el stop loss' : 'Estimado'}</div></div>
          </div>

          <div className="section-t">Datos de la operación</div>
          {isBroker && <div className="note" style={{ marginBottom: 12 }}>Los precios, el volumen y el dinero vienen de cTrader y se actualizan al sincronizar. Tú completas el análisis.</div>}
          <div className="ios-form">
            <label className="f">Cuenta
              <select className="in" value={t.accountId} onChange={(e) => set('accountId', e.target.value)} disabled={isBroker}>
                {!t.accountId && <option value="">—</option>}
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </label>
            <label className="f">Símbolo<input className="in" value={t.symbol} disabled={isBroker} onChange={(e) => set('symbol', e.target.value.toUpperCase())} /></label>
            <label className="f">Dirección
              <select className="in" value={t.side} disabled={isBroker} onChange={(e) => set('side', e.target.value as Trade['side'])}>
                <option value="BUY">Compra</option><option value="SELL">Venta</option>
              </select>
            </label>
            {num('lots', 'Lotes', 'any', isBroker)}
            <label className="f">Apertura<input className="in" type="datetime-local" disabled={isBroker} value={toLocalInput(t.openTime)} onChange={(e) => set('openTime', fromLocalInput(e.target.value))} /></label>
            <label className="f">Cierre<input className="in" type="datetime-local" disabled={isBroker} value={toLocalInput(t.closeTime)} onChange={(e) => set('closeTime', fromLocalInput(e.target.value))} /></label>
            {num('entryPrice', 'Precio entrada', 'any', isBroker)}
            {num('exitPrice', 'Precio salida', 'any', isBroker)}
            {num('sl', 'Stop loss')}
            {num('tp', 'Take profit')}
            {num('riskAmount', `Riesgo planeado (${cur})`)}
            <label className="f">Temporalidad
              <select className="in" value={t.timeframe} onChange={(e) => set('timeframe', e.target.value)}>
                <option value="">—</option>{TIMEFRAMES.map((x) => <option key={x}>{x}</option>)}
              </select>
            </label>
            {num('gross', 'Bruto', 'any', isBroker)}
            {num('commission', 'Comisión (negativa)', 'any', isBroker)}
            {num('swap', 'Swap', 'any', isBroker)}
            {num('net', 'Neto', 'any', true)}
          </div>

          <div className="section-t">Capturas</div>
          <div className="row" style={{ marginBottom: 10, padding: '0 4px' }}>
            <span className="muted" style={{ fontSize: 14 }}>Momento</span>
            <div className="chips">{KINDS.map((k) => <button key={k} className={`chip ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>{k}</button>)}</div>
          </div>
          <div className="shots">
            {shots.sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind)).map((s) => (
              <ShotThumb key={s.id} s={s} onOpen={setLightbox} onDelete={() => db.shots.delete(s.id)} />
            ))}
            <div className={`drop ${over ? 'over' : ''}`} onClick={() => fileRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
              onDrop={(e) => { e.preventDefault(); setOver(false); addFiles(e.dataTransfer.files) }}>
              {I.img}
              <b>Añadir captura «{kind}»</b>
              <span className="faint hide-m">Arrastra, pega (Ctrl/⌘+V) o haz clic</span>
              <span className="faint" style={{ display: 'none' }} />
            </div>
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = '' }} />

          <div className="section-t">Análisis</div>
          <div className="ios-form">
            <label className="f">Setup / estrategia
              <select className="in" value={t.setup} onChange={(e) => set('setup', e.target.value)}>
                <option value="">—</option>{lists?.setups.map((x) => <option key={x}>{x}</option>)}
              </select>
            </label>
            <div className="f">
              ¿Seguiste tu plan?
              <div className="seg" style={{ alignSelf: 'flex-start' }}>
                {([[true, 'Sí'], [false, 'No'], [null, 'Sin evaluar']] as const).map(([v, l]) => (
                  <button key={String(v)} className={t.followedPlan === v ? 'on' : ''} onClick={() => set('followedPlan', v)}>{l}</button>
                ))}
              </div>
            </div>
            <label className="f">Emoción antes
              <select className="in" value={t.emotionBefore} onChange={(e) => set('emotionBefore', e.target.value)}>
                <option value="">—</option>{lists?.emotions.map((x) => <option key={x}>{x}</option>)}
              </select>
            </label>
            <label className="f">Emoción después
              <select className="in" value={t.emotionAfter} onChange={(e) => set('emotionAfter', e.target.value)}>
                <option value="">—</option>{lists?.emotions.map((x) => <option key={x}>{x}</option>)}
              </select>
            </label>
          </div>
          <div className="card" style={{ marginTop: 14 }}>
            <div className="muted" style={{ fontSize: 13, marginBottom: 10 }}>Errores cometidos {t.net < 0 && t.mistakes.length === 0 && <span className="neg">· operación perdedora: ¿qué falló?</span>}</div>
            <div className="chips">{lists?.mistakes.map((m) => <button key={m} className={`chip bad ${t.mistakes.includes(m) ? 'on' : ''}`} onClick={() => toggle('mistakes', m)}>{m}</button>)}</div>
          </div>
          <div className="ios-form" style={{ marginTop: 14 }}>
            <label className="f">Etiquetas / confluencias (separadas por coma)
              <input className="in" value={t.tags.join(', ')} placeholder="OB H1, FVG, noticias USD" onChange={(e) => set('tags', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))} />
            </label>
            <div className="f">
              Calidad
              <Stars value={t.rating} onChange={(n) => set('rating', n)} />
            </div>
          </div>
          <div className="grid g2" style={{ marginTop: 14 }}>
            <label className="f">Notas (por qué entré, qué vi, cómo la gestioné)
              <textarea className="in" value={t.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Contexto, confluencias, gestión…" />
            </label>
            <label className="f">Lección / qué haría distinto
              <textarea className="in" value={t.lesson} onChange={(e) => set('lesson', e.target.value)} placeholder="La próxima vez…" />
            </label>
          </div>

          <div className="row between" style={{ marginTop: 26 }}>
            <label className="row" style={{ cursor: 'pointer', fontWeight: 600 }}>
              <input type="checkbox" checked={t.reviewed} onChange={(e) => set('reviewed', e.target.checked)} style={{ width: 18, height: 18, accentColor: 'var(--honey)' }} />
              Operación revisada
            </label>
            <div className="row">
              {trade !== 'new' && <button className="btn danger" onClick={remove}>{I.trash} Borrar</button>}
              <button className="btn primary" onClick={() => save()}>Guardar</button>
            </div>
          </div>
        </div>
      </div>
      {lightbox && <div className="lightbox" onClick={() => setLightbox(undefined)}><img src={lightbox} alt="" /></div>}
    </div>
  )
}
