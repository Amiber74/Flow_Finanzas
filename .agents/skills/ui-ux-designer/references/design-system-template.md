# Sistema de Diseño del Proyecto (`DESIGN.md`)

> Documento vivo mantenido por `ui-ux-designer` (trazado desde `CONTEXT.md` y `reglas_negocio.md`) y consumido por `dev-programmer` y `dev-tester`.

## 1. Identidad y Dirección Visual
- **Origen de brief (`CONTEXT.md` / `reglas_negocio.md`):** [Resumen breve del negocio y dispositivo prioritario]
- **Temática y dominio:** [Ej. Plataforma SaaS B2B de logística]
- **Público objetivo y tono:** [Ej. Operadores y supervisores; tono preciso, directo y confiable]
- **Modo y densidad:** [Claro / Oscuro / Dual] · [Compacta / Equilibrada / Editorial]
- **Dirección estética:** [Ej. Utilitaria de alta claridad con superficies estratificadas y acento cálido]

## 2. Referencias Consultadas
| Fuente / Archivo | Link o Ubicación | Patrón Extraído |
|---|---|---|
| [Ej. Mobbin — Linear / Web] | [URL o `docs/design-references/ref-1.png`] | [Ej. Jerarquía de tabla, sidebar compacto y contraste de bordes] |

## 3. Tokens de Color (Tailwind v4 `@theme` en `frontend/src/style.css`)
| Token CSS | Valor Hex | Uso |
|---|---|---|
| `--color-bg` | `#...` | Fondo general de la aplicación |
| `--color-surface` | `#...` | Tarjetas, paneles y contenedores principales |
| `--color-surface-subtle` | `#...` | Bloques secundarios, cabeceras de tabla, hover sutil |
| `--color-surface-elevated` | `#...` | Modales, popovers, menús desplegables |
| `--color-border` / `--color-border-strong` | `#...` / `#...` | Divisores sutiles y bordes activos |
| `--color-text` / `--color-text-muted` | `#...` / `#...` | Texto principal y metadatos/ayudas |
| `--color-primary` / `--color-primary-hover` / `--color-primary-foreground` | `#...` | CTA principal, estado activo y foco |
| `--color-accent` | `#...` | Detalles de marca o destacados secundarios |
| `--color-success` / `--color-warning` / `--color-danger` / `--color-info` | `#...` | Badges, alertas y feedback semántico |

## 4. Tipografía
- **Display (`--font-display`):** [Fuente, pesos y tracking para títulos]
- **Cuerpo (`--font-sans`):** [Fuente, pesos e interlineado base]
- **Monospace (`--font-mono`):** [Fuente para cifras `tabular-nums`, códigos o IDs]
- **Carga de fuentes:** [Google Fonts en `frontend/index.html` o `@fontsource`]

## 5. Superficies, Radios, Sombras y Movimiento
- **Radios (`--radius-card`, `--radius-control`, `--radius-pill`):** [Valores y criterio]
- **Sombras (`--shadow-surface`, `--shadow-elevated`):** [Valores]
- **Transiciones:** `150ms–200ms ease-out` respetando `prefers-reduced-motion`.

## 6. Arquitectura de Layout y Navegación
- **Shell Desktop (`>= 1024px`):** [Sidebar / Topbar / Ancho máximo / Grilla]
- **Adaptación Tablet y Móvil (`390px`):** [Menú colapsable / Tab bar / Apilado de columnas]

## 7. Componentes Base y Estados de UI
- **Iconografía:** `lucide-vue-next` (tamaño y `stroke-width` estándar).
- **Estados obligatorios:**
  - **Loading:** [Skeletons / Spinner no intrusivo]
  - **Empty State:** [Mensaje claro + CTA principal]
  - **Error State:** [Mensaje amigable sin stack traces + acción de reintento]
  - **Success / Destructivos:** [Toasts/badges; modal o confirmación explícita antes de borrar]
- **Privacidad en UI:** Campos sensibles con `type="password"`, `autocomplete` apropiado, toggle accesible de visibilidad cuando corresponda y valores enmascarados (`••••1234`) en listados y resúmenes.
