# Signal IA v4.0 (PWA)

- **Distribución 2+1 más limpia:** Arriba van dos tarjetas iguales (`VELA ACTIVA` y `RÉGIMEN`) y abajo a lo ancho completo va la barra de `CONSENSO`.
- **Monitor Q-Learning en vivo:**
  - Indicador de estado con punto luminoso: **Analizando velas...** (azul), **Esperando datos / cierre** (ámbar), **Aprendiendo activamente** (verde) o **En pausa** (gris).
  - Muestra cuántas señales verificadas y pendientes hay en el contexto actual, qué datos faltan y **qué ajuste hará** al cerrarse la siguiente señal.
  - Mantiene el **Registro de aprendizaje** con cada cambio exacto de peso (`×1.00→×1.08`), aciertos (`+1.0`), fallos (`-1.5`) y exploraciones (`ε=8%`).
