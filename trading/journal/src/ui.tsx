import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Area, AreaChart, Bar, BarChart, Cell, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { fmtMoney, pnlClass } from './util'

const P = (d: string) => <path d={d} />
const icon = (children: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
)
export const I = {
  dash: icon(<>{P('M3 13h8V3H3zM13 21h8V11h-8zM13 3v6h8V3zM3 21h8v-6H3z')}</>),
  list: icon(<>{P('M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01')}</>),
  cal: icon(<><rect x="3" y="4" width="18" height="18" rx="2" />{P('M16 2v4M8 2v4M3 10h18')}</>),
  wallet: icon(<>{P('M20 12V8H6a2 2 0 0 1 0-4h12v4')}{P('M4 6v12a2 2 0 0 0 2 2h14v-4')}{P('M18 12a2 2 0 0 0 0 4h4v-4z')}</>),
  shield: icon(<>{P('M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z')}</>),
  link: icon(<>{P('M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7')}{P('M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7')}</>),
  gear: icon(<><circle cx="12" cy="12" r="3" />{P('M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z')}</>),
  more: icon(<><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>),
  plus: icon(<>{P('M12 5v14M5 12h14')}</>),
  sync: icon(<>{P('M21 12a9 9 0 0 1-15.5 6.2L3 16')}{P('M3 12a9 9 0 0 1 15.5-6.2L21 8')}{P('M21 3v5h-5M3 21v-5h5')}</>),
  x: icon(<>{P('M18 6 6 18M6 6l12 12')}</>),
  img: icon(<><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" />{P('m21 15-5-5L5 21')}</>),
  trash: icon(<>{P('M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6')}</>),
  down: icon(<>{P('M12 3v12M7 10l5 5 5-5M5 21h14')}</>),
  up: icon(<>{P('M12 21V9M7 14l5-5 5 5M5 3h14')}</>),
  chev: icon(<>{P('m9 18 6-6-6-6')}</>),
  bulb: icon(<>{P('M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z')}</>),
  print: icon(<>{P('M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2')}<rect x="6" y="14" width="12" height="8" /></>),
}

export const Logo = ({ size = 30 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64">
    <rect width="64" height="64" rx="16" fill="#14161c" />
    <path d="M32 9 51.5 20.25v22.5L32 54 12.5 42.75v-22.5z" fill="none" stroke="#f5b531" strokeWidth="4" strokeLinejoin="round" />
    <path d="M21 39l7-8 5 4 10-12" fill="none" stroke="#ffcf5c" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/** Señal de aviso: triángulo con exclamación. */
export const AlertGlyph = ({ size = 18, color = '#1c1600' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M10.3 3.9 1.8 18.2A2 2 0 0 0 3.5 21h17a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0z" stroke={color} strokeWidth="2" strokeLinejoin="round" />
    <path d="M12 9v4.5" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="12" cy="17.2" r="1.35" fill={color} />
  </svg>
)
/** Aviso importante: icono amarillo con el triángulo y el texto al lado. */
export function Alert({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div className="alert" role="alert" style={style}>
      <span className="alert-ico"><AlertGlyph /></span>
      <div>{children}</div>
    </div>
  )
}

export const getPalette = () => document.documentElement.dataset.palette ?? 'miel'
export const BRAND = { miel: { name: 'Hive Journal' }, ms: { name: 'MS Journal' } } as const
export function BrandMark({ size = 40 }: { size?: number }) {
  const ms = getPalette() === 'ms'
  return ms
    ? <img src="./logo.png" width={size} height={size} alt="Mey Society" style={{ borderRadius: '50%', boxShadow: '0 10px 30px -10px #ae20f8' }} />
    : <Logo size={size} />
}

export function Kpi({ label, value, sub, cls, hero, right }: { label: string; value: ReactNode; sub?: ReactNode; cls?: string; hero?: boolean; right?: ReactNode }) {
  return (
    <div className={`card kpi ${hero ? 'hero' : ''}`}>
      <div className="l"><span>{label}</span>{right}</div>
      <div className={`v ${cls ?? ''}`}>{value}</div>
      {sub !== undefined && <div className="s">{sub}</div>}
    </div>
  )
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: { v: T; l: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg">
      {options.map((o) => <button key={o.v} className={o.v === value ? 'on' : ''} onClick={() => onChange(o.v)}>{o.l}</button>)}
    </div>
  )
}

const tipStyle = { background: 'var(--card2)', border: '1px solid var(--line)', borderRadius: 10, fontSize: 13, color: 'var(--text)' }

export function EquityChart({ data, base = 0, cur }: { data: { i: number; equity: number; time: number }[]; base?: number; cur: string }) {
  const up = (data.at(-1)?.equity ?? base) >= base
  const color = up ? 'var(--pos)' : 'var(--neg)'
  const pts = [{ i: 0, equity: base, time: data[0]?.time ?? 0 }, ...data]
  return (
    <ResponsiveContainer width="100%" height={250}>
      <AreaChart data={pts} margin={{ top: 6, right: 4, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="eq" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={up ? '#2fd48a' : '#ff5c6c'} stopOpacity={0.28} />
            <stop offset="100%" stopColor={up ? '#2fd48a' : '#ff5c6c'} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="var(--line)" strokeDasharray="2 4" vertical={false} />
        <XAxis dataKey="i" tick={{ fill: 'var(--faint)', fontSize: 11 }} tickLine={false} axisLine={false} />
        <YAxis domain={['auto', 'auto']} tick={{ fill: 'var(--faint)', fontSize: 11 }} tickLine={false} axisLine={false} width={58} tickFormatter={(v) => Math.round(v).toLocaleString('es-ES')} />
        <ReferenceLine y={base} stroke="var(--faint)" strokeDasharray="4 4" />
        <Tooltip contentStyle={tipStyle} formatter={(v) => [fmtMoney(Number(v), cur), 'Balance']} labelFormatter={(i) => `Operación #${i}`} />
        <Area type="monotone" dataKey="equity" stroke={color} strokeWidth={2} fill="url(#eq)" dot={false} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  )
}

export function PnlBars({ data, cur, height = 220 }: { data: { k: string; v: number }[]; cur: string; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 6, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="var(--line)" strokeDasharray="2 4" vertical={false} />
        <XAxis dataKey="k" tick={{ fill: 'var(--faint)', fontSize: 11 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
        <YAxis tick={{ fill: 'var(--faint)', fontSize: 11 }} tickLine={false} axisLine={false} width={52} tickFormatter={(v) => Math.round(v).toLocaleString('es-ES')} />
        <ReferenceLine y={0} stroke="var(--line)" />
        <Tooltip cursor={{ fill: 'var(--card2)' }} contentStyle={tipStyle} formatter={(v) => [fmtMoney(Number(v), cur), 'Neto']} />
        <Bar dataKey="v" radius={[4, 4, 4, 4]} isAnimationActive={false}>
          {data.map((d, i) => <Cell key={i} fill={d.v >= 0 ? '#2fd48a' : '#ff5c6c'} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Barras horizontales centradas en cero (ganancia a la derecha, pérdida a la izquierda). */
export function HBars({ rows, cur, extra }: { rows: { key: string; net: number; count: number; winRate: number }[]; cur: string; extra?: (r: { count: number; winRate: number }) => ReactNode }) {
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.net)))
  if (!rows.length) return <div className="faint" style={{ fontSize: 13.5 }}>Sin datos todavía.</div>
  return (
    <div>
      {rows.map((r) => {
        const w = (Math.abs(r.net) / max) * 50
        return (
          <div className="hbar" key={r.key}>
            <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.key}>
              {r.key} <span className="faint" style={{ fontSize: 12 }}>· {extra ? extra(r) : `${r.count}`}</span>
            </div>
            <div className="track">
              <i style={{ left: '50%', width: 1, background: 'var(--line)' }} />
              <i style={r.net >= 0 ? { left: '50%', width: `${w}%`, background: 'var(--pos)' } : { right: '50%', width: `${w}%`, background: 'var(--neg)' }} />
            </div>
            <div className={`num ${pnlClass(r.net)}`} style={{ fontSize: 13, minWidth: 82, textAlign: 'right' }}>{fmtMoney(r.net, cur)}</div>
          </div>
        )
      })}
    </div>
  )
}

export function Stars({ value, onChange }: { value: number; onChange?: (n: number) => void }) {
  return (
    <span className="stars">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" className={n <= value ? 'on' : ''} onClick={() => onChange?.(n === value ? 0 : n)} aria-label={`${n} estrellas`}>★</button>
      ))}
    </span>
  )
}

let toastFn: ((s: string) => void) | undefined
export const toast = (s: string) => toastFn?.(s)
export function Toaster() {
  const [msg, setMsg] = useState<string>()
  useEffect(() => {
    let t: number
    toastFn = (s) => { setMsg(s); clearTimeout(t); t = window.setTimeout(() => setMsg(undefined), 3600) }
  }, [])
  return msg ? <div className="toast">{msg}</div> : null
}

export function Modal({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="overlay" style={{ justifyContent: 'center' }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">{children}</div>
    </div>
  )
}

export function useObjectUrl(blob?: Blob) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) return
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}
