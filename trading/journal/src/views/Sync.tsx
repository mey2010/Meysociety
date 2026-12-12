import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, getKV, newAccount } from '../db'
import { discoverAccounts, EMPTY_CREDS, forgetCredentials, loadCreds, saveCreds, type Credentials, type CtAccount } from '../ctrader'
import { Alert, I, toast } from '../ui'
import { fmtDateTime } from '../util'

export function Sync({ onSync, syncing, status }: { onSync: () => void; syncing: boolean; status: string }) {
  const [c, setC] = useState<Credentials>(EMPTY_CREDS)
  const [found, setFound] = useState<CtAccount[]>()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const accounts = useLiveQuery(() => db.accounts.toArray(), []) ?? []
  const lastSync = useLiveQuery(() => getKV<number>('lastSync', 0), [syncing])
  useEffect(() => { loadCreds().then(setC) }, [])
  const set = <K extends keyof Credentials>(k: K, v: Credentials[K]) => setC((p) => ({ ...p, [k]: v }))
  const redirect = location.origin + location.pathname

  const connect = async () => {
    setErr(''); setBusy(true)
    try {
      await saveCreds(c)
      const list = await discoverAccounts(c)
      setC(await loadCreds())
      setFound(list)
      if (!list.length) setErr('El token es válido pero no da acceso a ninguna cuenta. Al generarlo, marca tus cuentas de Funded Hive.')
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally { setBusy(false) }
  }

  const link = async (ct: CtAccount, accountId: string) => {
    // desvincular la que la tuviera
    for (const a of accounts.filter((a) => a.ctidTraderAccountId === ct.ctidTraderAccountId)) await db.accounts.update(a.id, { ctidTraderAccountId: undefined })
    if (accountId === 'new') {
      await db.accounts.put(newAccount({ name: `Funded Hive #${ct.traderLogin ?? ct.ctidTraderAccountId}`, ctidTraderAccountId: ct.ctidTraderAccountId, traderLogin: ct.traderLogin, isLive: !!ct.isLive, autoSetup: true }))
      toast('Cuenta creada. Pulsa «Sincronizar ahora»: se importa todo su historial')
    } else if (accountId) {
      await db.accounts.update(accountId, { ctidTraderAccountId: ct.ctidTraderAccountId, traderLogin: ct.traderLogin, isLive: !!ct.isLive, lastSyncAt: undefined })
      toast('Cuenta vinculada')
    }
  }

  const linked = accounts.filter((a) => a.ctidTraderAccountId)

  return (
    <div className="grid g2" style={{ alignItems: 'start' }}>
      <div className="stack">
        <div className="card">
          <h3>Estado</h3>
          <div className="stack" style={{ gap: 10 }}>
            <div className="row between"><span className="muted">Cuentas vinculadas</span><b>{linked.length}</b></div>
            <div className="row between"><span className="muted">Versión de la app</span><b>{__BUILD__}</b></div>
            <div className="row between"><span className="muted">Última sincronización</span><b>{lastSync ? fmtDateTime(lastSync) : 'nunca'}</b></div>
            <label className="row" style={{ cursor: 'pointer' }}>
              <input type="checkbox" checked={c.autoSync} onChange={async (e) => { const n = { ...c, autoSync: e.target.checked }; setC(n); await saveCreds(n) }} style={{ width: 18, height: 18, accentColor: 'var(--honey)' }} />
              <span>Sincronizar sola al abrir la app y cada 5 minutos mientras esté abierta</span>
            </label>
            {status && (status.startsWith('Error')
              ? <Alert><b>{status.includes('✓') ? 'Algunas cuentas no se sincronizaron' : 'La sincronización falló'}</b><span style={{ whiteSpace: 'pre-line', display: 'block' }}>{status.replace(/^Error: /, '')}</span></Alert>
              : <div className="note" style={{ whiteSpace: 'pre-line' }}>{status}</div>)}
            <button className="btn primary" disabled={syncing || !linked.length} onClick={onSync}>{I.sync} {syncing ? 'Sincronizando…' : 'Sincronizar ahora'}</button>
          </div>
        </div>

        <div className="card">
          <h3>Credenciales de cTrader Open API</h3>
          <div className="stack">
            <label className="f">Client ID<input className="in" value={c.clientId} onChange={(e) => set('clientId', e.target.value)} autoComplete="new-password" spellCheck={false} autoCapitalize="off" /></label>
            <label className="f">Client Secret<input className="in" type="password" value={c.clientSecret} onChange={(e) => set('clientSecret', e.target.value)} autoComplete="new-password" spellCheck={false} autoCapitalize="off" /></label>
            <label className="f">Access token<input className="in" type="password" value={c.accessToken} onChange={(e) => set('accessToken', e.target.value)} autoComplete="new-password" spellCheck={false} autoCapitalize="off" /></label>
            <label className="f">Refresh token (para renovar solo el acceso)<input className="in" type="password" value={c.refreshToken} onChange={(e) => set('refreshToken', e.target.value)} autoComplete="new-password" spellCheck={false} autoCapitalize="off" /></label>
            {err && <Alert><b>No se pudo conectar</b>{err}</Alert>}
            <button className="btn primary" disabled={busy || !c.clientId || !c.clientSecret || !c.accessToken} onClick={connect}>{I.link} {busy ? 'Conectando…' : 'Conectar y buscar mis cuentas'}</button>
            {c.accessToken && (
              <button className="btn danger" onClick={async () => {
                if (!confirm('¿Borrar las claves de cTrader de este dispositivo? Tus operaciones se quedan.')) return
                await forgetCredentials(); setC(await loadCreds()); setFound(undefined); toast('Claves borradas. Revócalas también en openapi.ctrader.com')
              }}>Desconectar y borrar claves</button>
            )}
            <div className="faint" style={{ fontSize: 12.5, lineHeight: 1.5 }}>Permiso de solo lectura obligatorio: la app rechaza tokens que puedan operar y nunca envía órdenes. Las claves se guardan solo en este dispositivo y viajan únicamente a los servidores de cTrader. No se incluyen en las copias de seguridad.</div>
          </div>
        </div>

        {found && (
          <div className="card">
            <h3>Cuentas encontradas</h3>
            {found.map((ct) => {
              const cur = accounts.find((a) => a.ctidTraderAccountId === ct.ctidTraderAccountId)
              return (
                <div key={ct.ctidTraderAccountId} className="row between" style={{ padding: '10px 0', borderBottom: '1px solid var(--line2)' }}>
                  <div>
                    <b>#{ct.traderLogin ?? ct.ctidTraderAccountId}</b> <span className={`tag ${ct.isLive ? 'honey' : ''}`}>{ct.isLive ? 'live' : 'demo'}</span>
                    <div className="faint" style={{ fontSize: 12.5 }}>{ct.brokerTitleShort ?? 'cTrader'}</div>
                  </div>
                  <select className="in" style={{ width: 'auto' }} value={cur?.id ?? ''} onChange={(e) => link(ct, e.target.value)}>
                    <option value="">No vincular</option>
                    {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    <option value="new">＋ Crear cuenta nueva</option>
                  </select>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div className="card">
        <h3>Cómo conectar (una sola vez, unos 10 minutos)</h3>
        <ol className="steps">
          <li><span>Entra en <a href="https://openapi.ctrader.com/apps" target="_blank" rel="noreferrer">openapi.ctrader.com/apps</a> con tu <b>cTrader ID</b> (el mismo con el que entras a las cuentas de Funded Hive).</span></li>
          <li><span>Pulsa <b>Add new app</b>. Nombre: «Mi journal». En <b>Redirect URI</b> pon <code style={{ wordBreak: 'break-all' }}>{redirect}</code>. Envíala; Spotware suele activarla en pocas horas o días.</span></li>
          <li><span>Cuando aparezca como <b>Active</b>, copia el <b>Client ID</b> y el <b>Secret</b> en este formulario.</span></li>
          <li><span>En la misma app pulsa <b>Playground</b> → elige el permiso <b>Account info</b> (solo lectura, basta para el journal) → <b>Get token</b>, autoriza tus cuentas de Funded Hive y copia el <b>Access token</b> y el <b>Refresh token</b>.</span></li>
          <li><span>Pulsa <b>Conectar y buscar mis cuentas</b> y vincula cada cuenta de cTrader con su cuenta del journal (o crea una nueva).</span></li>
          <li><span>Pulsa <b>Sincronizar ahora</b>. La primera vez se importa <b>todo el historial</b> de cada cuenta (hasta 2 años), con su comisión y swap reales; las cuentas creadas aquí se configuran solas: fecha de inicio, balance inicial y tamaño. Solo te queda poner el precio que pagaste y revisar las reglas.</span></li>
        </ol>
        <div className="note" style={{ marginTop: 16 }}>
          <b>Qué hace solo y qué no:</b> mientras la app esté abierta (móvil u ordenador) se sincroniza al abrirla y cada 5 minutos. Con la app cerrada no puede descargar nada; al abrirla trae todo lo pendiente, sin perder operaciones. Lo que escribes (notas, errores, capturas) nunca se pisa al sincronizar.
        </div>
        <div className="faint" style={{ fontSize: 12.5, marginTop: 12, lineHeight: 1.5 }}>Si Funded Hive no permitiera el acceso por Open API a sus cuentas, usa el plan B: <b>Operaciones → Importar CSV</b> con el historial exportado desde cTrader.</div>
      </div>
    </div>
  )
}
