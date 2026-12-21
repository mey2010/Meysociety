using System;
using System.Collections.Generic;
using HiveGuard;

public class GuardCoreTests
{
    // martes 24-nov-2026 10:00 UTC; cuenta de 5.000, límites por defecto:
    // propio diario −2,5% (125), propio máx −5% (4.750), riesgo máx 1% (50), 1 lote/op, 2 lotes total
    static readonly DateTime T = new DateTime(2026, 11, 24, 10, 0, 0, DateTimeKind.Utc);
    static readonly List<PositionInfo> None = new List<PositionInfo>();

    static Guard New(GuardConfig? cfg = null, double balance = 5000, double equity = 5000)
    {
        var g = new Guard(cfg ?? new GuardConfig(), new GuardState());
        g.RollDay(T, balance, equity);
        return g;
    }

    static PositionInfo Pos(double lots, double? risk, long id = 1, DateTime? opened = null) =>
        new PositionInfo { Id = id, Lots = lots, RiskToStop = risk, OpenedUtc = opened ?? T };

    [Fact]
    public void KeepsNormalTrade() =>
        Assert.True(New().Review(T, 5000, 5000, Pos(0.5, 40), None).Keep);

    [Fact]
    public void ClosesOversizedLots() =>
        Assert.False(New().Review(T, 5000, 5000, Pos(1.5, 40), None).Keep);

    [Fact]
    public void ClosesWhenTotalLotsExceeded()
    {
        var others = new List<PositionInfo> { Pos(1.0, 20, 2) };
        Assert.True(New().Review(T, 5000, 5000, Pos(1.0, 20), others).Keep);
        Assert.False(New().Review(T, 5000, 5000, Pos(1.01, 20), others).Keep);
    }

    [Fact]
    public void ClosesRiskAbovePerTradeCap() =>
        Assert.False(New().Review(T, 5000, 5000, Pos(0.5, 51), None).Keep);

    [Fact]
    public void ClosesWhenStopWouldBreakDailyLimit()
    {
        // ya perdió 100 hoy: el margen hasta el suelo diario (4.875) es 25
        var g = New();
        var v = g.Review(T, 4900, 4900, Pos(0.2, 30), None);
        Assert.False(v.Keep);
        Assert.Contains("rompes tu límite", v.Reason);
        Assert.True(g.Review(T, 4900, 4900, Pos(0.2, 20), None).Keep);
    }

    [Fact]
    public void CountsRiskOfOtherOpenPositions()
    {
        // otra posición arriesga 45 hasta su stop: quedan 80 de margen, 2 x 45 no entra
        var others = new List<PositionInfo> { Pos(0.3, 45, 2) };
        Assert.True(New().Review(T, 5000, 5000, Pos(0.3, 45), others).Keep);
        var g = New(balance: 5000, equity: 4960);
        Assert.False(g.Review(T, 5000, 4960, Pos(0.3, 45), others).Keep);
    }

    [Fact]
    public void ProfitLockedStopsDoNotConsumeRoom()
    {
        var others = new List<PositionInfo> { Pos(0.3, -20, 2) }; // stop ya en ganancia
        Assert.Equal(125, New().RoomLeft(5000, others), 6);
    }

    [Fact]
    public void ClosesBeyondMaxTradesPerDay()
    {
        var g = New();
        for (int i = 0; i < 5; i++) g.OnKept();
        Assert.False(g.Review(T, 5000, 5000, Pos(0.1, 5), None).Keep);
    }

    [Fact]
    public void ClosesBeyondMaxOpenPositions()
    {
        var others = new List<PositionInfo> { Pos(0.1, 5, 2), Pos(0.1, 5, 3) };
        Assert.False(New().Review(T, 5000, 5000, Pos(0.1, 5), others).Keep);
    }

    [Fact]
    public void CooldownAfterLossBlocksRevengeTrade()
    {
        var g = New();
        g.OnClosed(T, -30);
        Assert.False(g.Review(T.AddMinutes(10), 4970, 4970, Pos(0.1, 5), None).Keep);
        Assert.True(g.Review(T.AddMinutes(31), 4970, 4970, Pos(0.1, 5), None).Keep);
    }

    [Fact]
    public void ThreeLossesInARowLockTheDay()
    {
        var g = New();
        g.OnClosed(T, -10); g.OnClosed(T, -10); g.OnClosed(T, -10);
        Assert.True(g.State.DayLocked);
        Assert.False(g.Review(T.AddHours(5), 4970, 4970, Pos(0.1, 5), None).Keep);
    }

    [Fact]
    public void WinResetsLossStreak()
    {
        var g = New();
        g.OnClosed(T, -10); g.OnClosed(T, -10); g.OnClosed(T, 5); g.OnClosed(T, -10);
        Assert.False(g.State.DayLocked);
    }

