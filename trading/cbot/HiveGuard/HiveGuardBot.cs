// HiveGuard: guardián de riesgo para operar A MANO en cTrader.
// No abre operaciones. Vigila TODA la cuenta (todos los símbolos) y:
//  - cierra al instante cualquier posición que rompa tus reglas (lotaje, riesgo, nº de operaciones,
//    pausa tras pérdida, o que si toca el stop te lleve más allá de tu límite) y te dice por qué;
//  - cierra las que no tengan stop loss pasados unos segundos;
//  - avisa al 50/75/90% del margen del día; al llegar a tu límite cierra todo y te bloquea
//    hasta el día siguiente (o hasta desbloqueo manual si tocas tu drawdown máximo);
//  - escribe un archivo de bloqueo para que HiveGuardLock.ps1 cierre cTrader en Windows.
// Las reglas están en GuardCore.cs (testeadas en HiveGuard.Tests).
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using cAlgo.API;
using cAlgo.API.Internals;

namespace HiveGuard
{
    // FullAccess solo para escribir el archivo de bloqueo/latido en Documentos\HiveGuard.
    [Robot(TimeZone = TimeZones.UTC, AccessRights = AccessRights.FullAccess)]
    public class HiveGuardBot : Robot
    {
        [Parameter("Balance inicial de la cuenta", Group = "Cuenta", DefaultValue = 5000, MinValue = 1)]
        public double InitialBalance { get; set; }

        [Parameter("Drawdown diario de la firma %", Group = "Límites de la firma", DefaultValue = 3.0, MinValue = 0.1)]
        public double FirmDailyPct { get; set; }

        [Parameter("Drawdown máximo de la firma %", Group = "Límites de la firma", DefaultValue = 6.0, MinValue = 0.1)]
        public double FirmMaxPct { get; set; }

        [Parameter("Mi límite diario % (cierra y bloquea)", Group = "Mis límites", DefaultValue = 2.5, MinValue = 0.1)]
        public double OwnDailyPct { get; set; }

        [Parameter("Mi drawdown máximo % (bloqueo total)", Group = "Mis límites", DefaultValue = 5.0, MinValue = 0.1)]
        public double OwnMaxPct { get; set; }

        [Parameter("Base del día", Group = "Mis límites", DefaultValue = DayBase.MayorBalanceEquity)]
        public DayBase DayBaseParam { get; set; }

        [Parameter("Hora UTC de reinicio del día", Group = "Mis límites", DefaultValue = 0, MinValue = 0, MaxValue = 23)]
        public int DayResetHourUtc { get; set; }

        [Parameter("Riesgo máx. por operación %", Group = "Por operación", DefaultValue = 1.0, MinValue = 0.05)]
        public double MaxRiskPct { get; set; }

        [Parameter("Lotes máx. por operación", Group = "Por operación", DefaultValue = 1.0, MinValue = 0.01)]
        public double MaxLotsPerTrade { get; set; }

        [Parameter("Lotes máx. abiertos en total", Group = "Por operación", DefaultValue = 2.0, MinValue = 0.01)]
        public double MaxTotalLots { get; set; }

        [Parameter("Posiciones abiertas máx.", Group = "Por operación", DefaultValue = 2, MinValue = 1)]
        public int MaxOpenPositions { get; set; }

        [Parameter("Operaciones máx. por día", Group = "Por operación", DefaultValue = 5, MinValue = 1)]
        public int MaxTradesPerDay { get; set; }

        [Parameter("Exigir stop loss", Group = "Por operación", DefaultValue = true)]
        public bool RequireStopLoss { get; set; }

        [Parameter("Segundos para poner el SL", Group = "Por operación", DefaultValue = 20, MinValue = 0)]
        public int SlGraceSeconds { get; set; }

        [Parameter("Pérdidas seguidas que bloquean el día", Group = "Anti-revancha", DefaultValue = 3, MinValue = 1)]
        public int MaxConsecutiveLosses { get; set; }

        [Parameter("Minutos de pausa tras una pérdida", Group = "Anti-revancha", DefaultValue = 30, MinValue = 0)]
        public int CooldownMinutes { get; set; }

        [Parameter("SL de referencia del panel (pips)", Group = "Panel", DefaultValue = 30, MinValue = 1)]
        public double PanelStopPips { get; set; }

        [Parameter("Bloquear cTrader en Windows (archivo de bloqueo)", Group = "Bloqueo", DefaultValue = true)]
        public bool WriteLockFile { get; set; }

        [Parameter("Frase de desbloqueo total", Group = "Bloqueo", DefaultValue = "")]
        public string UnlockPhrase { get; set; }

