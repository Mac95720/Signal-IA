# Signal IA v4.7 (PWA)

Paquete completo listo para desplegar en hosting estático / PWA:
- **Verificación de versión sin bloqueos:** `withTimeout()` (4.5s fetch / 6s watchdog), reactivación segura del botón y recarga limpia por Service Worker.
- **Auto-ajuste real y honesto:** Endurece consenso (p. ej. 4/6 → 5/6) ante baja efectividad con prueba de 12 velas, rollback y enfriamiento de 6h.
- **Filtros en sombra:** Calcula `Wick Ratio`, `ATR Spike` y `Bollinger Squeeze` en cada análisis.
- **Estados claros en la tarjeta:** `Auto-ajuste aplicado`, `En prueba N/12` y `Requiere código`.
