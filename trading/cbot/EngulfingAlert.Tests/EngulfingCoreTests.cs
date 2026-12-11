using EngulfingAlert;

public class EngulfingCoreTests
{
    // vela anterior: máx 2650, mín 2640
    const double PH = 2650, PL = 2640;

    [Fact] public void Alcista_supera_maximo_y_minimo_y_cierra_arriba() =>
        Assert.Equal(Engulfing.Bullish, EngulfingCore.Detect(PH, PL, 2641, 2652, 2638, 2651));

    [Fact] public void Bajista_supera_maximo_y_minimo_y_cierra_abajo() =>
        Assert.Equal(Engulfing.Bearish, EngulfingCore.Detect(PH, PL, 2649, 2652, 2638, 2639));

    [Theory]
    [InlineData(2650.0, 2638.0)] // máximo igual: no supera
    [InlineData(2652.0, 2640.0)] // mínimo igual: no supera
    [InlineData(2649.0, 2638.0)] // no rompe el máximo
    [InlineData(2652.0, 2641.0)] // no rompe el mínimo
    public void Sin_doble_rompimiento_no_avisa(double high, double low)
    {
        Assert.Equal(Engulfing.None, EngulfingCore.Detect(PH, PL, 2644, high, low, 2646));
        Assert.Equal(Engulfing.None, EngulfingCore.Detect(PH, PL, 2646, high, low, 2644));
    }

    [Fact] public void Vela_sin_cuerpo_no_avisa() =>
        Assert.Equal(Engulfing.None, EngulfingCore.Detect(PH, PL, 2645, 2652, 2638, 2645));

    [Theory]
    [InlineData(5, "5m")] [InlineData(15, "15m")] [InlineData(60, "1h")] [InlineData(240, "4h")]
    public void Etiquetas(int min, string label) => Assert.Equal(label, EngulfingCore.TimeFrameLabel(min));

    [Fact] public void Mensaje_trae_temporalidad_hora_y_niveles()
    {
        var m = EngulfingCore.Message(Engulfing.Bearish, "XAUUSD", 15, new DateTime(2026, 12, 11, 14, 30, 0),
                                      PH, PL, 2649, 2652, 2638, 2639, 2);
        Assert.Contains("ENVOLVENTE BAJISTA", m);
        Assert.Contains("XAUUSD · 15m · cerró 11/12 14:30 UTC", m);
        Assert.Contains("Máx 2652.00 > 2650.00", m);
        Assert.Contains("Mín 2638.00 < 2640.00", m);
    }
}
