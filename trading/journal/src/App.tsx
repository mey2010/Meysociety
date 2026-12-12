import { useCallback, useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Trade } from './db'
import { loadCreds, syncAll } from './ctrader'
import { TradeEditor } from './TradeEditor'
import { BRAND, BrandMark, I, Modal, toast, Toaster } from './ui'
import { Dashboard } from './views/Dashboard'
import { Trades } from './views/Trades'
import { Monthly } from './views/Monthly'
import { Money } from './views/Money'
import { Accounts } from './views/Accounts'
import { Sync } from './views/Sync'
import { Settings } from './views/Settings'

const VIEWS = {
  dash: { l: 'Panel', t: 'Panel', i: I.dash },
  trades: { l: 'Operaciones', t: 'Operaciones', i: I.list },
  month: { l: 'Informe', t: 'Informe mensual', i: I.cal },
  money: { l: 'Dinero', t: 'Dinero', i: I.wallet },
  accounts: { l: 'Cuentas', t: 'Cuentas de fondeo', i: I.shield },
  sync: { l: 'cTrader', t: 'cTrader', i: I.link },
  ajustes: { l: 'Ajustes', t: 'Ajustes', i: I.gear },
} as const
// Cuadros de color de los iconos, al estilo de Ajustes de iOS
const ICON_BG: Record<string, Record<string, string>> = {
  miel: { dash: '#f5a623', trades: '#0a84ff', month: '#ff375f', money: '#30d158', accounts: '#5e5ce6', sync: '#64d2ff', ajustes: '#8e8e93' },
  ms: { dash: '#ae20f8', trades: '#4b5bff', month: '#d23cc8', money: '#2fb4e8', accounts: '#7a3cff', sync: '#5fccf9', ajustes: '#6b6b80' },
}
type View = keyof typeof VIEWS

const readHash = (): View => (location.hash.slice(1) in VIEWS ? (location.hash.slice(1) as View) : 'dash')

