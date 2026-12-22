# Handoff

Punto de partida para continuar APEX Marketplace después de la Etapa 2.

## Estado

La app es una SPA de React + Vite. La demo HTML/JS anterior ya no forma parte de esta rama. El commit de fundación es `Migrate to React + Vite - Phase A foundation`. La limpieza posterior es `chore: controlled cleanup and professional structure for APEX Marketplace`.

La Etapa 1 está cerrada. La Etapa 2, publicación foto-primero, quedó implementada en el cliente. La migración `supabase/migrations/20261222000000_stage2_photo_first.sql` está escrita y no se aplicó. En el proyecto real todavía no existen `categories`, `products.category_id` ni `product_media`. El detalle está en `docs/ROADMAP_TRACKER.md`. Las reglas que no se pueden saltar están en `AGENTS.md`.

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

- `src/pages/Publish.jsx` — `/publicar`.
- `src/pages/EditProduct.jsx` — `/editar/:id`.
- `src/components/ProductEditor.jsx` — formulario foto-primero compartido.
- `src/lib/publishProduct.js` — valida 6 fotos y 1 video, convierte fotos nuevas a WebP y guarda el producto.
- `src/lib/photo.js` — reencode WebP y lectura de duración de video.
- `src/lib/storage/mediaStorage.js` — subida a Supabase Storage, o a R2 solo con endpoint de firma.
- `src/lib/api.js` — acceso a datos. Si las tablas de la Etapa 2 no existen, categorías y medios usan el esquema actual.
- `src/lib/security/columns.js` — columnas permitidas en el cliente.
- `src/lib/cart.js` — carrito en `localStorage` con la clave `apex_cart`.
- `supabase/migrations/20261218000000_prepare_cls_rls.sql` — RLS y grants preparados, todavía no aplicados.
- `supabase/migrations/20261222000000_stage2_photo_first.sql` — categorías, `category_id` y `product_media`, todavía no aplicada.
- `vercel.json` — build de Vite y rewrite de la SPA.

## Publicación

- Rutas privadas: `/publicar` y `/editar/:id`. `/publish` redirige a `/publicar`.
- Alta nueva: al menos una foto, máximo 6, convertidas a WebP sin EXIF.
- Video opcional: uno solo, tramo seleccionado de 30 segundos o menos.
- La edición conserva fotos y videos ya publicados. Un producto antiguo que solo tiene video se puede guardar sin exigir una foto nueva.
- El guardado sigue escribiendo `images`, `video_url` y `videos` para que catálogo, carrito y reels no se rompan.
- `category_id` y `product_media` se escriben solo cuando esas piezas existen en el esquema. Si `category_id` todavía no existe, el alta se reintenta sin esa columna.
- Medios: `VITE_MEDIA_PROVIDER` por defecto es Supabase, bucket `product-images`. R2 exige `VITE_R2_SIGN_URL` y `VITE_R2_PUBLIC_BASE_URL`. El navegador no recibe el secret de R2.

## Flujos que deben seguir funcionando

- Login, registro, Google y recuperación de contraseña.
- Publicación, edición y borrado de productos, incluido el recorte de video.
- Agregar al carrito, ver el carrito y crear el pedido en checkout.
- Color principal `#00A86B`.

## Qué no hacer

- No restaurar `explore.html`, `js/` ni `css/` de la demo.
- No volver a hardcodear la URL o la anon key.
- No aplicar ninguna de las dos migraciones SQL sin contrastarla con las tablas reales.
- No poner credenciales de R2, service role ni secretos de pago en el cliente.
- No tratar el chequeo de rol o de dueño en el navegador como seguridad suficiente.

## Siguiente paso

Revisar `20261222000000_stage2_photo_first.sql` contra el esquema real y aplicarla cuando esa revisión esté hecha. Después, confirmar un alta con sesión real: fotos WebP, `category_id` y filas en `product_media`. La migración de CLS de la Etapa 1 sigue pendiente y ya incluye los grants de `category_id`. El endpoint de firma de R2 se crea solo cuando se quiera dejar de usar Supabase Storage.
