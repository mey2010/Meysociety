// HiveGuard: guardián de riesgo para operar A MANO en cTrader (cuentas de prop firm).
// Lógica pura, sin dependencias de cTrader, para poder testearla línea por línea.
// Todos los porcentajes de drawdown son del balance INICIAL de la cuenta (así lo cuentan
// FundedHive y la mayoría de prop firms); el día se reinicia a DayResetHourUtc.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace HiveGuard
{
    /// Sobre qué se mide la pérdida del día.
    public enum DayBase
    {
        Balance,            // balance al inicio del día
        MayorBalanceEquity, // el mayor entre balance y equity al inicio del día (más estricto)
    }

    public sealed class GuardConfig
    {
        public double InitialBalance = 5000;

        // Límites de la firma (solo informativos: el guardián corta ANTES, en los propios).
        public double FirmDailyPct = 3.0;
        public double FirmMaxPct = 6.0;

        // Límites propios: aquí se cierra todo y se bloquea.
        public double OwnDailyPct = 2.5;
        public double OwnMaxPct = 5.0;
        public DayBase DayBase = DayBase.MayorBalanceEquity;
        public int DayResetHourUtc = 0;

        // Disciplina por operación.
        public double MaxRiskPerTradePct = 1.0;   // pérdida si toca el stop, % del inicial
        public double MaxLotsPerTrade = 1.0;
        public double MaxTotalLots = 2.0;
        public int MaxOpenPositions = 2;
        public int MaxTradesPerDay = 5;
        public bool RequireStopLoss = true;
        public int StopLossGraceSeconds = 20;     // tiempo para poner el SL después de abrir

        // Anti-revancha.
        public int MaxConsecutiveLosses = 3;      // pérdidas seguidas que bloquean el día
        public int CooldownMinutesAfterLoss = 30; // sin entradas tras cada pérdida (0 = apagado)

        // Avisos: % del margen diario propio ya consumido.
        public double[] WarnAtUsedPct = { 50, 75, 90 };
    }

    public sealed class GuardState
    {
        public DateTime Day = DateTime.MinValue;   // día de trading (según DayResetHourUtc)
        public double DayStartRef;                 // referencia del día (balance o mayor balance/equity)
        public int TradesToday;
        public int ConsecutiveLosses;
        public DateTime CooldownUntil = DateTime.MinValue;
        public bool DayLocked;                     // se libera solo en el próximo reinicio del día
        public bool HardLocked;                    // drawdown máximo propio: solo se libera a mano
        public string LockReason = "";
        public int WarnedLevel;                    // cuántos avisos del día ya se mostraron

        public string Serialize() => string.Join("|",
            Day.ToString("o", CultureInfo.InvariantCulture),
            DayStartRef.ToString("R", CultureInfo.InvariantCulture),
            TradesToday, ConsecutiveLosses,
            CooldownUntil.ToString("o", CultureInfo.InvariantCulture),
            DayLocked, HardLocked, WarnedLevel, LockReason.Replace("|", "/"));

        public static GuardState Parse(string s)
        {
            var st = new GuardState();
            if (string.IsNullOrWhiteSpace(s)) return st;
            var p = s.Split('|');
            if (p.Length < 9) return st;
            try
            {
                st.Day = DateTime.Parse(p[0], CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind);
                st.DayStartRef = double.Parse(p[1], CultureInfo.InvariantCulture);
                st.TradesToday = int.Parse(p[2], CultureInfo.InvariantCulture);
                st.ConsecutiveLosses = int.Parse(p[3], CultureInfo.InvariantCulture);
                st.CooldownUntil = DateTime.Parse(p[4], CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind);
                st.DayLocked = bool.Parse(p[5]);
                st.HardLocked = bool.Parse(p[6]);
                st.WarnedLevel = int.Parse(p[7], CultureInfo.InvariantCulture);
                st.LockReason = string.Join("|", p.Skip(8));
            }
            catch (FormatException) { return new GuardState(); }
            return st;
        }
    }

    /// Lo que el guardián necesita saber de cada posición abierta.
    public sealed class PositionInfo
    {
        public long Id;
        public double Lots;
        /// Dinero que se pierde DESDE AHORA si toca el stop (0 si el stop ya asegura ganancia).
        /// null = la posición no tiene stop loss.
        public double? RiskToStop;
        public DateTime OpenedUtc;
    }

    public sealed class Verdict
    {
        public bool Keep;
        public string Reason = "";
        public static Verdict Ok(string why) => new Verdict { Keep = true, Reason = why };
        public static Verdict Close(string why) => new Verdict { Keep = false, Reason = why };
    }

    public enum AlertKind { None, Warning, DayLock, HardLock }

    /// Resultado de la revisión continua.
    public sealed class CheckResult
    {
        public AlertKind Alert = AlertKind.None;
        public string Message = "";
        public bool CloseAll;
        public List<long> CloseIds = new List<long>();   // posiciones a cerrar (sin SL pasado el margen)
    }

    public sealed class Guard
    {
        public readonly GuardConfig Cfg;
        public readonly GuardState State;

        public Guard(GuardConfig cfg, GuardState state) { Cfg = cfg; State = state; }

        double Money(double pct) => Cfg.InitialBalance * pct / 100.0;
        public double Pct(double money) => money / Cfg.InitialBalance * 100.0;

        public bool Locked => State.DayLocked || State.HardLocked;

        /// Equity por debajo de la cual se cierra todo hoy.
        public double DailyFloor => State.DayStartRef - Money(Cfg.OwnDailyPct);
        /// Equity por debajo de la cual se cierra todo y se bloquea hasta desbloqueo manual.
        public double MaxFloor => Cfg.InitialBalance - Money(Cfg.OwnMaxPct);
        /// El suelo que llega antes.
        public double Floor => Math.Max(DailyFloor, MaxFloor);
        public double FirmDailyFloor => State.DayStartRef - Money(Cfg.FirmDailyPct);
        public double FirmMaxFloor => Cfg.InitialBalance - Money(Cfg.FirmMaxPct);

        /// Día de trading al que pertenece un instante (el día empieza a DayResetHourUtc).
        public DateTime TradingDay(DateTime nowUtc) => nowUtc.AddHours(-Cfg.DayResetHourUtc).Date;

        public void RollDay(DateTime nowUtc, double balance, double equity)
        {
            var day = TradingDay(nowUtc);
            if (day == State.Day) return;
            State.Day = day;
            State.DayStartRef = Cfg.DayBase == DayBase.Balance ? balance : Math.Max(balance, equity);
            State.TradesToday = 0;
            State.ConsecutiveLosses = 0;
            State.WarnedLevel = 0;
            State.CooldownUntil = DateTime.MinValue;
            State.DayLocked = false;
            if (!State.HardLocked) State.LockReason = "";
        }

        /// Riesgo máximo por operación, en dinero.
        public double MaxRiskMoney => Money(Cfg.MaxRiskPerTradePct);

        /// Cuánto se puede perder todavía (desde la equity actual) antes de tocar el suelo,
        /// descontando lo que ya arriesgan las posiciones abiertas hasta su stop.
        public double RoomLeft(double equity, IEnumerable<PositionInfo> open)
        {
            double committed = open.Sum(p => Math.Max(0, p.RiskToStop ?? 0));
            return equity - committed - Floor;
        }

        /// Lotes máximos que se pueden abrir con un stop de `stopPips`, dado el valor del pip por lote.
        public double MaxLotsFor(double stopPips, double pipValuePerLot, double equity, IEnumerable<PositionInfo> open)
        {
            if (stopPips <= 0 || pipValuePerLot <= 0) return 0;
            var list = open.ToList();
            double budget = Math.Min(MaxRiskMoney, RoomLeft(equity, list));
            double byRisk = budget / (stopPips * pipValuePerLot);
            double byLots = Math.Min(Cfg.MaxLotsPerTrade, Cfg.MaxTotalLots - list.Sum(p => p.Lots));
            return Math.Max(0, Math.Min(byRisk, byLots));
        }

        /// Revisa una posición recién abierta. `others` = las demás posiciones abiertas (sin la nueva).
        public Verdict Review(DateTime nowUtc, double balance, double equity, PositionInfo pos, IList<PositionInfo> others)
        {
            RollDay(nowUtc, balance, equity);
            if (State.HardLocked) return Verdict.Close("BLOQUEO TOTAL: " + State.LockReason);
            if (State.DayLocked) return Verdict.Close("Hoy estás bloqueado: " + State.LockReason + ". Vuelve mañana.");
            if (nowUtc < State.CooldownUntil)
                return Verdict.Close($"Pausa anti-revancha tras una pérdida: faltan {Math.Ceiling((State.CooldownUntil - nowUtc).TotalMinutes)} min.");
            if (State.TradesToday >= Cfg.MaxTradesPerDay)
                return Verdict.Close($"Ya hiciste {State.TradesToday} operaciones hoy (máximo {Cfg.MaxTradesPerDay}).");
            if (others.Count + 1 > Cfg.MaxOpenPositions)
                return Verdict.Close($"Máximo {Cfg.MaxOpenPositions} posiciones a la vez.");
            if (pos.Lots > Cfg.MaxLotsPerTrade + 1e-9)
                return Verdict.Close($"{pos.Lots:0.##} lotes > máximo por operación ({Cfg.MaxLotsPerTrade:0.##}).");
            double totalLots = others.Sum(p => p.Lots) + pos.Lots;
            if (totalLots > Cfg.MaxTotalLots + 1e-9)
                return Verdict.Close($"Lotaje total {totalLots:0.##} > máximo ({Cfg.MaxTotalLots:0.##}).");
            return ReviewRisk(equity, pos, others);
        }

        /// Solo las reglas de riesgo (también al poner o mover el stop de una posición ya abierta).
        public Verdict ReviewRisk(double equity, PositionInfo pos, IList<PositionInfo> others)
        {
            if (Locked) return Verdict.Close("bloqueado: " + State.LockReason);
            if (pos.RiskToStop.HasValue)
            {
                double risk = Math.Max(0, pos.RiskToStop.Value);
                if (risk > MaxRiskMoney * 1.0001)
                    return Verdict.Close($"Arriesgas {risk:0.00} ({Pct(risk):0.00}%) hasta el stop; máximo {MaxRiskMoney:0.00} ({Cfg.MaxRiskPerTradePct:0.##}%).");
                double room = RoomLeft(equity, others);
                if (risk > room)
                    return Verdict.Close($"Si toca el stop rompes tu límite: te quedan {Math.Max(0, room):0.00} y esta operación arriesga {risk:0.00}.");
            }
            return Verdict.Ok("ok");
        }

        public void OnKept() => State.TradesToday++;

        /// Al cerrar una operación: racha de pérdidas y pausa anti-revancha.
        public void OnClosed(DateTime nowUtc, double netProfit)
        {
            if (netProfit < 0)
            {
                State.ConsecutiveLosses++;
                if (Cfg.CooldownMinutesAfterLoss > 0)
                    State.CooldownUntil = nowUtc.AddMinutes(Cfg.CooldownMinutesAfterLoss);
                if (State.ConsecutiveLosses >= Cfg.MaxConsecutiveLosses)
                    LockDay($"{State.ConsecutiveLosses} pérdidas seguidas");
            }
            else State.ConsecutiveLosses = 0;
        }

        /// Revisión continua (cada tick / cada segundo).
        public CheckResult Check(DateTime nowUtc, double balance, double equity, IList<PositionInfo> open)
        {
            RollDay(nowUtc, balance, equity);
            var r = new CheckResult();

            if (equity <= MaxFloor)
            {
                if (!State.HardLocked)
                {
                    State.HardLocked = true;
                    State.LockReason = $"equity {equity:0.00} tocó tu drawdown máximo propio (−{Cfg.OwnMaxPct}% = {MaxFloor:0.00})";
                    r.Alert = AlertKind.HardLock;
                    r.Message = State.LockReason;
                }
                r.CloseAll = true;
                return r;
            }
            if (equity <= DailyFloor)
            {
                if (!State.DayLocked)
                {
                    LockDay($"equity {equity:0.00} tocó tu límite diario (−{Cfg.OwnDailyPct}% = {DailyFloor:0.00})");
                    r.Alert = AlertKind.DayLock;
                    r.Message = State.LockReason;
                }
                r.CloseAll = true;
                return r;
            }
            if (Locked)
            {
                // bloqueado (racha de pérdidas, reinicio del bot...): nada puede quedar abierto
                r.CloseAll = open.Count > 0;
                return r;
            }

            if (Cfg.RequireStopLoss)
                foreach (var p in open)
                    if (!p.RiskToStop.HasValue && (nowUtc - p.OpenedUtc).TotalSeconds > Cfg.StopLossGraceSeconds)
                        r.CloseIds.Add(p.Id);

            // avisos escalonados según cuánto del margen diario se ha consumido
            double budget = State.DayStartRef - Floor;
            double used = budget > 0 ? (State.DayStartRef - equity) / budget * 100.0 : 0;
            int level = Cfg.WarnAtUsedPct.Count(w => used >= w);
            if (level > State.WarnedLevel)
            {
                State.WarnedLevel = level;
                r.Alert = AlertKind.Warning;
                r.Message = $"Llevas consumido el {used:0}% de tu margen de hoy. Te quedan {equity - Floor:0.00} antes del cierre automático.";
            }
            return r;
        }

        void LockDay(string why)
        {
            State.DayLocked = true;
            if (!State.HardLocked) State.LockReason = why;
        }

        /// Desbloqueo manual del bloqueo total (requiere la frase exacta).
        public const string UnlockPhrase = "ACEPTO EL RIESGO";
        public bool TryHardUnlock(string phrase)
        {
            if (!State.HardLocked || phrase?.Trim() != UnlockPhrase) return false;
            State.HardLocked = false;
            State.LockReason = "";
            return true;
        }

        /// Fin del bloqueo actual (para la pantalla de bloqueo de Windows). MaxValue = indefinido.
        public DateTime LockedUntilUtc()
        {
            if (State.HardLocked) return DateTime.MaxValue;
            if (State.DayLocked) return State.Day.AddDays(1).AddHours(Cfg.DayResetHourUtc);
            return DateTime.MinValue;
        }
    }
}
