# Signal IA v4.9 (PWA)

Corrección definitiva del congelamiento presente desde v4.5:
- **Fix de `SyntaxError` en `app.js`:** Eliminadas las **4** declaraciones `const` duplicadas dentro de `evaluateStrategyRosterSuggestion()`:
  - `stats` y `totalCtx` (ya corregidas en v4.8)
  - `winRate` y `regimeName` (corregidas en **v4.9**; eran las que todavía impedían que el navegador ejecutara `app.js` y dejaban toda la app congelada en `Estado: verificando entorno...`).
- **Íconos y caché versionados (`?v=4.9`):** `index.html`, `manifest.webmanifest`, `service-worker.js` e íconos PNG actualizados a `v4.9`.
