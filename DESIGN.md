# Sistema de Diseño del Proyecto (`DESIGN.md`)

> Documento vivo mantenido por `ui-ux-designer` (trazado desde `CONTEXT.md` y `reglas_negocio.md`) y consumido por `dev-programmer` y `dev-tester`.

## 1. Identidad y Dirección Visual
- **Origen de brief (`CONTEXT.md` / `reglas_negocio.md`):** Finanzas Flow — aplicación de finanzas personales proactiva ("Pay Yourself First") centrada en ciclos mensuales de sueldo, separación bimoneda estricta (`ARS` y `USD`), tarjetas en cuotas y registro rápido de gastos diarios en **≤ 3 clics** (dispositivo prioritario: **Mobile-first** con adaptación fluida a **Desktop**).
- **Temática y dominio:** Gestión financiera personal multi-moneda (`ARS` / `USD`) y asesoramiento financiero personal.
- **Público objetivo y tono:** Uso diario desde celular o escritorio; tono preciso, directo, confiable y sin ambigüedades ("claridad antes de gastar").
- **Modo y densidad:** Oscuro (`color-scheme: dark`, **Obsidian Fintech**) · Equilibrada, con alta legibilidad numérica (`tabular-nums`).
- **Dirección estética:** Superficies estratificadas oscuras con contraste WCAG AA, diferenciación inmediata entre moneda local (`ARS` Esmeralda) y moneda dura (`USD` Sky Blue), y jerarquía enfocada en el **Saldo Libre Real** frente al **Dinero Físico Total**.

## 2. Referencias Consultadas
| Fuente / Archivo | Link o Ubicación | Patrón Extraído |
|---|---|---|
| Reglas de dominio e identidad visual | `reglas_negocio.md` (§4) | Sistema oscuro **Obsidian Fintech**, separación cromática `ARS` vs `USD`, navegación móvil con FAB central y privacidad en UI |
| Rediseño de Fase 3 | `docs/archive/fases.md` (Fase 3) | Clases autocontenidas `.ff-*`, tarjetas apiladas en móvil para cuotas y aislamiento `<Teleport to="body">` en modales/drawers |
| Moodboard local del proyecto | `docs/design-references/README.md` | Espacio reservado para futuras capturas o notas de referencia visual |

## 3. Tokens de Color (Tailwind v4 en `frontend/src/style.css`)
| Token CSS | Valor | Uso |
|---|---|---|
| `--color-bg` | `#090d16` | Fondo general de la aplicación |
| `--color-surface` | `#111827` | Tarjetas `.ff-card`, sidebar, barra móvil y paneles modales |
| `--color-surface-subtle` | `#172033` | Bloques secundarios `.ff-card-subtle`, botones secundarios y controles de cabecera |
| `--color-input-bg` | `#0d1424` | Fondo de inputs `.ff-input`, `<select>` y selector de filtro de moneda |
| `--color-border` / `--color-border-strong` | `rgba(255, 255, 255, 0.09)` / `rgba(255, 255, 255, 0.16)` | Divisores sutiles y bordes de modales/botones |
| `--color-text` / `--color-text-muted` | `#f8fafc` / `#94a3b8` | Texto principal de alto contraste y metadatos/ayudas |
| `--color-primary` / `--color-primary-hover` / `--color-primary-fg` | `#10b981` / `#34d399` / `#042f2e` | Acento primario, contexto `ARS`, CTA principal y FAB `+ Gasto` |
| `--color-usd` / `--color-usd-solid` | `#38bdf8` / `#0284c7` | Contexto `USD`, badges y botones `.ff-btn-usd` |
| `--color-success` / `--color-warning` / `--color-danger` | `#34d399` / `#fbbf24` / `#fb7185` | Feedback semántico, alertas de vencimiento/contraseña temporal y validaciones/errores |

## 4. Tipografía
- **Cuerpo y UI (`body`):** `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif` con `-webkit-font-smoothing: antialiased`.
- **Cifras y montos (`.tabular-nums`):** obligatorio en todos los saldos `ARS`/`USD`, cuotas (`3/12`), fechas y proyecciones para alinear columnas sin saltos visuales.
- **Carga de fuentes:** Tipografía nativa del sistema (sin dependencia de descarga externa para asegurar carga instantánea en móvil/PWA).