        Guard _g;
        string _key, _dir;
        readonly HashSet<long> _reviewed = new HashSet<long>();
        readonly HashSet<long> _forced = new HashSet<long>();   // cerradas por el guardián: no cuentan como pérdida "tuya"
        string _lastLockFile = null;
        DateTime _lastHeartbeat = DateTime.MinValue;

        protected override void OnStart()
        {
            var cfg = new GuardConfig
            {
                InitialBalance = InitialBalance, FirmDailyPct = FirmDailyPct, FirmMaxPct = FirmMaxPct,
                OwnDailyPct = OwnDailyPct, OwnMaxPct = OwnMaxPct, DayBase = DayBaseParam, DayResetHourUtc = DayResetHourUtc,
                MaxRiskPerTradePct = MaxRiskPct, MaxLotsPerTrade = MaxLotsPerTrade, MaxTotalLots = MaxTotalLots,
                MaxOpenPositions = MaxOpenPositions, MaxTradesPerDay = MaxTradesPerDay, RequireStopLoss = RequireStopLoss,
                StopLossGraceSeconds = SlGraceSeconds, MaxConsecutiveLosses = MaxConsecutiveLosses,
                CooldownMinutesAfterLoss = CooldownMinutes,
            };
            // aviso de configuración incoherente: mis límites tienen que llegar ANTES que los de la firma
            if (OwnDailyPct >= FirmDailyPct || OwnMaxPct >= FirmMaxPct)
                Alert("Configuración peligrosa", "Tus límites propios deberían ser MENORES que los de la firma. Con esta configuración la firma puede cortarte antes que HiveGuard.", PopupNotificationState.Error);

            _key = $"HiveGuard.{Account.Number}";
            _g = new Guard(cfg, GuardState.Parse(LocalStorage.GetString(_key, LocalStorageScope.Device)));
            if (_g.TryHardUnlock(UnlockPhrase)) Log("DESBLOQUEO", "bloqueo total liberado a mano con la frase");
            _dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "HiveGuard");

            // posiciones que ya estaban abiertas al arrancar: se revisan como nuevas
            foreach (var p in Positions.ToList()) Review(p, countIt: false);
            foreach (var o in PendingOrders.ToList()) ReviewOrder(o);

            Positions.Opened += a => Review(a.Position, countIt: true);
            Positions.Closed += OnClosed;
            Positions.Modified += a => ReviewModified(a.Position);
            PendingOrders.Created += a => ReviewOrder(a.PendingOrder);
            PendingOrders.Modified += a => ReviewOrder(a.PendingOrder);

            Timer.Start(TimeSpan.FromMilliseconds(500));
            Log("INICIO", $"cuenta {Account.Number}, inicial {InitialBalance}, límite diario −{OwnDailyPct}%, máximo −{OwnMaxPct}%. Estado: {_g.State.Serialize()}");
            Alert("HiveGuard activo", $"Vigilando la cuenta {Account.Number}. Límite de hoy: equity {_g.Floor:0.00}.", PopupNotificationState.Success);
            Tick();
        }

        protected override void OnTick() => Tick();
        protected override void OnTimer() => Tick();

        void Tick()
        {
            try
            {
                var open = Positions.Select(Info).ToList();
                var r = _g.Check(Server.Time, Account.Balance, Account.Equity, open);
                if (r.Alert == AlertKind.Warning) Alert("⚠ Cuidado", r.Message, PopupNotificationState.Partial);
                if (r.Alert == AlertKind.DayLock)
                    Alert("⛔ BLOQUEADO HASTA MAÑANA", r.Message + ". Cerré todo. No puedes operar más hoy.", PopupNotificationState.Error);
                if (r.Alert == AlertKind.HardLock)
                    Alert("⛔ BLOQUEO TOTAL", r.Message + ". Cerré todo. Para volver a operar hay que desbloquear a mano.", PopupNotificationState.Error);
                if (r.CloseAll) CloseEverything(_g.State.LockReason);
                foreach (var id in r.CloseIds)
                {
                    var p = Positions.FirstOrDefault(x => x.Id == id);
                    if (p != null) ForceClose(p, $"sin stop loss después de {SlGraceSeconds} s");
                }
                DrawPanel(open);
                Persist();
            }
            catch (Exception e) { Log("ERROR", "Tick: " + e.Message); }
        }

