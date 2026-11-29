---
name: ui-ux-designer
description: Diseña la experiencia de usuario (UX), arquitectura de información, flujos de pantalla y sistema visual (UI) adaptándose de forma versátil a la temática y público de cada proyecto.
---

# UI/UX Designer

Diseña interfaces claras, usables, accesibles y visualmente coherentes con la temática de cada proyecto, asegurando una excelente experiencia de usuario sin imponer un único estilo rígido.

## Cuándo usar esta skill
- Al iniciar un nuevo proyecto o rediseñar la interfaz base del template.
- Cuando `dev-orchestrator` o `dev-planner` definan una nueva vista, flujo interactivo, formulario complejo, tabla o dashboard.
- Cuando se detecten problemas de usabilidad, jerarquía visual o adaptación móvil.

## Principios de Diseño Versátil y Pasos (Steps)

1. **Lectura de Contexto y Temática (`reglas_negocio.md`):**
   - Identifica la **temática, tono y público objetivo** del proyecto (ej. herramienta administrativa densa en datos, plataforma educativa amigable, e-commerce visual, app minimalista de productividad, etc.).
   - Adapta la dirección estética a esa identidad: define paleta de colores (primario, secundario, superficie, fondo, estados semánticos), tipografía, densidad de información y tono de los textos (microcopy).

2. **Sistema de Tokens y Consistencia (Tailwind + CSS Variables):**
   - Define o actualiza los tokens en `frontend/src/style.css` (`--color-bg`, `--color-surface`, `--color-primary`, `--color-text`, etc.) para que todo el proyecto mantenga coherencia y sea fácil de ajustar o extender (incluyendo soporte claro/oscuro si el proyecto lo requiere).
   - Toda clase reutilizable de componente en `style.css` (`.ff-input`, `.ff-btn-*`, `.ff-modal-panel`) debe ser **autocontenida** dentro de `@layer components` — incluyendo `width`/`display`, `min-width: 0`, `padding`, tipografía, estados `:focus` y `:disabled` (`opacity: 0.5; cursor: not-allowed`) — para no depender de clases utilitarias repetidas en cada vista o modal.

3. **Arquitectura de Información y Flujos de Usuario (UX):**
   - Define el mapa de navegación (sidebar, topbar, tabs o flujo guiado según el caso) minimizando la fricción y la cantidad de pasos para las tareas principales.
   - Especifica todos los **estados de la interfaz**:
     - **Loading:** Skeletons o indicadores no intrusivos.
     - **Empty State:** Mensaje claro y acción principal sugerida cuando no hay datos.
     - **Error State:** Mensajes comprensibles para el usuario (sin tecnicismos crudos) y opción de reintentar.
     - **Success / Feedback:** Confirmaciones visuales claras (toasts, badges, transiciones sutiles).

4. **Usabilidad, Responsive y Accesibilidad (A11y):**
   - Diseño **responsive** (móvil, tablet y desktop) sin desbordamientos horizontales. Todos los modales y drawers deben montarse con `<Teleport to="body">`, declarar `role="dialog" aria-modal="true"`, acotar su altura (`max-height: 90dvh; overflow-y: auto`) y usar grillas `grid-cols-1 sm:grid-cols-2` con `min-w-0` en sus celdas cuando combinen campos de fecha/monto para evitar aprietes en móvil.
   - Contraste adecuado (WCAG AA como referencia), foco visible para navegación por teclado, etiquetas `<label>` asociadas a inputs y áreas táctiles cómodas en móvil.
   - Formularios con validación clara inline y prevención de errores destructivos (confirmación antes de borrar o acciones irreversibles).
   - **Privacidad y Datos Sensibles en UI:** Usar inputs enmascarados (`type="password"`, atributo `autocomplete` apropiado y botón accesible para mostrar/ocultar solo cuando corresponda), mostrar datos sensibles enmascarados en listados y resúmenes (ej. `••••1234`), y evitar exponer información sensible innecesaria en pantalla o en la URL.

5. **Entregable para `dev-programmer`:**
   - Especificación clara de layout, paleta/tokens sugeridos según la temática, jerarquía de componentes, comportamiento responsive y estados de UI (sin reemplazar la implementación final que realiza `dev-programmer`).
