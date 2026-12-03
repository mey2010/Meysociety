# mey-lineups · line-ups oficiales en la agenda

Un Cloudflare Worker que cada hora lee las páginas oficiales de los clubs y publica sus line-ups en
`/lineups.json`. La agenda de la web (`agenda.js`, constante `LINEUPS_URL`) lo carga sola.

- Solo datos: fecha, nombre de la fiesta, artistas y enlace a la página oficial. Sin carteles ni fotos.
- Nunca inventa: si una página falla, se mantiene lo último bueno; una noche sin line-up sigue "por anunciar".
- `/status` muestra el estado de cada fuente. Con el secreto `ALERT_URL` (p. ej. un tema de ntfy.sh) avisa
  si una fuente falla 4 veces seguidas.

Clubs leídos hoy: Hï Ibiza, [UNVRS], Ushuaïa Ibiza (plataforma Night League) y Pacha.

## Probar en local
    NODE_USE_ENV_PROXY=1 node test.mjs

## Desplegar
    npx wrangler kv namespace create LINEUPS     # copia el id en wrangler.toml
    npx wrangler deploy
