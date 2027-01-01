# Signal IA v3.8 (PWA)

- **Régimen de mercado automático:** Clasifica **Calmada**, **Normal** o **Caótica** según el rango verdadero (TR) reciente vs. base.
- **Memoria Q-learning persistente:** Guarda valores Q, muestras y win/loss por contexto (`par|temporalidad|régimen`) en `localStorage`.
- **Pesos acotados y castigo en fallos:** Multiplicadores en `[0.5, 1.5]`, recompensa `+1.0` en acierto y castigo `-1.5` en fallo.
- **Exploración controlada (ε = 8%):** Permite probar estrategias castigadas cuando cambia el régimen.
- **Respaldo y control:** Botones para **Exportar JSON**, **Importar JSON**, **Reset Q** y pausa/activación del aprendizaje.
- Íconos `icon-192.png` e `icon-512.png` actualizados a **v3.8**.