        void Review(Position p, bool countIt)
        {
            try
            {
                if (!_reviewed.Add(p.Id)) return;
                var others = Positions.Where(x => x.Id != p.Id).Select(Info).ToList();
                var v = _g.Review(Server.Time, Account.Balance, Account.Equity, Info(p), others);
                if (v.Keep) { if (countIt) _g.OnKept(); Persist(); return; }
                ForceClose(p, v.Reason);
                Alert("⛔ Operación cerrada", $"{p.SymbolName} {p.Quantity:0.##} lotes: {v.Reason}{Hint(p)}", PopupNotificationState.Error);
                Persist();
            }
            catch (Exception e) { Log("ERROR", "Review: " + e.Message); }
        }

        /// Al poner o mover el stop: ¿el nuevo riesgo sigue dentro de las reglas?
        void ReviewModified(Position p)
        {
            try
            {
                if (!_reviewed.Contains(p.Id) || _forced.Contains(p.Id)) return;
                var others = Positions.Where(x => x.Id != p.Id).Select(Info).ToList();
                var v = _g.ReviewRisk(Account.Equity, Info(p), others);
                if (v.Keep) return;
                ForceClose(p, v.Reason);
                Alert("⛔ Operación cerrada al mover el stop", $"{p.SymbolName} {p.Quantity:0.##} lotes: {v.Reason}{Hint(p)}", PopupNotificationState.Error);
            }
            catch (Exception e) { Log("ERROR", "ReviewModified: " + e.Message); }
        }

        /// Sugerencia de lotaje correcto para el stop que puso.
        string Hint(Position p)
        {
            if (!p.StopLoss.HasValue) return "";
            var s = Symbols.GetSymbol(p.SymbolName);
            double pips = Math.Abs(p.EntryPrice - p.StopLoss.Value) / s.PipSize;
            double perLot = s.PipValue * s.QuantityToVolumeInUnits(1);
            var others = Positions.Where(x => x.Id != p.Id).Select(Info).ToList();
            double max = _g.MaxLotsFor(pips, perLot, Account.Equity, others);
            return max > 0 ? $"\nCon ese stop ({pips:0.#} pips) tu máximo era {Math.Floor(max * 100) / 100:0.00} lotes." : "";
        }

        void ReviewOrder(PendingOrder o)
        {
            try
            {
                string why = null;
                if (_g.Locked) why = "estás bloqueado: " + _g.State.LockReason;
                else if (o.Quantity > MaxLotsPerTrade + 1e-9) why = $"{o.Quantity:0.##} lotes > máximo {MaxLotsPerTrade:0.##}";
                if (why == null) return;   // el resto se revisa cuando se ejecute
                CancelPendingOrder(o);
                Log("ORDEN_CANCELADA", $"{o.SymbolName} {o.Quantity}: {why}");
                Alert("⛔ Orden cancelada", $"{o.SymbolName} {o.Quantity:0.##} lotes: {why}", PopupNotificationState.Error);
            }
            catch (Exception e) { Log("ERROR", "ReviewOrder: " + e.Message); }
        }

        void OnClosed(PositionClosedEventArgs a)
        {
            var p = a.Position;
            // una operación que el guardián cerró al abrirse no cuenta para racha ni pausa
            if (_forced.Remove(p.Id)) return;
            _g.OnClosed(Server.Time, p.NetProfit);
            Log("CIERRE", $"{p.SymbolName} {p.Quantity} neto {p.NetProfit:0.00}. Racha de pérdidas: {_g.State.ConsecutiveLosses}");
            if (p.NetProfit < 0 && CooldownMinutes > 0 && !_g.Locked)
                Alert("Pausa anti-revancha", $"Pérdida de {p.NetProfit:0.00}. Durante {CooldownMinutes} min se cerrará cualquier operación nueva. Respira.", PopupNotificationState.Partial);
            if (_g.State.DayLocked)
                Alert("⛔ BLOQUEADO HASTA MAÑANA", _g.State.LockReason + ". No puedes operar más hoy.", PopupNotificationState.Error);
            Tick();
        }

        void CloseEverything(string why)
        {
            foreach (var o in PendingOrders.ToList()) CancelPendingOrder(o);
            foreach (var p in Positions.ToList()) ForceClose(p, why);
        }

        void ForceClose(Position p, string why)
        {
            _forced.Add(p.Id);
            var r = ClosePosition(p);
            Log(r.IsSuccessful ? "CIERRE_FORZADO" : "ERROR_CIERRE", $"{p.SymbolName} {p.Quantity} (id {p.Id}): {why}");
        }

        PositionInfo Info(Position p)
        {
            double? risk = null;
            if (p.StopLoss.HasValue)
            {
                var s = Symbols.GetSymbol(p.SymbolName);
                double now = p.TradeType == TradeType.Buy ? s.Bid : s.Ask;
                double dist = p.TradeType == TradeType.Buy ? now - p.StopLoss.Value : p.StopLoss.Value - now;
                // pérdida desde ahora hasta el stop + comisión de cierre (≈ la de apertura)
                risk = dist / s.PipSize * s.PipValue * p.VolumeInUnits + Math.Abs(p.Commissions);
            }
            return new PositionInfo { Id = p.Id, Lots = p.Quantity, RiskToStop = risk, OpenedUtc = p.EntryTime };
        }

