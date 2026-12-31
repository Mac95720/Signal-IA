# Signal IA - Panel de Análisis Técnico

Aplicación web móvil conectada a **Twelve Data** con análisis manual y automático cada 15 segundos, detección de horarios bursátiles por país vs. OTC, alertas sonoras y contador regresivo ampliado.

## Características principales
- **Botón Auto ON/OFF (15s):** Activa el escaneo continuo cada 15 segundos (4 consultas/minuto, seguro para el plan gratuito de Twelve Data) y bloquea el botón manual mientras está encendido.
- **Reinicio automático:** Al cambiar de activo o de temporalidad, limpia el panel de estrategias, extrae los nuevos datos del mercado y arranca el análisis automáticamente.
- **Catálogo ampliado con estado de mercado:** Incluye pares LatAm (`USD/CLP`, `USD/MXN`, `USD/BRL`, `USD/COP`), Forex Majors/Crosses, acciones de EE. UU. (`AAPL`, `TSLA`, `NVDA`, `AMZN`, `MSFT`), Oro y Cripto, indicando en tiempo real si la bolsa local está abierta o cerrada (OTC).
- **Alerta sonora:** Emite un tono ascendente al cambiar a **Alza** y descendente al cambiar a **Caída** (con botón 🔔/🔕 para silenciar).
- **Contador regresivo de alta visibilidad:** Temporizador grande con alerta visual amarilla en los últimos 10 segundos y cierre automático en rojo.

## Subida a GitHub Pages
1. Descomprime el ZIP y sube los 4 archivos (`index.html`, `style.css`, `app.js`, `README.md`) directamente a la raíz de tu repositorio en GitHub.
2. Activa **GitHub Pages** desde **Settings → Pages** en la rama `main`.

---

**Versión:** v2.1  
**Diseñador de la app:** Marco Carvacho  
**Fecha de actualización:** 30 de diciembre de 2026
