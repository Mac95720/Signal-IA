# Signal IA v4.11 (PWA)

Cambios en esta versión:
- **Filtros autónomos reales (sin pedir código):** El motor ahora puede activar, aplicar y revertir automáticamente los filtros **Wick Ratio** (Normal), **ATR Guard** (Caótica) y **Bollinger Squeeze** (Calmada) por cada contexto cuando la efectividad cae bajo 48% con ≥10 señales.
- **Corrección en `evaluateAutoNormLifecycle()`:** Se corrigió la referencia `totalCtx` → `total` para que el auto-ajuste se dispare correctamente.
- **Rollback completo:** Si una prueba de 12 señales no mejora la tasa base, el motor revierte consenso, estrategias y filtros automáticos.
- **Transparencia en Justificación:** Cuando un filtro automático bloquea una señal, se muestra explícitamente en la justificación (`Bloqueada por [...]`).
