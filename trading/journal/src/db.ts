import Dexie, { type EntityTable } from 'dexie'

export type Phase = 'Fase 1' | 'Fase 2' | 'Fondeada' | 'Instantánea' | 'Personal'
export type AccountStatus = 'activa' | 'aprobada' | 'suspendida' | 'cerrada'
export type DDType = 'estático' | 'trailing'

export interface Account {
  id: string
  name: string
  firm: string
  phase: Phase
  status: AccountStatus
  size: number
  startBalance: number
  currency: string
  fee: number // lo que pagaste por la cuenta (o el reset)
  purchaseDate: string // YYYY-MM-DD
  dailyDDPct: number
  maxDDPct: number
  ddType: DDType
  targetPct: number
  minDays: number
  profitSplitPct: number
  riskPerTradePct: number
  notes: string
  // vínculo con cTrader
  ctidTraderAccountId?: number
  traderLogin?: number
  isLive?: boolean
  lastSyncAt?: number
  /** Creada desde cTrader: en la primera sincronización se deducen fecha de inicio, balance inicial y tamaño. */
  autoSetup?: boolean
  brokerBalance?: number
}

export type Side = 'BUY' | 'SELL'
export type Source = 'ctrader' | 'manual' | 'csv'

export interface Trade {
  id: string
  accountId: string
  source: Source
  positionId?: number
  symbol: string
  side: Side
  openTime: number // ms
  closeTime: number // ms
  entryPrice: number
  exitPrice: number
  volumeUnits: number
  lots: number
  gross: number
  commission: number // negativo = coste
  swap: number
  net: number
  sl?: number
  tp?: number
  riskAmount?: number // riesgo planeado en dinero (para R)
  exitReason?: string // 'Stop loss' | 'Take profit' | 'Stop out' | 'Manual'
  // journal
  setup: string
  timeframe: string
  emotionBefore: string
  emotionAfter: string
  followedPlan: boolean | null
  rating: number // 0 = sin nota, 1-5
  mistakes: string[]
  tags: string[]
  notes: string
  lesson: string
  reviewed: boolean
  brokerLabel?: string
  brokerComment?: string
  updatedAt: number
}

export type ShotKind = 'antes' | 'entrada' | 'salida' | 'después'
export interface Shot {
  id: string
  tradeId: string
  kind: ShotKind
  caption: string
  blob: Blob
  createdAt: number
}

export type ExpenseType = 'Reset / reintento' | 'Suscripción' | 'Formación' | 'VPS / software' | 'Datos / señales' | 'Otro'
export interface Expense {
  id: string
  date: string
  type: ExpenseType
  amount: number
  accountId?: string
  note: string
}

export interface Payout {
  id: string
  date: string
  accountId: string
  amount: number // lo que recibes tú (después del split)
  note: string
}

export interface KV {
  key: string
  value: unknown
}

export const db = new Dexie('hive-journal') as Dexie & {
  accounts: EntityTable<Account, 'id'>
  trades: EntityTable<Trade, 'id'>
  shots: EntityTable<Shot, 'id'>
  expenses: EntityTable<Expense, 'id'>
  payouts: EntityTable<Payout, 'id'>
  kv: EntityTable<KV, 'key'>
}

db.version(1).stores({
  accounts: 'id, ctidTraderAccountId',
  trades: 'id, accountId, closeTime, symbol, setup, positionId',
  shots: 'id, tradeId',
  expenses: 'id, date, accountId',
  payouts: 'id, date, accountId',
  kv: 'key',
})

export const uid = () =>
  (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36))

export async function getKV<T>(key: string, fallback: T): Promise<T> {
  const row = await db.kv.get(key)
  return (row?.value as T) ?? fallback
}
export const setKV = (key: string, value: unknown) => db.kv.put({ key, value })

export const DEFAULT_MISTAKES = [
  'Sin stop loss',
  'Moví el stop',
  'FOMO / entrada tardía',
  'Entrada anticipada',
  'Trade de venganza',
  'Sobreoperar',
  'Lotaje excesivo',
  'Contra la tendencia',
  'Operé en noticias',
  'Cerré antes de tiempo',
  'No tomé parciales',
  'Fuera de mi horario',
  'Setup no válido',
  'Ignoré la regla diaria',
]
export const DEFAULT_SETUPS = ['Ruptura', 'Pullback', 'Reversión', 'Liquidez / barrida', 'Rango', 'Noticias']
export const DEFAULT_EMOTIONS = ['Tranquilo', 'Confiado', 'Ansioso', 'Impaciente', 'Miedo', 'Euforia', 'Frustrado', 'Cansado']
export const TIMEFRAMES = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1']

export interface Lists {
  mistakes: string[]
  setups: string[]
  emotions: string[]
}

export async function getLists(): Promise<Lists> {
  return {
    mistakes: await getKV('mistakes', DEFAULT_MISTAKES),
    setups: await getKV('setups', DEFAULT_SETUPS),
    emotions: await getKV('emotions', DEFAULT_EMOTIONS),
  }
}

export function newTrade(accountId: string, partial: Partial<Trade> = {}): Trade {
  const now = Date.now()
  return {
    id: uid(),
    accountId,
    source: 'manual',
    symbol: 'XAUUSD',
    side: 'BUY',
    openTime: now,
    closeTime: now,
    entryPrice: 0,
    exitPrice: 0,
    volumeUnits: 0,
    lots: 0,
    gross: 0,
    commission: 0,
    swap: 0,
    net: 0,
    setup: '',
    timeframe: '',
    emotionBefore: '',
    emotionAfter: '',
    followedPlan: null,
    rating: 0,
    mistakes: [],
    tags: [],
    notes: '',
    lesson: '',
    reviewed: false,
    updatedAt: now,
    ...partial,
  }
}

// Valores por defecto de FundedHive "Moderate" (los del README de trading/).
// Cada cuenta es editable: confírmalos con tu plan en la web de Funded Hive.
export function newAccount(partial: Partial<Account> = {}): Account {
  return {
    id: uid(),
    name: 'Funded Hive 5K',
    firm: 'Funded Hive',
    phase: 'Fase 1',
    status: 'activa',
    size: 5000,
    startBalance: 5000,
    currency: 'USD',
    fee: 0,
    purchaseDate: new Date().toISOString().slice(0, 10),
    dailyDDPct: 3,
    maxDDPct: 10,
    ddType: 'estático',
    targetPct: 8,
    minDays: 0,
    profitSplitPct: 80,
    riskPerTradePct: 1,
    notes: '',
    ...partial,
  }
}