    [Fact]
    public void DailyFloorClosesAllAndLocksUntilNextDay()
    {
        var g = New();
        var r = g.Check(T, 5000, 4875, new List<PositionInfo> { Pos(1, 40) });
        Assert.True(r.CloseAll);
        Assert.Equal(AlertKind.DayLock, r.Alert);
        Assert.True(g.Locked);
        Assert.Equal(new DateTime(2026, 11, 25, 0, 0, 0), g.LockedUntilUtc());
        // mañana se libera solo
        g.RollDay(T.AddDays(1), 4875, 4875);
        Assert.False(g.Locked);
        Assert.True(g.Review(T.AddDays(1), 4875, 4875, Pos(0.1, 5), None).Keep);
    }

    [Fact]
    public void RestartDoesNotClearDayLock()
    {
        var g = New();
        g.Check(T, 5000, 4870, None);
        var again = new Guard(new GuardConfig(), GuardState.Parse(g.State.Serialize()));
        Assert.True(again.Locked);
        Assert.False(again.Review(T.AddHours(1), 4870, 4870, Pos(0.1, 5), None).Keep);
    }

    [Fact]
    public void MaxFloorHardLocksAcrossDays()
    {
        var cfg = new GuardConfig { OwnDailyPct = 10 }; // para que salte primero el máximo
        var g = New(cfg, 4800, 4800);
        var r = g.Check(T, 4800, 4750, None);
        Assert.True(r.CloseAll);
        Assert.Equal(AlertKind.HardLock, r.Alert);
        g.RollDay(T.AddDays(3), 4750, 4750);
        Assert.True(g.State.HardLocked);
        Assert.Equal(DateTime.MaxValue, g.LockedUntilUtc());
        Assert.False(g.TryHardUnlock("acepto"));
        Assert.True(g.TryHardUnlock(Guard.UnlockPhrase));
    }

    [Fact]
    public void PositionWithoutStopIsClosedAfterGrace()
    {
        var g = New();
        var open = new List<PositionInfo> { Pos(0.1, null, 7, T) };
        Assert.Empty(g.Check(T.AddSeconds(10), 5000, 5000, open).CloseIds);
        Assert.Equal(new[] { 7L }, g.Check(T.AddSeconds(25), 5000, 5000, open).CloseIds);
    }

    [Fact]
    public void WarningsEscalateOnce()
    {
        var g = New();
        Assert.Equal(AlertKind.Warning, g.Check(T, 5000, 4935, None).Alert);   // 52% consumido
        Assert.Equal(AlertKind.None, g.Check(T, 5000, 4934, None).Alert);      // mismo nivel: no repite
        Assert.Equal(AlertKind.Warning, g.Check(T, 5000, 4900, None).Alert);   // 80%
    }

    [Fact]
    public void DayBaseUsesHigherOfBalanceAndEquity()
    {
        var g = New(new GuardConfig(), balance: 5000, equity: 5100);
        Assert.Equal(5100 - 125, g.DailyFloor, 6);
        var b = New(new GuardConfig { DayBase = DayBase.Balance }, balance: 5000, equity: 5100);
        Assert.Equal(5000 - 125, b.DailyFloor, 6);
    }

    [Fact]
    public void DayResetHourShiftsTheTradingDay()
    {
        var g = new Guard(new GuardConfig { DayResetHourUtc = 22 }, new GuardState());
        var d1 = g.TradingDay(new DateTime(2026, 11, 24, 21, 59, 0));
        var d2 = g.TradingDay(new DateTime(2026, 11, 24, 22, 0, 0));
        Assert.NotEqual(d1, d2);
    }

    [Fact]
    public void MaxLotsForRespectsRiskRoomAndLotCaps()
    {
        var g = New();
        // stop 20 pips, 10 por pip y lote: 1% = 50 -> 0,25 lotes
        Assert.Equal(0.25, g.MaxLotsFor(20, 10, 5000, None), 6);
        // stop 2 pips: por riesgo serían 2,5 lotes, pero el tope por operación es 1
        Assert.Equal(1.0, g.MaxLotsFor(2, 10, 5000, None), 6);
        // con 1,8 lotes ya abiertos solo quedan 0,2
        Assert.Equal(0.2, g.MaxLotsFor(2, 10, 5000, new List<PositionInfo> { Pos(1.8, 0, 2) }), 6);
    }

    [Fact]
    public void ParseOfGarbageGivesFreshState() =>
        Assert.False(new Guard(new GuardConfig(), GuardState.Parse("basura|x")).Locked);

    [Fact]
    public void WideningTheStopLaterIsCaught()
    {
        var g = New();
        Assert.True(g.Review(T, 5000, 5000, Pos(1.0, null), None).Keep);   // abre sin SL
        Assert.False(g.ReviewRisk(5000, Pos(1.0, 90), None).Keep);         // pone un SL de 90 (1,8%)
        Assert.True(g.ReviewRisk(5000, Pos(1.0, 45), None).Keep);
    }
}
