import { db, type Trade } from './db'

export function fmtMoney(n: number, cur = 'USD', sign = false) {
  const s = new Intl.NumberFormat('es-ES', { style: 'currency', currency: cur, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(n))
  if (n < 0) return `−${s}`
  return sign && n > 0 ? `+${s}` : s
}
export const fmtPct = (n: number, d = 1) => `${(n * 100).toFixed(d).replace('.', ',')}%`
export const fmtNum = (n: number, d = 2) => n.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d })
export const fmtPrice = (n: number) => (n ? n.toLocaleString('es-ES', { maximumFractionDigits: 5 }) : '—')
export const fmtDate = (ms: number) => new Date(ms).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: '2-digit' })
export const fmtDateTime = (ms: number) => new Date(ms).toLocaleString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
export function fmtDuration(ms: number) {
  const m = Math.round(ms / 60000)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} h ${m % 60} min`
  return `${Math.floor(h / 24)} d ${h % 24} h`
}
export const monthLabel = (key: string) => {
  const [y, m] = key.split('-').map(Number)
  const s = new Date(y, m - 1, 1).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })
  return s[0].toUpperCase() + s.slice(1)
}
export const toLocalInput = (ms: number) => {
  const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60000)
  return d.toISOString().slice(0, 16)
}
export const fromLocalInput = (s: string) => new Date(s).getTime()
export const pnlClass = (n: number) => (n > 0 ? 'pos' : n < 0 ? 'neg' : 'muted')

/** Reduce capturas a máx. 2000 px en WebP/JPEG para que quepan cientos en el dispositivo. */
export async function compressImage(file: Blob, max = 2000): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file)
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height))
    const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale)
    const canvas = document.createElement('canvas')
    canvas.width = w; canvas.height = h
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h)
    const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.86))
    if (out && out.size < file.size) return out
    return file
  } catch {
    return file
  }
}

const blobToDataUrl = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = rej; r.readAsDataURL(b) })
const dataUrlToBlob = async (u: string) => {
  const [head, b64] = u.split(',', 2)
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: head.slice(5, head.indexOf(';')) })
}

export async function exportBackup() {
  const shots = await db.shots.toArray()
  const data = {
    app: 'hive-journal',
    version: 1,
    exportedAt: new Date().toISOString(),
    accounts: await db.accounts.toArray(),
    trades: await db.trades.toArray(),
    expenses: await db.expenses.toArray(),
    payouts: await db.payouts.toArray(),
    kv: (await db.kv.toArray()).filter((k) => k.key !== 'ctrader'), // las claves de cTrader no salen del dispositivo
    shots: await Promise.all(shots.map(async (s) => ({ ...s, blob: await blobToDataUrl(s.blob) }))),
  }
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
  download(blob, `hive-journal-${new Date().toISOString().slice(0, 10)}.json`)
}

export async function importBackup(file: File) {
  const data = JSON.parse(await file.text())
  if (data.app !== 'hive-journal') throw new Error('Este archivo no es una copia de Hive Journal')
  await db.transaction('rw', [db.accounts, db.trades, db.expenses, db.payouts, db.kv, db.shots], async () => {
    await db.accounts.bulkPut(data.accounts ?? [])
    await db.trades.bulkPut(data.trades ?? [])
    await db.expenses.bulkPut(data.expenses ?? [])
    await db.payouts.bulkPut(data.payouts ?? [])
    await db.kv.bulkPut((data.kv ?? []).filter((k: { key?: unknown }) => typeof k?.key === 'string' && k.key !== 'ctrader'))
  })
  for (const s of data.shots ?? []) {
    // Solo imágenes incrustadas (data:image/…); nada que obligue a descargar de una URL externa
    if (typeof s?.blob !== 'string' || !/^data:image\/(png|jpe?g|webp|gif);base64,/.test(s.blob)) continue
    await db.shots.put({ ...s, blob: await dataUrlToBlob(s.blob) })
  }
  return { trades: (data.trades ?? []).length, shots: (data.shots ?? []).length }
}

export function download(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

export function exportCsv(trades: Trade[]) {
  const cols: (keyof Trade)[] = ['symbol', 'side', 'openTime', 'closeTime', 'entryPrice', 'exitPrice', 'lots', 'gross', 'commission', 'swap', 'net', 'riskAmount', 'setup', 'timeframe', 'emotionBefore', 'emotionAfter', 'followedPlan', 'rating', 'mistakes', 'tags', 'notes', 'lesson']
  const esc = (v: unknown) => {
    const s = Array.isArray(v) ? v.join(' | ') : v === undefined || v === null ? '' : String(v)
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const rows = trades.map((t) => cols.map((c) => (c === 'openTime' || c === 'closeTime' ? new Date(t[c] as number).toISOString() : esc(t[c]))).join(';'))
  download(new Blob(['﻿' + [cols.join(';'), ...rows].join('\n')], { type: 'text/csv' }), 'operaciones.csv')
}
