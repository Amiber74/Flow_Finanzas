# Estándares de Calidad Visual (Visual Craft)

Guía concreta para diseñar interfaces con intención estética, jerarquía clara y consistencia técnica.

## 1. Reglas Anti-Genérico
- Evita el aspecto por defecto de template genérico (fondo `#f8fafc` + cards blancas iguales con borde gris + botón azul `#2563eb` + `system-ui`), salvo que un dominio administrativo lo requiera explícitamente y se acompañe de tipografía y jerarquía deliberadas.
- Define siempre una dirección estética intencional acorde al rubro (ej. editorial limpia, utilitaria de alta densidad, cálida y humana, o dark técnica de precisión).

## 2. Tipografía
- Define un pairing explícito (`--font-display`, `--font-sans`, `--font-mono`) y cárgalo en `frontend/index.html` (Google Fonts) o `@fontsource` según el tono del proyecto:
  - SaaS / Producto moderno: `Plus Jakarta Sans` + `Inter`
  - Editorial / Marca cálida: `Instrument Serif` + `Inter`
  - Técnico / Dev / Fintech: `Space Grotesk` + `DM Sans`
  - Cifras, IDs, código o montos: `JetBrains Mono`
- Usa `tabular-nums` en métricas, precios, fechas y columnas numéricas de tablas.
- Mantén escala clara de pesos y tracking (`tracking-tight` en títulos grandes, interlineado `1.5–1.6` en cuerpo y ancho legible `60–75ch` en bloques de texto).

## 3. Color, Superficies y Profundidad
- Trabaja por capas (`bg` -> `surface` -> `surface-elevated` / `surface-subtle`); evita usar el mismo blanco plano en toda la pantalla.
- Aplica como guía la proporción **60 / 30 / 10**: 60% neutros de fondo/superficie, 30% estructura y texto, 10% acento intencional para CTAs y foco.
- Combina bordes sutiles con sombras estratificadas suaves (`--shadow-surface`, `--shadow-elevated`); evita sombras pesadas o gradientes estridentes sin justificación.
- Incluye estados semánticos consistentes (`success`, `warning`, `danger`, `info`) cumpliendo contraste WCAG AA (`>= 4.5:1` en texto normal, `>= 3:1` en texto grande e iconos).

## 4. Ritmo Espacial y Jerarquía de Layout
- Usa una escala de espaciado consistente (múltiplos de `4px`/`8px`), respiración generosa entre secciones y agrupamiento claro por proximidad.
- Define una única acción primaria dominante por vista o sección; diferencia claramente acciones secundarias y destructivas.

## 5. Iconografía, Media y Microinteracciones
- Usa **`lucide-vue-next`** de forma uniforme (mismo `stroke-width` y escala en toda la app); evita mezclar librerías de iconos o usar emojis como iconos de UI.
- Para héroes, ilustraciones o imágenes editoriales reales, genera assets optimizados con el subagente **`image-generator`** en lugar de dejar cajas grises vacías o URLs rotas.
- Aplica transiciones sobrias y rápidas (`150ms–200ms ease-out`) en hover, focus y modales, respetando `@media (prefers-reduced-motion: reduce)`.
