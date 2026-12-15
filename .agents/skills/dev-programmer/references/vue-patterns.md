# Patrones de Frontend (Vue 3 + Vite + TypeScript + Tailwind v4)

## Estructura y Composition API
- Usa `<script setup lang="ts">` cumpliendo `strict: true` y `noUnusedLocals: true` (`frontend/tsconfig.app.json`).
- Organiza piezas reutilizables en:
  - `src/components/ui/`: primitivos visuales (botones, modales, badges, skeletons, empty states).
  - `src/composables/`: lógica compartida (`useToast`, `useAsyncAction`, formateadores).
  - `src/features/<dominio>/` (o `src/views/` en aplicaciones pequeñas): vistas, subcomponentes y stores de cada flujo.
  - `src/stores/`: stores de Pinia para estado compartido.
  - `src/services/`: clientes HTTP centralizados sobre `apiClient` (`frontend/src/services/api.ts`), manejando `ApiError` de forma tipada.

## Sistema de Diseño (`DESIGN.md` y Tailwind v4 `@theme`)
- Implementa fielmente `DESIGN.md` usando las clases nativas generadas por `@theme` en `frontend/src/style.css` (`bg-surface`, `bg-surface-subtle`, `text-text-muted`, `border-border`, `bg-primary`, `text-primary-foreground`, `rounded-card`, `rounded-control`, `shadow-surface`).
- Carga las fuentes elegidas en `frontend/index.html` (o `@fontsource`) y usa **`lucide-vue-next`** de forma uniforme para iconos de interfaz.

## Personalización desde `CONTEXT.md` y Estados de UI
- Reemplaza todos los textos base del template (`Template App`, `Base Template`) por el nombre, `<title>` en `frontend/index.html`, `VITE_APP_NAME` y copy real del negocio definidos en `CONTEXT.md`.
- Implementa plantillas de salida exactas (ej. mensaje de WhatsApp) cuando `CONTEXT.md` las especifique.
- Garantiza en cada vista y formulario:
  - Estado `submitting` / botón deshabilitado para evitar doble envío.
  - Validación inline clara, `<label>` asociados, foco visible y confirmación en acciones destructivas.
  - Estados completos: **Loading** (skeletons), **Empty**, **Error** (con reintento) y **Success** (feedback claro).
  - Cero almacenamiento de PII o credenciales en `localStorage`, `sessionStorage` o query params.
