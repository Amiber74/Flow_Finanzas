# Fuentes de Referencia y Benchmarking Visual

Protocolo para fundamentar decisiones de diseño en patrones reales antes de definir tokens o layouts.
- Construye siempre las consultas de Mobbin y Dribbble usando el rubro, dispositivo prioritario (ej. `ios` / móvil vs `web`) y flujos exactos descritos en `CONTEXT.md`.

## Orden de Prioridad de Fuentes

1. **Moodboard local del proyecto (`docs/design-references/`):**
   - Revisa primero cualquier imagen (`*.png`, `*.jpg`, `*.webp`) y `notas.md` en `docs/design-references/`.
   - Si la carpeta está vacía al iniciar un diseño nuevo relevante, pregunta brevemente al usuario si desea aportar 1–3 capturas o URLs de referencia.

2. **Mobbin MCP (fuente principal para UI real en producción):**
   - Antes de buscar, lee las skills del plugin Mobbin: `best-practices` y `search` (o `redesign-screen` si se rediseña una vista existente).
   - Busca **una pantalla, flujo o sección por vez** (nunca "toda la app" en una sola consulta):
     - `search_screens` (`platform: "web"` o `"ios"`): vistas y componentes de app (dashboard, tabla, detalle, configuración, login, empty state).
     - `search_sections` (sin `platform`): secciones de landing/marketing (hero, pricing, features, footer).
     - `search_flows` (`platform: "web"` o `"ios"`): flujos multipaso (onboarding, checkout, registro).
   - **Reglas de consulta:** usa frases descriptivas en lenguaje natural (sin listas de keywords), máximo 3 restricciones reales del problema, `mode: "standard"` sin restricciones y `mode: "deep"` cuando haya 1–3 restricciones.
   - Si falla por conexión, sesión o plan, infórmalo con claridad al usuario y pasa automáticamente al punto 3.

3. **Dribbble y galerías abiertas vía subagente `browser` (o `search_web`):**
   - Útil para dirección de arte, landing pages creativas, paletas y pairings tipográficos:
     - **Dribbble:** `https://dribbble.com/search/<rubro>-web-design` o `<rubro>-dashboard` (dirección visual, tarjetas, micro-layouts y color).
     - **SaaS / Dashboards / Apps web:** `https://www.saasframe.io`, `https://refero.design`, `https://screenlane.com`, `https://www.checklist.design`.
     - **Landings / Editorial / E-commerce / Dark UI:** `https://godly.website`, `https://land-book.com`, `https://www.awwwards.com/websites/`, `https://www.dark.design`.
   - **Regla de seguridad y fallback obligatorio:** si Dribbble u otro sitio muestra muro de login, Cloudflare o CAPTCHA, **nunca intentes evadirlo**. Cambia automáticamente a una galería abierta alternativa o solicita al usuario 2–3 capturas guardadas en `docs/design-references/`.

## Checklist de Extracción (Patrones, Nunca Copias)

No copies marcas, logos ni textos literales. Abstrae únicamente:
- **Estructura y grilla:** disposición del shell (sidebar/topbar), densidad, columnas y proporción de whitespace.
- **Capas de superficie y paleta:** relación entre fondo (`bg`), tarjetas (`surface`), elevación (`surface-elevated`), bordes y acento.
- **Pairing tipográfico:** combinación display/body/mono, pesos, tamaños y tracking.
- **Tratamiento de componentes clave:** cards, botones, inputs, tablas, badges, radios y sombras.
