# Signal IA - Panel de Análisis Técnico

Aplicación web móvil conectada a **Twelve Data** con análisis manual y automático cada 15 segundos, indicador en vivo de conexión API, detección de horarios bursátiles por país vs. OTC, alertas sonoras y contador regresivo ampliado.

## Correcciones y mejoras en v2.2
- **Indicador de estado de API en tiempo real:** Barra superior con LED de estado (`Conectada` / `Error` / `Sin clave`) y botón **Probar** para verificar tu API Key de Twelve Data al instante.
- **Catálogo de activos garantizado:** Los 24 pares (LatAm, Forex Majors/Crosses, Acciones EEUU, Oro y Cripto) ahora vienen precargados directamente en el selector y en la pestaña **Activos**, evitando listas vacías por caché.
- **Interruptor de Modo Automático mejorado:** Botón tipo *switch* interactivo con LED pulsante y barra de progreso visual de 15 segundos que deshabilita automáticamente el botón manual mientras escanea.

## Nota importante sobre Twelve Data
Asegúrate de haber confirmado tu correo electrónico en el mensaje de bienvenida de **Twelve Data** (`Please confirm your email address`) para que tu API Key entregue cotizaciones sin errores.

## Subida a GitHub Pages
1. Descomprime el ZIP y sube los 4 archivos (`index.html`, `style.css`, `app.js`, `README.md`) directamente a la raíz de tu repositorio en GitHub reemplazando los anteriores.
2. Espera 1 minuto a que GitHub Pages actualice y recarga la página en tu celular.

---

**Versión:** v2.2  
**Diseñador de la app:** Marco Carvacho  
**Fecha de actualización:** 30 de diciembre de 2026
