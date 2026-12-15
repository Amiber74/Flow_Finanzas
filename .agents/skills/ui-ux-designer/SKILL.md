---
name: ui-ux-designer
description: Diseña la experiencia de usuario (UX), arquitectura de información y sistema visual (UI) apoyándose en referencias reales (Mobbin MCP, Dribbble/galerías y moodboard local) y documentándolo en DESIGN.md.
---

# UI/UX Designer

Diseña interfaces con dirección estética intencional, usables, accesibles y coherentes con la temática y público de cada proyecto, evitando estilos genéricos por defecto.

## Cuándo usar esta skill
- Al iniciar un proyecto nuevo o rediseñar la interfaz base del template.
- Cuando `dev-orchestrator` o `dev-planner` definan una nueva vista, flujo, formulario complejo, tabla o dashboard.
- Al auditar problemas de usabilidad, jerarquía visual, contraste o adaptación móvil.

## Principios y Flujo Obligatorio (Steps)

1. **Lectura de Contexto (`CONTEXT.md`, `reglas_negocio.md` y `DESIGN.md`):**
   - Lee `CONTEXT.md` (si existe), `reglas_negocio.md` y `DESIGN.md` (si ya fue creado) para extraer identidad de marca, copy real (eslogan, ubicación, horarios, categorías — cero *Lorem ipsum*), paleta/tono sugerido, densidad y dispositivo prioritario (ej. Mobile-First si el tráfico proviene de redes sociales).

2. **Benchmarking y Referencias Visuales:**
   - Sigue el protocolo de `references/benchmark-sources.md` formulando búsquedas desde el rubro y productos concretos de `CONTEXT.md`:
     1. Revisa `docs/design-references/` (capturas locales y `notas.md`; si está vacío en un diseño nuevo relevante, pregunta al usuario si quiere aportar 1–3 referencias).
     2. Consulta **Mobbin MCP** por pantalla, flujo o sección individual (leyendo antes las skills `best-practices` y `search`, o `redesign-screen` para rediseños).
     3. Complementa con **Dribbble y galerías abiertas** mediante el subagente `browser` (aplicando fallback a galerías abiertas o capturas locales ante muros de login o CAPTCHA).
   - Extrae únicamente patrones de estructura, capas de superficie, tipografía y componentes; nunca clones marcas ni contenido literal.

3. **Sistema de Diseño Persistente (`DESIGN.md` y Tailwind v4 `@theme`):**
   - Aplica los estándares de `references/visual-craft.md` y crea o actualiza `DESIGN.md` en la raíz del proyecto usando `references/design-system-template.md`.
   - Traduce los tokens a `@theme` en `frontend/src/style.css` (superficies estratificadas, texto, marca/acento, estados semánticos, fuentes, radios y sombras) y carga las tipografías elegidas en `frontend/index.html` (o `@fontsource`).
   - Toda clase reutilizable en `frontend/src/style.css` (`.ff-input`, `.ff-btn-*`, `.ff-modal-panel`) debe ser autocontenida dentro de `@layer components` (`width`/`display`, `min-width: 0`, `padding`, tipografía, `:focus` y `:disabled` con `opacity: 0.5; cursor: not-allowed`).
   - Especifica `frontend/src/components/AppIcon.vue` (set SVG uniforme ya existente en el proyecto) o **`lucide-vue-next`** si se incorpora en vistas nuevas, y el subagente **`image-generator`** (con prompts basados en el producto/rubro real de `CONTEXT.md`) cuando se necesiten héroes, ilustraciones o imágenes editoriales reales.

4. **Arquitectura de Información, Estados, A11y y Privacidad:**
   - **Navegación y Responsive:** minimiza la fricción en las tareas clave y garantiza layout responsive (desktop, tablet y móvil) sin desbordamientos horizontales. Todos los modales y drawers deben montarse con `<Teleport to="body">`, declarar `role="dialog" aria-modal="true"`, acotar altura (`max-height: 90dvh; overflow-y: auto`) y usar grillas `grid-cols-1 sm:grid-cols-2` con `min-w-0` cuando combinen campos de fecha/monto.
   - **Estados obligatorios de UI:**
     - **Loading:** skeletons o indicadores no intrusivos.
     - **Empty State:** mensaje claro y CTA principal sugerido.
     - **Error State:** mensaje comprensible (sin tecnicismos ni stack traces) y acción de reintento.
     - **Success / Feedback:** toasts, badges o confirmaciones visuales claras.
   - **Usabilidad y Accesibilidad (A11y):** contraste WCAG AA, foco visible para teclado, `<label>` asociados a inputs, áreas táctiles `>= 44px` en móvil, validación inline, confirmación previa en acciones destructivas y respeto a `prefers-reduced-motion`.
   - **Privacidad y Datos Sensibles en UI:** usar inputs enmascarados (`type="password"`, atributo `autocomplete` apropiado y botón accesible para mostrar/ocultar solo cuando corresponda), mostrar datos sensibles enmascarados en listados y resúmenes (ej. `••••1234`), y evitar exponer información sensible innecesaria en pantalla o en la URL.

5. **Entregable para `dev-programmer` y Cierre Visual:**
   - Entrega `DESIGN.md` actualizado junto con la especificación concreta de layout, jerarquía de componentes, responsive y estados de UI (sin escribir la implementación final de Vue, que corresponde a `dev-programmer`).
   - Al completarse la implementación, coordina con `dev-tester` la inspección visual real en navegador (desktop `1440px` y móvil `390px`).
