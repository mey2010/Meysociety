import { useEffect, useState } from 'react'
import { db, getLists, setKV, type Lists } from '../db'
import { I, toast } from '../ui'
import { exportBackup, importBackup } from '../util'

export function Settings({ theme, setTheme, palette, setPalette }: { theme: string; setTheme: (t: string) => void; palette: string; setPalette: (p: string) => void }) {
  const [lists, setLists] = useState<Lists>()
  const [usage, setUsage] = useState('')
  const [persisted, setPersisted] = useState<boolean>()
  useEffect(() => {
    getLists().then(setLists)
    navigator.storage?.estimate?.().then((e) => setUsage(`${((e.usage ?? 0) / 1048576).toFixed(1)} MB usados de ${((e.quota ?? 0) / 1073741824).toFixed(1)} GB disponibles`))
    navigator.storage?.persisted?.().then(setPersisted)
  }, [])

  const saveList = async (k: keyof Lists, text: string) => {
    const v = text.split('\n').map((s) => s.trim()).filter(Boolean)
    await setKV(k, v)
    setLists((p) => (p ? { ...p, [k]: v } : p))
    toast('Lista guardada')
  }

  const wipe = async () => {
    if (!confirm('Esto borra TODAS tus operaciones, capturas y cuentas de este dispositivo. ¿Hiciste una copia de seguridad?')) return
    if (prompt('Escribe BORRAR para confirmar') !== 'BORRAR') return
    await db.delete()
    location.hash = ''
    location.reload()
  }

  return (
    <div className="grid g2" style={{ alignItems: 'start' }}>
      <div className="stack">
        <div className="card">
          <h3>Copia de seguridad</h3>
          <p className="muted" style={{ fontSize: 14, lineHeight: 1.5, marginTop: 0 }}>Tus datos viven solo en este dispositivo. Descarga una copia cada semana (incluye capturas) y guárdala en iCloud/Drive. Con ella pasas todo a otro móvil u ordenador.</p>
          <div className="row">
            <button className="btn primary" onClick={() => exportBackup().then(() => setKV('lastBackup', Date.now()))}>{I.down} Descargar copia</button>
            <label className="btn">{I.up} Restaurar copia
              <input type="file" accept=".json,application/json" hidden onChange={async (e) => {
                const f = e.target.files?.[0]; if (!f) return
                try { const r = await importBackup(f); toast(`Restauradas ${r.trades} operaciones y ${r.shots} capturas`) } catch (er) { toast(er instanceof Error ? er.message : 'Archivo no válido') }
              }} />
            </label>
          </div>
          <div className="faint" style={{ fontSize: 12.5, marginTop: 12 }}>
            {usage} · {persisted ? 'Almacenamiento protegido ✓' : (
              <button className="btn sm" style={{ marginLeft: 6 }} onClick={async () => { const ok = await navigator.storage?.persist?.(); setPersisted(ok); toast(ok ? 'Almacenamiento protegido' : 'El navegador no lo permitió: instala la app en la pantalla de inicio') }}>Proteger almacenamiento</button>
            )}
          </div>
        </div>

        <div className="card">
          <h3>Instalar en el móvil o el ordenador</h3>
          <ol className="steps">
            <li><span><b>iPhone:</b> abre esta web en <b>Safari</b> → botón Compartir → <b>Añadir a pantalla de inicio</b>.</span></li>
            <li><span><b>Android:</b> en Chrome, menú ⋮ → <b>Instalar aplicación</b>.</span></li>
            <li><span><b>PC / Mac:</b> en Chrome o Edge, icono de instalar en la barra de direcciones.</span></li>
          </ol>
          <div className="note" style={{ marginTop: 14 }}>Instalada funciona sin internet, sin App Store y sin depender de Claude. En iPhone, instálala: así Safari no borra los datos por inactividad.</div>
        </div>

        <div className="card">
          <h3>Apariencia</h3>
          <div className="list-row"><span>Modo</span>
            <div className="seg">
              {[['dark', 'Oscuro'], ['light', 'Claro']].map(([v, l]) => <button key={v} className={theme === v ? 'on' : ''} onClick={() => setTheme(v)}>{l}</button>)}
            </div>
          </div>
          {([['miel', 'Miel', 'linear-gradient(135deg,#ffcf5c,#e8951a)'], ['ms', 'Mey Society', 'linear-gradient(135deg,#ae20f8,#4b5bff,#5fccf9)']] as const).map(([v, l, g]) => (
            <button key={v} className="list-row" style={{ width: '100%', background: 'none', border: 0, cursor: 'pointer', color: 'var(--text)' }} onClick={() => setPalette(v)}>
              <span><span className="swatch" style={{ background: g }} />{l}</span>
              {palette === v && <span className="honey" style={{ fontWeight: 700 }}>✓</span>}
            </button>
          ))}
        </div>

        <div className="card">
          <h3>Zona peligrosa</h3>
          <button className="btn danger" onClick={wipe}>{I.trash} Borrar todos los datos</button>
        </div>
      </div>

      <div className="stack">
        {lists && ([['mistakes', 'Errores (uno por línea)'], ['setups', 'Setups / estrategias'], ['emotions', 'Emociones']] as const).map(([k, l]) => (
          <div className="card" key={k}>
            <h3>{l}</h3>
            <textarea className="in" style={{ minHeight: k === 'mistakes' ? 280 : 150 }} defaultValue={lists[k].join('\n')} onBlur={(e) => saveList(k, e.target.value)} />
            <div className="faint" style={{ fontSize: 12, marginTop: 6 }}>Se guarda al salir del campo.</div>
          </div>
        ))}
      </div>
    </div>
  )
}