export default function App() {
  const [view, setView] = useState<View>(readHash)
  const [accountFilter, setAccountFilter] = useState<string>(() => localStorage.getItem('acc') ?? 'all')
  const [editing, setEditing] = useState<Trade | 'new'>()
  const [more, setMore] = useState(false)
  const [theme, setThemeState] = useState(() => localStorage.getItem('theme') ?? 'dark')
  const [palette, setPalette] = useState(() => new URLSearchParams(location.search).get('palette') ?? localStorage.getItem('palette') ?? 'miel')
  const [syncing, setSyncing] = useState(false)
  const [status, setStatus] = useState('')
  const syncRef = useRef(false)

  const accounts = useLiveQuery(() => db.accounts.toArray(), []) ?? []
  const allTrades = useLiveQuery(() => db.trades.toArray(), []) ?? []

  useEffect(() => {
    const f = () => setView(readHash())
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('theme', theme) }, [theme])
  useEffect(() => { document.documentElement.dataset.palette = palette; localStorage.setItem('palette', palette) }, [palette])
  useEffect(() => { localStorage.setItem('acc', accountFilter) }, [accountFilter])
  useEffect(() => { navigator.storage?.persist?.() }, [])

  const go = (v: View) => { location.hash = v; setMore(false); window.scrollTo(0, 0) }

  const sync = useCallback(async (quiet = false) => {
    if (syncRef.current) return
    syncRef.current = true; setSyncing(true)
    try {
      const r = await syncAll(setStatus)
      const ok = r.filter((x) => !x.error), bad = r.filter((x) => x.error)
      const added = ok.reduce((s, x) => s + x.added, 0)
      const lines = [
        ...ok.map((x) => `✓ ${x.account}: ${x.added} nuevas, ${x.updated} actualizadas`),
        ...bad.map((x) => `✗ ${x.account}: ${x.error}`),
      ]
      setStatus((bad.length ? 'Error: ' : 'Sincronizado\n') + lines.join('\n'))
      if (bad.length) toast(`${ok.length} de ${r.length} cuentas sincronizadas`)
      else if (!quiet || added) toast(added ? `${added} operación${added > 1 ? 'es' : ''} nueva${added > 1 ? 's' : ''} de cTrader` : 'Todo al día con cTrader')
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      setStatus(`Error: ${msg}`)
      if (!quiet) toast(msg)
    } finally { syncRef.current = false; setSyncing(false) }
  }, [])

  // Sincronización automática: al abrir, al volver a la app y cada 5 minutos
  useEffect(() => {
    let timer: number
    const tick = async () => {
      const c = await loadCreds()
      const linked = await db.accounts.filter((a) => !!a.ctidTraderAccountId).count()
      if (c.autoSync && c.accessToken && linked && document.visibilityState === 'visible') sync(true)
    }
    tick()
    timer = window.setInterval(tick, 5 * 60000)
    const vis = () => document.visibilityState === 'visible' && tick()
    document.addEventListener('visibilitychange', vis)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', vis) }
  }, [sync])

  const selAccounts = accountFilter === 'all' ? accounts : accounts.filter((a) => a.id === accountFilter)
  const ids = new Set(selAccounts.map((a) => a.id))
  const trades = allTrades.filter((t) => ids.has(t.accountId))
  const cur = selAccounts[0]?.currency ?? 'USD'
  const pending = trades.filter((t) => !t.reviewed).length

  const onOpen = (t: Trade) => setEditing(t)
  const onNew = () => (accounts.length ? setEditing('new') : (toast('Primero crea tu cuenta de fondeo'), go('accounts')))

  return (
    <div className="app">
      <aside className="side">
        <div className="brand" key={palette}><BrandMark /><div>{BRAND[palette as keyof typeof BRAND]?.name ?? 'Journal'}<small>Funded Hive · cTrader</small></div></div>
        {(Object.keys(VIEWS) as View[]).map((v) => (
          <button key={v} className={`nav ${view === v ? 'on' : ''}`} onClick={() => go(v)}>
            <span className="ico" style={{ background: ICON_BG[palette]?.[v] }}>{VIEWS[v].i}</span>{VIEWS[v].l}
            {v === 'trades' && pending > 0 && <span className="tag honey" style={{ marginLeft: 'auto' }}>{pending}</span>}
          </button>
        ))}
        <div className="side-foot">Tus datos se guardan solo en este dispositivo.<br />Haz copia en Ajustes.</div>
      </aside>

      <main className="main">
        <div className="top">
          <div>
            <h1>{VIEWS[view].t}</h1>
            {view === 'dash' && <div className="sub">{new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</div>}
          </div>
          <span className="grow" />
          {['dash', 'trades', 'month', 'money'].includes(view) && accounts.length > 0 && (
            <select className="in" style={{ width: 'auto', maxWidth: 220 }} value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)}>
              <option value="all">Todas las cuentas</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          )}
          {accounts.some((a) => a.ctidTraderAccountId) && (
            <button className="btn" disabled={syncing} onClick={() => sync()} title="Sincronizar con cTrader" aria-label="Sincronizar">
              <span style={{ display: 'inline-flex', animation: syncing ? 'spin 1s linear infinite' : undefined }}>{I.sync}</span><span className="hide-m">{syncing ? 'Sincronizando' : 'Sincronizar'}</span>
            </button>
          )}
          <button className="btn primary" onClick={onNew}>{I.plus}<span className="hide-m">Nueva operación</span></button>
        </div>

        {view === 'dash' && <Dashboard trades={trades} accounts={selAccounts} cur={cur} onOpen={onOpen} onNew={onNew} />}
        {view === 'trades' && <Trades trades={trades} cur={cur} onOpen={onOpen} onNew={onNew} />}
        {view === 'month' && <Monthly trades={trades} accounts={selAccounts} cur={cur} onOpen={onOpen} />}
        {view === 'money' && <Money accounts={selAccounts} trades={trades} cur={cur} />}
        {view === 'accounts' && <Accounts trades={allTrades} />}
        {view === 'sync' && <Sync onSync={() => sync()} syncing={syncing} status={status} />}
        {view === 'ajustes' && <Settings theme={theme} setTheme={setThemeState} palette={palette} setPalette={setPalette} />}
      </main>

      <nav className="tabbar">
        {(['dash', 'trades', 'month', 'money'] as View[]).map((v) => (
          <button key={v} className={view === v ? 'on' : ''} onClick={() => go(v)}>{VIEWS[v].i}{VIEWS[v].l}</button>
        ))}
        <button className={['accounts', 'sync', 'ajustes'].includes(view) ? 'on' : ''} onClick={() => setMore(true)}>{I.more}Más</button>
      </nav>

      {more && (
        <Modal onClose={() => setMore(false)}>
          <div className="stack" style={{ gap: 4 }}>
            {(['accounts', 'sync', 'ajustes'] as View[]).map((v) => (
              <button key={v} className={`nav ${view === v ? 'on' : ''}`} onClick={() => go(v)}><span className="ico" style={{ background: ICON_BG[palette]?.[v] }}>{VIEWS[v].i}</span>{VIEWS[v].t}</button>
            ))}
          </div>
        </Modal>
      )}
      {editing && <TradeEditor trade={editing} onClose={() => setEditing(undefined)} />}
      <Toaster />
    </div>
  )
}
