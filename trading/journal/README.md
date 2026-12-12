# Hive Journal

Journal de trading para las cuentas de fondeo de **Funded Hive** en **cTrader**. App web instalable (PWA): se instala en iPhone, Android, Windows o Mac desde el navegador, funciona sin conexión y guarda los datos solo en el dispositivo. No necesita App Store, servidor ni Claude.

**Abrir la app:** https://mey2010.github.io/Meysociety/ (cuando GitHub Pages esté activado, ver abajo).

## Qué hace

- **Sincronización con cTrader** (Open API oficial de Spotware, JSON sobre WebSocket): importa las operaciones cerradas con bruto, comisión (apertura + cierre), swap y neto reales. Se sincroniza al abrir la app y cada 5 minutos mientras está abierta. Nunca pisa lo que escribes.
- **Ficha por operación:** precios, lotes, SL/TP, riesgo planeado (→ múltiplo R), setup, temporalidad, sesión (automática), emoción antes y después, si seguiste el plan, nota de ejecución, errores cometidos, etiquetas, notas, lección y **capturas** (antes / entrada / salida / después; se pueden arrastrar, pegar o hacer foto; se comprimen a WebP).
- **Panel:** neto, acierto, profit factor, expectativa, R medio, ganancia/pérdida media, drawdown máximo, rachas, % de plan cumplido, curva de balance, P&L por día, día de la semana, hora, sesión, símbolo, setup, emoción y **coste de cada error**.
- **Diagnóstico automático:** error más caro, operaciones limpias vs. con errores, plan vs. sin plan, peor sesión/día/símbolo, perdedoras que mantienes más tiempo, operaciones de venganza (< 15 min tras una pérdida), días de sobreoperar, peso de las comisiones.
- **Informe mensual:** calendario de P&L, comparación con el mes anterior, semanas, por qué perdiste, mejores y peores operaciones, dinero del mes y plan de mejora. Imprimible a PDF.
- **Cuentas de fondeo:** reglas por cuenta (pérdida diaria, pérdida máxima estática o trailing, objetivo, días mínimos, reparto) con barras de progreso y aviso de infracción.
- **Dinero:** precio de cada cuenta, resets y otros gastos, pagos recibidos, resultado real (cobrado − gastado), ROI, tasa de aprobación, mes a mes.
- **Plan B:** importar CSV (historial exportado de cTrader u otro journal) con detección de columnas. Exportar a CSV.
- **Copias de seguridad:** un archivo JSON con todo, incluidas capturas, para guardar en iCloud/Drive o pasar a otro dispositivo.

## Conectar cTrader

Las instrucciones paso a paso están dentro de la app (pestaña **cTrader**). Resumen: crear una app en https://openapi.ctrader.com/apps con la URL de la app como *Redirect URI*, esperar a que la activen, copiar Client ID y Secret, generar el token en *Playground* con permiso *Account info* y pulsar «Conectar».

Detalles técnicos (`src/ctrader.ts`): `ProtoOAApplicationAuthReq` → `ProtoOAGetAccountListByAccessTokenReq` → `ProtoOAAccountAuthReq` → `ProtoOADealListReq` en ventanas de 7 días respetando `hasMore` y ~5 peticiones/s. Los deals se agrupan por `positionId`; la posición entra cuando el volumen cerrado iguala al abierto. Comisión = la mayor en valor absoluto entre la suma de `deal.commission` y la de `closePositionDetail.commission` (evita contarla dos veces o perder la de apertura). El token se renueva solo con `ProtoOARefreshTokenReq`.

## Desarrollo

```bash
cd trading/journal
npm install
npm run dev      # http://localhost:5173
npm test         # lógica de cTrader, estadísticas, reglas y CSV
npm run build    # genera dist/ (estático, sirve en cualquier hosting)
```

Stack: React 19 + TypeScript + Vite, Dexie (IndexedDB) para datos y capturas, Recharts. Sin backend.

## Publicación

La app está en **https://mey2010.github.io/Meysociety/**. GitHub Pages sirve la rama `gh-pages`. En cada push a `main` que toque `trading/journal/`, `.github/workflows/journal-pages.yml` pasa `npm audit`, los tests y el build, y reemplaza esa rama con la versión nueva. No hay que hacer nada a mano.

Si algún día no quieres usar GitHub: `npm run build` y sube la carpeta `dist/` a cualquier hosting estático gratuito (Netlify Drop, Cloudflare Pages). Tus datos no se mueven con el hosting: viven en tu dispositivo; usa la copia de seguridad para pasarlos.