        void DrawPanel(List<PositionInfo> open)
        {
            var now = Server.Time;
            double room = _g.RoomLeft(Account.Equity, open);
            double perLot = Symbol.PipValue * Symbol.QuantityToVolumeInUnits(1);
            double maxLots = _g.MaxLotsFor(PanelStopPips, perLot, Account.Equity, open);
            string status = _g.State.HardLocked ? "⛔ BLOQUEO TOTAL"
                : _g.State.DayLocked ? "⛔ BLOQUEADO HASTA MAÑANA"
                : now < _g.State.CooldownUntil ? $"⏸ PAUSA {Math.Ceiling((_g.State.CooldownUntil - now).TotalMinutes)} min"
                : "✅ PUEDES OPERAR";
            string txt =
                $"HiveGuard — {status}\n" +
                (_g.Locked ? _g.State.LockReason + "\n" : "") +
                $"Equity {Account.Equity:0.00}  |  cierre automático en {_g.Floor:0.00}\n" +
                $"Margen libre (contando stops abiertos): {Math.Max(0, room):0.00}\n" +
                $"Firma: diario {_g.FirmDailyFloor:0.00}  máximo {_g.FirmMaxFloor:0.00}\n" +
                $"Operaciones hoy {_g.State.TradesToday}/{MaxTradesPerDay}  |  pérdidas seguidas {_g.State.ConsecutiveLosses}/{MaxConsecutiveLosses}\n" +
                $"{SymbolName}: lotaje máx. con SL de {PanelStopPips:0} pips = {Math.Floor(maxLots * 100) / 100:0.00}";
            var color = _g.Locked ? Color.Red : room < (_g.State.DayStartRef - _g.Floor) * 0.25 ? Color.Orange : Color.LimeGreen;
            Chart.DrawStaticText("HiveGuardPanel", txt, VerticalAlignment.Top, HorizontalAlignment.Left, color);
        }

        void Alert(string title, string msg, PopupNotificationState state)
        {
            Log("AVISO", $"{title}: {msg}");
            try
            {
                Notifications.ShowPopup(title, msg, state);
                Notifications.PlaySound(state == PopupNotificationState.Error ? SoundType.NegativeNotification : SoundType.Announcement);
            }
            catch (Exception e) { Print("popup: " + e.Message); }
        }

        void Persist()
        {
            try { LocalStorage.SetString(_key, _g.State.Serialize(), LocalStorageScope.Device); }
            catch (Exception e) { Print("no se pudo guardar el estado: " + e.Message); }
            if (WriteLockFile) WriteFiles();
        }

        /// lock.txt (si hay bloqueo) y heartbeat.txt (latido cada 5 s) para HiveGuardLock.ps1.
        void WriteFiles()
        {
            try
            {
                Directory.CreateDirectory(_dir);
                var until = _g.LockedUntilUtc();
                string lockFile = Path.Combine(_dir, "lock.txt");
                string content = !_g.Locked ? "" :
                    (until == DateTime.MaxValue ? "INDEFINIDO" : until.ToString("yyyy-MM-ddTHH:mm:ssZ", System.Globalization.CultureInfo.InvariantCulture)) + "\n" +
                    _g.State.LockReason + "\n" + Account.Number;
                if (content != _lastLockFile)
                {
                    if (content == "") { if (System.IO.File.Exists(lockFile)) System.IO.File.Delete(lockFile); }
                    else System.IO.File.WriteAllText(lockFile, content);
                    _lastLockFile = content;
                }
                var now = DateTime.UtcNow;
                if ((now - _lastHeartbeat).TotalSeconds >= 5)
                {
                    System.IO.File.WriteAllText(Path.Combine(_dir, "heartbeat.txt"), now.ToString("yyyy-MM-ddTHH:mm:ssZ", System.Globalization.CultureInfo.InvariantCulture));
                    _lastHeartbeat = now;
                }
            }
            catch (Exception e) { Print("archivo de bloqueo: " + e.Message); }
        }

        void Log(string kind, string msg) => Print($"{Server.Time:yyyy-MM-dd HH:mm:ss}Z [{kind}] {msg}");

        protected override void OnStop()
        {
            Persist();
            Log("FIN", "HiveGuard detenido: tus reglas YA NO están protegidas. Estado: " + _g?.State.Serialize());
        }
    }
}
