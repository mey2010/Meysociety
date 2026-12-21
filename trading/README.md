# Trading: oro (XAUUSD) en FundedHive / cTrader

Equipo nocturno de cuatro roles:

- **Radar** investiga setups.
- **Lab** los backtestea y los mata si no aguantan.
- **Forge** construye el bot.
- **Shield** aprueba o bloquea cada orden.

Las fichas de los setups ganadores están en [`ESTRATEGIAS.md`](ESTRATEGIAS.md).

## Estructura

| Ruta | Qué es |
|---|---|
| `research/data_histdata.py` | Descarga velas de 1m de XAUUSD de HistData.com (fuente principal) |
| `research/data_dukascopy.py`, `research/spread_sample.py` | Muestra del spread real (Dukascopy limita a 1 archivo/min) |
| `research/setups.py` | Radar: los 44 setups candidatos, cada uno explicado en una frase |
| `research/engine.py` | Motor de backtest sobre velas de 1m (ask/bid, slippage, stop antes que TP) |
| `research/lab.py` | Lab: walk-forward 12m/3m, stress ×2, Monte Carlo del examen y de la fondeada, filtro anti-HFT |
| `research/test_engine.py` | Tests del motor (`python3 -m pytest research/test_engine.py`) |
| `results/` | Salidas de Lab: `results.json`, `leaderboard.csv`, trades fuera de muestra |
| `cbot/GoldShield/` | El cBot para cTrader (C#): `GoldShieldBot.cs`, `Shield.cs`, `Setups.cs`, `SetupCore.cs`, `Modes.cs` |
| `cbot/GoldShield.Tests/` | Tests de Shield y de paridad Python ↔ C# (`dotnet test`) |
| `cbot/EngulfingAlert/` | Asistente que avisa de velas envolventes en XAUUSD (5m, 15m, 1h, 4h); no opera |
| `cbot/EngulfingAlert.Tests/` | Tests de la regla de la envolvente (`dotnet test`) |
| `cbot/HiveGuard/` | **Guardián de riesgo para operar a mano**: cierra operaciones que rompen tus reglas y te bloquea al llegar a tu límite (`GuardCore.cs` + `HiveGuardBot.cs`) |
| `cbot/HiveGuard/windows/` | `HiveGuardLock.ps1`: cierra cTrader en Windows mientras estés bloqueado |
| `cbot/HiveGuard.Tests/` | Tests de las reglas del guardián (`dotnet test`) |
| `tradingview/Confluencia3m5m.pine` | Aviso cuando tu indicador de TradingView (aunque sea por invitación) da la misma señal en 3m y 5m |
| `journal/` | Hive Journal: app de registro de operaciones con sincronización con cTrader (ver `journal/README.md`) |
| `data/` | Datos descargados (no se suben; se regeneran con los scripts) |

## Asistente de velas envolventes (EngulfingAlert)

Avisa, sin operar, cada vez que **cierra** una vela envolvente en XAUUSD en **5m, 15m, 1h y 4h**
(cada temporalidad se puede apagar). Corre en cTrader con las velas de tu bróker, así que lo que
avisa es lo mismo que ves en tu gráfico.

**Regla** (`cbot/EngulfingAlert/EngulfingCore.cs`), comparando la vela que cerró con la anterior:

| | Máximo | Mínimo | Cuerpo |
|---|---|---|---|
| Alcista | mayor que el máximo anterior | menor que el mínimo anterior | cierre > apertura |
| Bajista | mayor que el máximo anterior | menor que el mínimo anterior | cierre < apertura |

"Mayor/menor" es estricto: un máximo o mínimo igual no cuenta. Una vela sin cuerpo no avisa.

**Cuándo avisa:** con el primer tick de la vela siguiente (en el oro, menos de un segundo después
del cierre). Avisa por ventana emergente + sonido en cTrader, por Telegram y, si querés, por email.

**Instalación (unos 5 minutos):**

1. **Telegram** (para recibirlo en el celular): en Telegram, hablale a `@BotFather`, mandá
   `/newbot` y guardá el *token*. Después mandale cualquier mensaje a tu bot nuevo y abrí
   `https://api.telegram.org/bot<TOKEN>/getUpdates` en el navegador: tu *chat id* es el número
   de `"chat":{"id": ...}`.
2. **cBot:** en cTrader Desktop, *Algo* → *New cBot* → `EngulfingAlert`. Pegar
   `EngulfingCore.cs` y `EngulfingAlertBot.cs` (como dos archivos del proyecto o uno tras otro
   en el mismo archivo) → *Build*.
3. **Instancia:** agregarla sobre **XAUUSD** (el timeframe del gráfico da igual), cargar token y
   chat id en el grupo *Telegram* y darle *Start*. Al arrancar manda "✅ EngulfingAlert activo"
   a Telegram: si no llega, el log dice por qué.
4. **Dejarlo corriendo 24/5:** cTrader Cloud (*Run in cloud*) o un VPS / PC con cTrader abierto.
   Si la PC se apaga, no hay avisos.

El log muestra a qué hora abrió la última vela de 4h: las velas de 4h siguen el horario de tu
bróker, igual que tu gráfico.

## Guardián de riesgo para operar a mano (HiveGuard)

HiveGuard no abre operaciones. Vigila **toda la cuenta** (todos los símbolos) mientras operas a mano
y hace cumplir tus reglas aunque en ese momento no quieras cumplirlas.

**Qué hace** (reglas en `cbot/HiveGuard/GuardCore.cs`, testeadas):

| Situación | Reacción |
|---|---|
| Abres más lotes que tu máximo por operación o en total | Cierra la operación al instante y te dice qué lotaje te correspondía con ese stop |
| El stop arriesga más que tu % por operación | Cierra la operación |
| Si el stop se toca, rompes tu límite del día o el máximo (contando lo que ya arriesgan tus otras posiciones) | Cierra la operación |
| Abres sin stop loss | Tienes 20 s para ponerlo; si no, la cierra |
| Pones o alejas el stop después de abrir y el riesgo se pasa | Cierra la operación |
| Más operaciones en el día, o más posiciones abiertas, de las permitidas | Cierra la nueva |
| Pérdida cerrada | 30 min de pausa anti-revancha: cierra cualquier operación nueva |
| 3 pérdidas seguidas | Bloqueo hasta el día siguiente |
| Consumes el 50 / 75 / 90% del margen del día | Aviso emergente con sonido |
| Equity toca **tu** límite diario | Cierra todo, cancela pendientes y bloquea hasta el reinicio del día |
| Equity toca **tu** drawdown máximo | Cierra todo y bloquea **sin fecha**: solo se libera escribiendo `ACEPTO EL RIESGO` en el parámetro *Frase de desbloqueo total* |

Los bloqueos se guardan: reiniciar el cBot o cTrader no los borra. En el gráfico se ve un panel con
tu estado, cuánto margen te queda y el lotaje máximo para un stop de referencia.

**Instalación (unos 10 minutos):**

1. **cBot:** en cTrader Desktop, *Algo* → *New cBot* → `HiveGuard`. Pegar `GuardCore.cs` y
   `HiveGuardBot.cs` (como dos archivos del proyecto o uno tras otro) → *Build*.
2. **Instancia:** agregarla sobre cualquier gráfico de la cuenta (vigila todos los símbolos). Al darle
   *Start*, cTrader pide permiso de **acceso total**: es solo para escribir `Documentos\HiveGuard\`.
3. **Parámetros** (los de la firma son orientativos: confírmalos en tu panel de Funded Hive):

   | Parámetro | Valor de partida |
   |---|---|
   | Balance inicial de la cuenta | el de tu cuenta (p. ej. 5000) |
   | Drawdown diario / máximo de la firma % | los de tu programa (Moderate: 3 / 6) |
   | Mi límite diario % | **por debajo** del de la firma (2,5 con 3%) |
   | Mi drawdown máximo % | **por debajo** del de la firma (5 con 6%) |
   | Base del día | *MayorBalanceEquity* (la más estricta) salvo que tu firma use solo balance |
   | Hora UTC de reinicio del día | la del reinicio diario de tu firma |
   | Riesgo máx. por operación %, lotes máx., operaciones/día | tu plan; con oro, 1 lote = 100 oz |

   Guardar con clic derecho → *Save parameters* para no reescribirlos.
4. **Bloqueo de Windows (opcional, recomendado):** copiar la carpeta `cbot/HiveGuard/windows/` al PC y,
   en PowerShell dentro de ella:
   `powershell -ExecutionPolicy Bypass -File .\Instalar-HiveGuardLock.ps1 -RequireGuard`.
   Queda corriendo oculto en cada inicio de sesión. Mientras estés bloqueado, cierra cTrader cada vez
   que lo abras y te muestra el motivo y hasta cuándo. Con `-RequireGuard`, además, cierra cTrader si
   lleva 3 minutos abierto sin HiveGuard corriendo. Cerrar cTrader no cierra posiciones.

**Límites honestos:** HiveGuard corre dentro de cTrader Desktop. No protege lo que hagas desde
cTrader Web o la app del móvil, y si detienes el cBot dejas de estar protegido (con `-RequireGuard`
eso te cuesta como mucho 3 minutos). Cierra operaciones **después** de que se abren: entre la
apertura y el cierre pagas el spread y la comisión. El bloqueo de Windows cierra cualquier cTrader,
también el de otras cuentas.

## Confluencia 3m + 5m en TradingView

`tradingview/Confluencia3m5m.pine` avisa cuando **tu indicador** da la misma señal (compra o venta)
en 3m y en 5m sobre velas que coinciden. Sirve con indicadores por invitación porque no lee su
código, solo lo que dibujan.

**Requisito:** que tu indicador tenga el ajuste **Temporalidad** en su configuración (el engranaje).
Si no lo tiene, este método no sirve: hace falta la vía de alertas + webhook (ver abajo).

1. Gráfico en **3 minutos**. Añadir tu indicador normal.
2. Añadirlo **otra vez** con *Temporalidad = 5 minutos* y *Esperar al cierre de la temporalidad* activado.
3. *Editor Pine* → pegar `Confluencia3m5m.pine` → *Guardar* → *Añadir al gráfico*.
4. En los ajustes del script, elegir en cada desplegable la serie de señal de cada copia
   (aparecen con el nombre del indicador, p. ej. "MiIndicador: Buy"). Si tu indicador marca compra
   y venta en una sola serie (+1 / −1), cambiar *Cómo marca la señal* a "serie con signo".
   Mientras falte algo, el script lo dice en un cartel naranja arriba a la derecha.
5. *Crear alerta* → Condición **Confluencia 3m + 5m** → *Cualquier llamada a la función alert()* →
   *Notificar en la app* (llega al móvil con la app de TradingView) → Crear.

**Qué cuenta como "la misma vela":** las velas de 3m y 5m solo cierran a la vez cada 15 minutos,
así que la señal de 5m vale si llega en la misma vela de 3m o en la anterior (*Ventana* = 2, ajustable).
Avisa una sola vez por confluencia y al cierre de la vela, sin repintado.

**Plan B, si el indicador no tiene ajuste de temporalidad:** una alerta del indicador en un gráfico
de 3m y otra en uno de 5m, las dos por webhook a un pequeño servidor que comprueba que coinciden
y te avisa por Telegram. Necesita un plan de TradingView con webhooks.

## Reproducir la investigación

```bash
pip install pandas numpy numba pyarrow pytest
cd trading/research
python3 data_histdata.py 2022 2026 ../data
python3 lab.py ../data ../results/round2 "" donchian_trend_h1,donchian_trend_h4,session_drift,trend_pullback_h1,asia_breakout_wide
python3 -m pytest -q test_engine.py
cd ../cbot/GoldShield.Tests && dotnet test
```

## Instalar el bot en cTrader (unos 5 minutos)

1. **Copiar los archivos.** En cTrader Desktop, ir a *Algo* → *New cBot* y llamarlo `GoldShield`.
   Pegar el contenido de los cinco archivos `.cs` de `cbot/GoldShield/`: o se crean como
   archivos del mismo proyecto, o se pegan los cinco, uno tras otro, en el archivo del cBot.
   Después, *Build*.
2. **Crear la instancia.** Agregar una instancia sobre **XAUUSD**; el timeframe del gráfico da
   igual, porque el bot pide sus propias velas.
3. **Configurar los parámetros:**

   | Parámetro | Valor |
   |---|---|
   | `Modo` | **Examen** mientras dure el examen; **Fondeada** al pasar a la cuenta fondeada. Cada modo trae su setup, su riesgo y sus límites (ver la tabla de modos). Personalizado usa los parámetros a mano. |
   | `Balance inicial` | 5000 |
   | `Número de cuenta autorizada` | **el número de tu cuenta DEMO**. En cualquier otra cuenta el bot solo registra. |

   **Modos** (`cbot/GoldShield/Modes.cs`; Monte Carlo = estimación):

   | Modo | Setup | Riesgo | Corte del día | Pausa total | Qué se espera |
   |---|---|---|---|---|---|
   | Examen | Deriva asiática larga (23:00–06:00 UTC) | 1,5% | −3% | −6% bajo el inicial (4.700 €; la firma corta en 4.500 €) | En 60 días hábiles: aprueba 61% (mediana 23 días), pausa 15%, rompe 0% |
   | Fondeada | Donchian 4h | 0,35% | −2% | −4% (Moderate corta en −6%) | DD máx. del backtest −6,0%; unos +3,7% al año |

4. **Guardar la configuración.** Con clic derecho en la instancia → *Save parameters*, queda un
   archivo `.cbotset`. Hay que guardar uno por setup; cambiar de setup es cargar otro archivo.
5. **Verificar el horario de las velas.** En el log, las velas de 4h tienen que abrir a las
   00/04/08/12/16/20 UTC. Si no coinciden, avisame antes de operar.
6. **Dejarlo corriendo 24/5.** En cTrader Cloud (*Run in cloud*, si FundedHive lo habilita) o en
   un VPS con cTrader Desktop abierto. El estado de Shield se guarda en LocalStorage, así que
   tras un reinicio retoma los contadores y las pausas.
7. **Ir a real ("go live").** Solo cuando lo decidas: cambiar `Número de cuenta autorizada` al de
   la cuenta del examen.

## Reglas de Shield (más estrictas que FundedHive Moderate)

| Regla | Shield | FundedHive Moderate |
|---|---|---|
| Riesgo por trade | 1,5% en Examen, 0,35% en Fondeada (nunca más de 1,5%) | 1,5% |
| Corte del día (sobre equity, día 00:00 UTC) | −3% en Examen, −2% en Fondeada, o 3 pérdidas seguidas | −3% |
| Pausa total (bajo el balance inicial) | −6% en Examen, −4% en Fondeada: el bot se detiene y solo un humano lo reactiva | −6% (examen: −10%) |
| Stop loss | Siempre adjunto. Si una posición queda sin stop, se cierra. | Obligatorio al cerrar |
| Anti-HFT | Máx. 6 trades por día, una posición a la vez, sin órdenes a ambos lados. Lab descarta los setups con más de 4 trades por día o una mediana de duración menor a 3 minutos. | Sin HFT ni copy trading |
| Feed caído | Más de 60 s sin ticks (fuera de la pausa diaria del oro) → cierra todo y corta el día | — |
| Fin de semana | Sin entradas desde el viernes a las 19:00 UTC; todo cerrado a las 20:45 UTC | Prohibido mantener posiciones el fin de semana en la fondeada |
| Spread | No entra con spread mayor a 0,80 USD | — |

## Agenkit

agenkit.xyz es un kit de pago (suscripción con clave de licencia) que no está instalado en este
entorno. Forge siguió las mismas fases (*Orient → Brainstorm → Architecture → Build (tests
primero) → Review → Ship*) con las skills equivalentes del repo (`writing-plans`,
`test-driven-development`, `requesting-code-review`). Si querés usar Agenkit en sí, hace falta
comprarlo e instalarlo.
