// Regla de la vela envolvente (lógica pura, sin cTrader: se testea con dotnet test).
//
// Alcista: la vela cierra arriba de su apertura, su máximo SUPERA el máximo de la vela anterior
//          y su mínimo queda POR DEBAJO del mínimo de la vela anterior.
// Bajista: la vela cierra abajo de su apertura, con el mismo doble rompimiento (máximo y mínimo).
// "Superar" es estricto: un máximo o un mínimo igual al de la vela anterior no cuenta.
// Una vela sin cuerpo (apertura = cierre) no es ni alcista ni bajista: no avisa.
namespace EngulfingAlert
{
    public enum Engulfing { None, Bullish, Bearish }

    public static class EngulfingCore
    {
        public static Engulfing Detect(double prevHigh, double prevLow,
                                       double open, double high, double low, double close)
        {
            bool outside = high > prevHigh && low < prevLow;
            if (!outside) return Engulfing.None;
            if (close > open) return Engulfing.Bullish;
            if (close < open) return Engulfing.Bearish;
            return Engulfing.None;
        }

        public static string TimeFrameLabel(int minutes) => minutes switch
        {
            < 60 => $"{minutes}m",
            _ => $"{minutes / 60}h",
        };

        public static string Message(Engulfing kind, string symbol, int tfMinutes, System.DateTime closeUtc,
                                     double prevHigh, double prevLow,
                                     double open, double high, double low, double close, int digits)
        {
            string f(double v) => v.ToString("F" + digits, System.Globalization.CultureInfo.InvariantCulture);
            string title = kind == Engulfing.Bullish ? "🟢 ENVOLVENTE ALCISTA" : "🔴 ENVOLVENTE BAJISTA";
            return $"{title}\n{symbol} · {TimeFrameLabel(tfMinutes)} · cerró {closeUtc:dd/MM HH:mm} UTC\n" +
                   $"Máx {f(high)} > {f(prevHigh)} (anterior)\n" +
                   $"Mín {f(low)} < {f(prevLow)} (anterior)\n" +
                   $"Apertura {f(open)} → Cierre {f(close)}";
        }
    }
}
