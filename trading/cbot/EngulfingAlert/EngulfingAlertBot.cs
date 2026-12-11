// EngulfingAlert: asistente que AVISA (no opera) cada vez que cierra una vela envolvente en XAUUSD
// en 5m, 15m, 1h y 4h. Usa las velas de tu propio bróker, así que coinciden con tu gráfico de cTrader.
//
// "Al instante": cTrader dispara BarOpened con el primer tick de la vela nueva, que en el oro llega
// en menos de un segundo tras el cierre. En ese momento se revisa la vela que acaba de cerrar.
//
// Avisos: ventana emergente + sonido en cTrader, Telegram (si cargás token y chat id) y email
// (si cargás una dirección y tenés el email configurado en cTrader).
using System;
using System.Collections.Generic;
using cAlgo.API;

namespace EngulfingAlert
{
    [Robot(TimeZone = TimeZones.UTC, AccessRights = AccessRights.None)]
    public class EngulfingAlertBot : Robot
    {
        [Parameter("Avisar en 5 minutos", Group = "Temporalidades", DefaultValue = true)]
        public bool UseM5 { get; set; }
        [Parameter("Avisar en 15 minutos", Group = "Temporalidades", DefaultValue = true)]
        public bool UseM15 { get; set; }
        [Parameter("Avisar en 1 hora", Group = "Temporalidades", DefaultValue = true)]
        public bool UseH1 { get; set; }
        [Parameter("Avisar en 4 horas", Group = "Temporalidades", DefaultValue = true)]
        public bool UseH4 { get; set; }

        [Parameter("Telegram: token del bot", Group = "Telegram", DefaultValue = "")]
        public string TelegramToken { get; set; }
        [Parameter("Telegram: chat id", Group = "Telegram", DefaultValue = "")]
        public string TelegramChatId { get; set; }

        [Parameter("Ventana emergente + sonido", Group = "cTrader", DefaultValue = true)]
        public bool UsePopup { get; set; }
        [Parameter("Email destino (vacío = sin email)", Group = "cTrader", DefaultValue = "")]
        public string EmailTo { get; set; }

        readonly Dictionary<Bars, int> _minutes = new();
        readonly Dictionary<int, DateTime> _lastAlerted = new();

        protected override void OnStart()
        {
            if (UseM5) Watch(TimeFrame.Minute5, 5);
            if (UseM15) Watch(TimeFrame.Minute15, 15);
            if (UseH1) Watch(TimeFrame.Hour, 60);
            if (UseH4) Watch(TimeFrame.Hour4, 240);

            bool telegram = HasTelegram();
            Print($"EngulfingAlert vigilando {SymbolName}. Telegram: {(telegram ? "sí" : "no")}. Popup: {(UsePopup ? "sí" : "no")}. Email: {(string.IsNullOrWhiteSpace(EmailTo) ? "no" : EmailTo)}.");
            if (telegram)
                SendTelegram($"✅ EngulfingAlert activo en {SymbolName} ({string.Join(", ", Labels())})");
        }

        void Watch(TimeFrame tf, int minutes)
        {
            var bars = MarketData.GetBars(tf);
            _minutes[bars] = minutes;
            bars.BarOpened += OnBarOpened;
            if (minutes == 240 && bars.Count > 1)
                Print($"Control 4h: la última vela de 4h abrió a las {bars.Last(1).OpenTime:HH:mm} UTC (si no es 00/04/08/12/16/20, tu bróker alinea distinto: los avisos siguen tu gráfico).");
        }

        IEnumerable<string> Labels()
        {
            foreach (var m in _minutes.Values) yield return EngulfingCore.TimeFrameLabel(m);
        }

        void OnBarOpened(BarOpenedEventArgs e)
        {
            var bars = e.Bars;
            if (bars.Count < 3) return;
            int minutes = _minutes[bars];
            Bar closed = bars.Last(1), prev = bars.Last(2);

            // una sola alerta por vela, aunque cTrader repita el evento tras una reconexión
            if (_lastAlerted.TryGetValue(minutes, out var t) && t == closed.OpenTime) return;

            var kind = EngulfingCore.Detect(prev.High, prev.Low, closed.Open, closed.High, closed.Low, closed.Close);
            if (kind == Engulfing.None) return;
            _lastAlerted[minutes] = closed.OpenTime;

            var closeUtc = closed.OpenTime.AddMinutes(minutes);
            string msg = EngulfingCore.Message(kind, SymbolName, minutes, closeUtc,
                prev.High, prev.Low, closed.Open, closed.High, closed.Low, closed.Close, Symbol.Digits);
            Notify(kind, minutes, msg);
        }

        void Notify(Engulfing kind, int minutes, string msg)
        {
            Print(msg.Replace("\n", " | "));
            string title = $"{(kind == Engulfing.Bullish ? "Envolvente alcista" : "Envolvente bajista")} {SymbolName} {EngulfingCore.TimeFrameLabel(minutes)}";

            if (UsePopup)
            {
                Notifications.ShowPopup(title, msg, PopupNotificationState.Information);
                Notifications.PlaySound(kind == Engulfing.Bullish ? SoundType.PositiveNotification : SoundType.NegativeNotification);
            }
            if (HasTelegram()) SendTelegram(msg);
            if (!string.IsNullOrWhiteSpace(EmailTo))
            {
                try { Notifications.SendEmail(EmailTo.Trim(), EmailTo.Trim(), title, msg); }
                catch (Exception ex) { Print($"Email falló: {ex.Message}"); }
            }
        }

        bool HasTelegram() => !string.IsNullOrWhiteSpace(TelegramToken) && !string.IsNullOrWhiteSpace(TelegramChatId);

        void SendTelegram(string text)
        {
            string url = $"https://api.telegram.org/bot{TelegramToken.Trim()}/sendMessage" +
                         $"?chat_id={Uri.EscapeDataString(TelegramChatId.Trim())}&text={Uri.EscapeDataString(text)}";
            Http.GetAsync(url, r =>
            {
                if (!r.IsSuccessful)
                    Print($"Telegram falló ({r.StatusCode}): {r.Exception?.Message ?? r.Body}");
            });
        }
    }
}