## 5. Superficies, Contratos CSS, Radios y Movimiento
- **Clases autocontenidas en `@layer components` (`frontend/src/style.css`):**
  - **Superficies:** `.ff-card` (`border-radius: 1.125rem`), `.ff-card-subtle` (`border-radius: 0.875rem`), `.ff-hero-ars` (gradiente `#0f172a → #092522`, borde esmeralda), `.ff-hero-usd` (gradiente `#0f172a → #0b1f3a`, borde sky blue) y `.ff-modal-panel` (`max-height: 90dvh; overflow-y: auto; overflow-x: hidden`).
  - **Controles e inputs:** `.ff-input` (`display: block; width: 100%; max-width: 100%; min-width: 0; padding: 0.5rem 0.75rem; font-size: 0.875rem`), `.ff-btn-primary`, `.ff-btn-usd` y `.ff-btn-secondary` (con `padding`, `cursor: pointer`, `:hover` y `:disabled { opacity: 0.5; cursor: not-allowed; }`).
  - **Validación automática:** `frontend/scripts/check-ui.mjs` (`npm.cmd run check:ui`, integrado en `build`) verifica estas reglas en `style.css`, exige `<Teleport to="body">` en overlays `fixed inset-0` y bloquea clases claras sólidas (`bg-white`, `bg-slate-50`, etc.).
- **Transiciones y accesibilidad:** Transiciones de `150ms ease` en bordes, fondos y foco, más regla `@media (prefers-reduced-motion: reduce)` en `frontend/src/style.css`.

## 6. Arquitectura de Layout y Navegación
- **Shell Desktop (`>= 768px`, `AppShell.vue`):**
  - Sidebar fija izquierda (`w-64`) con marca `FF / Finanzas Flow`, CTA destacado `Registrar Gasto Rápido`, 5 rutas principales (`Inicio /`, `Tarjetas /tarjetas`, `Cuentas /cuentas`, `Plan /plan`, `Asesor /asesor`), indicador de ciclo activo y controles de usuario (`Cambiar contraseña`, `Cerrar sesión`).
  - Cabecera superior sticky con título contextual, selector global de moneda (`Ambas | ARS | USD`) y botón de refresco.
- **Adaptación Mobile-First (`< 768px`, probado a `390x844`):**
  - Top bar compacta con logo, período activo, filtro de moneda, refresco y accesos rápidos a `/asesor`, cambio de contraseña y cierre de sesión.
  - Barra inferior fija con `pb-safe` y 5 slots (`Inicio`, `Tarjetas`, botón central FAB `+` elevado para gasto rápido, `Cuentas` y `Plan`), manteniendo libre el acceso a `/asesor` desde cabecera y dashboard.
  - Tablas de cuotas reemplazadas por tarjetas apiladas en móvil (`md:hidden`) y vistas tabulares en escritorio (`hidden md:block`).
  - Modales y drawers montados con `<Teleport to="body">`, `role="dialog" aria-modal="true"` y grillas `grid-cols-1 sm:grid-cols-2` con `min-w-0` cuando combinan fecha y monto.

## 7. Componentes Base, Estados de UI y Privacidad
- **Iconografía:** `frontend/src/components/AppIcon.vue` (set uniforme de 19 iconos SVG `stroke-width="2"`, `stroke-linecap="round"`, `stroke-linejoin="round"`). Para vistas nuevas que requieran iconos adicionales puede extenderse `AppIcon.vue` o usarse `lucide-vue-next` manteniendo el mismo trazo.
- **Estados obligatorios:**
  - **Loading:** Indicadores oscuros no intrusivos y estado animado en botón de sincronización.
  - **Empty State:** Flujos guiados accionables cuando no hay cuentas creadas o no hay un ciclo de sueldo abierto.
  - **Error State:** Mensajes comprensibles sin stack traces, incluyendo aviso amigable ante *cold start* del backend en Render y acción de reintento.
  - **Success / Destructivos:** `ToastContainer.vue` para feedback inmediato, banner de advertencia cuando `mustChangePassword` está activo y validaciones inline antes de confirmar bajas o cierres de ciclo.
- **Privacidad en UI:**
  - Inputs sensibles (`identifier`, `lastFourDigits`, contraseñas) con `type="password"`, atributos `autocomplete` apropiados y botón accesible mostrar/ocultar (`eye` / `eye-off`).
  - Identificadores y tarjetas mostrados siempre enmascarados en listados (`••••1234`).
  - Prohibido guardar saldos, identificadores, tarjetas ni datos financieros en `localStorage`, `sessionStorage` o parámetros URL (solo el token JWT de sesión temporal se persiste en `sessionStorage` bajo `ff_session_token`).
