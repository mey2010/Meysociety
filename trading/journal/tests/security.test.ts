import { describe, expect, it } from 'vitest'
import { ALLOWED_OUT, CTraderClient, HOSTS, isTradeScope, PT } from '../src/ctrader'

// Mensajes de trading de cTrader Open API (OpenApiModelMessages.proto)
const TRADING = { NEW_ORDER: 2106, CANCEL_ORDER: 2108, AMEND_ORDER: 2109, AMEND_POSITION_SLTP: 2110, CLOSE_POSITION: 2111 }

describe('seguridad de la conexión con cTrader', () => {
  it('la lista blanca no incluye ningún mensaje que opere', () => {
    for (const t of Object.values(TRADING)) expect(ALLOWED_OUT.has(t)).toBe(false)
    expect([...ALLOWED_OUT].sort()).toEqual([PT.HEARTBEAT, PT.APP_AUTH_REQ, PT.ACCOUNT_AUTH_REQ, PT.SYMBOLS_LIST_REQ, PT.SYMBOL_BY_ID_REQ, PT.TRADER_REQ, PT.DEAL_LIST_REQ, PT.ORDER_LIST_REQ, PT.ACCOUNTS_BY_TOKEN_REQ, PT.REFRESH_TOKEN_REQ].sort())
  })
  it('el cliente se niega a enviar órdenes aunque se lo pidan', async () => {
    const c = new CTraderClient(false)
    for (const t of Object.values(TRADING)) await expect(c.request(t, { ctidTraderAccountId: 1 }, 0, 50)).rejects.toThrow(/bloqueado/)
  })
  it('detecta tokens con permiso de operar', () => {
    expect(isTradeScope(1)).toBe(true)
    expect(isTradeScope('SCOPE_TRADE')).toBe(true)
    expect(isTradeScope(0)).toBe(false)
    expect(isTradeScope('SCOPE_VIEW')).toBe(false)
    expect(isTradeScope(undefined)).toBe(false)
  })
  it('solo se conecta a los servidores oficiales por TLS', () => {
    expect(Object.values(HOSTS)).toEqual(['wss://live.ctraderapi.com:5036', 'wss://demo.ctraderapi.com:5036'])
    expect(new CTraderClient(true).host).toBe(HOSTS.live)
    expect(new CTraderClient(false).host).toBe(HOSTS.demo)
  })
})
