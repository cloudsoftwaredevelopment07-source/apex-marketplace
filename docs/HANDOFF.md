# Handoff

Punto de partida para continuar APEX Marketplace después de la Etapa 1.

## Estado

La app es una SPA de React + Vite. La demo HTML/JS anterior ya no forma parte de esta rama. El commit de fundación es `Migrate to React + Vite - Phase A foundation`. La limpieza posterior es `chore: controlled cleanup and professional structure for APEX Marketplace`.

La Etapa 1 está cerrada. La Etapa 2 todavía no empezó. El detalle está en `docs/ROADMAP_TRACKER.md`. Las reglas que no se pueden saltar están en `AGENTS.md`.

## Cómo correr

```bash
cp .env.example .env
# Completar VITE_SUPABASE_ANON_KEY
npm install
npx tsc --noEmit && npm run build
npm run dev
```

`src/lib/supabase.js` exige `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. No hay valores de respaldo en el código. En Vercel hay que definir ambas variables; si faltan, la app no arranca.

## Estructura que se conserva

- `src/pages/` — pantallas.
- `src/components/` — piezas reutilizables (header, auth, tarjetas, medios).
- `src/context/AuthContext.jsx` — sesión.
- `src/lib/api.js` — acceso a datos.
- `src/lib/security/columns.js` — columnas permitidas en el cliente.
- `src/lib/cart.js` — carrito en `localStorage` con la clave `apex_cart`.
- `supabase/migrations/20261218000000_prepare_cls_rls.sql` — RLS y grants preparados, todavía no aplicados.
- `vercel.json` — build de Vite y rewrite de la SPA.

## Flujos que deben seguir funcionando

- Login, registro, Google y recuperación de contraseña.
- Publicación, edición y borrado de productos, incluido el recorte de video.
- Agregar al carrito, ver el carrito y crear el pedido en checkout.
- Color principal `#00A86B`.

## Qué no hacer en la Etapa 2

- No restaurar `explore.html`, `js/` ni `css/` de la demo.
- No volver a hardcodear la URL o la anon key.
- No aplicar la migración SQL sin contrastarla con las tablas reales.
- No tratar el chequeo de rol en el navegador como seguridad suficiente.

## Siguiente paso

Empezar la Etapa 2 por la configuración de variables en Vercel y la revisión de la migración SQL. Después, modularizar por dominio sin cambiar el comportamiento de login, publicación y carrito.
