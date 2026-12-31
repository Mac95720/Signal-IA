# Signal IA v2.4 - Panel de Análisis Técnico (PWA)

Aplicación web progresiva (PWA) ligera para análisis técnico en tiempo real conectada a la API de **Twelve Data**, diseñada para alojarse gratuitamente en **GitHub Pages**.

## Novedades y correcciones en v2.4
- **Historial deduplicado y controlado:** Ya no se duplican señales en Modo Automático para la misma vela (`symbol + interval + datetime`). El límite de 40 registros se mantiene consistente al guardar y al marcar resultados.
- **Indicadores mejorados:**
  - `EMA 9 / EMA 21` inicializada con media simple (SMA).
  - `RSI 7` con suavizado de **Wilder** para evitar lecturas extremas artificiales.
  - Solicitud de `45` velas a la API para mayor estabilidad de cálculo.
- **Contador sincronizado con el cierre real de vela:** Calcula el tiempo restante exacto hasta el cierre del múltiplo de 1, 5 o 15 minutos.
- **Seguridad y formato de precios:** Campo de API Key oculto (`password`) con botón para mostrar/ocultar (`👁`) y redondeo automático de decimales según el activo.
- **Soporte PWA real:** Incluye `manifest.webmanifest` y `service-worker.js` para instalación en Android y caché del shell (sin cachear llamadas a la API).

## Instalación en GitHub Pages
1. Descomprime el ZIP y sube los 6 archivos (`index.html`, `style.css`, `app.js`, `manifest.webmanifest`, `service-worker.js`, `README.md`) a la raíz de tu repositorio en GitHub.
2. Ve a **Settings → Pages** y selecciona la rama `main` (carpeta `/root`).
3. Abre el enlace en tu teléfono, pega tu API Key de Twelve Data y pulsa **Guardar**.

---
- **Versión:** v2.4 (PWA)
- **Diseñador:** Marco Carvacho
- **Actualizado:** 31 de diciembre de 2026
