# Roadmap tracker

Estado de APEX Marketplace. Actualizar este archivo al cerrar cada etapa.

## Etapa 1 — Fundación React + Vite

Estado: completada.

- [x] Migrar la demo HTML/CSS/JS a React + Vite (`Migrate to React + Vite - Phase A foundation`).
- [x] Conservar Supabase, el color `#00A86B`, login, publicación y carrito.
- [x] Cubrir Home, Explorar, detalle, Publicar, Perfil, Carrito, Checkout, Chat, Reels, Admin y Pedidos.
- [x] Preparar el contrato de columnas y la migración SQL de RLS, sin aplicarla.
- [x] Dejar `vercel.json` para el despliegue de la SPA.
- [x] Limpieza controlada: sin páginas HTML sueltas ni carpetas `css/` o `js/` de la demo.
- [x] Cliente de Supabase solo con `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
- [x] Documentación de continuidad: `AGENTS.md`, este tracker y `docs/HANDOFF.md`.

## Etapa 2 — Publicación de productos foto-primero

Estado: completada. La migración `20261222000000_stage2_photo_first.sql` ya está aplicada en el proyecto real.

- [x] Migración para `categories`, `products.category_id` y `product_media`.
- [x] Publicación con hasta 6 fotos WebP sin EXIF y 1 video de hasta 30 segundos.
- [x] Páginas protegidas `/publicar` y `/editar/:id`.
- [x] El cliente prioriza `category_id` y `product_media` cuando hay filas, y usa `images`, `video_url` y `videos` si un producto todavía no tiene medios nuevos.
- [x] En el esquema real existen las 6 categorías y `category_id` está completo en los productos publicados. `product_media` puede seguir vacía hasta que se guarde de nuevo un producto.

## Etapa 3 — Descubrimiento y Reels

Estado: implementada en el cliente. La migración `20261223000000_stage3_discovery.sql` está preparada y todavía no se aplicó.

- [x] Búsqueda tolerante a tildes y errores tipográficos en el cliente, también por nombre de categoría.
- [x] Migración preparada con `unaccent`, `pg_trgm`, `products.slug` y la función `search_products`.
- [x] Página `/explorar` con búsqueda, categoría, precio mínimo, precio máximo, orden y filtro de video. `/explore` redirige a `/explorar`.
- [x] Ficha `/p/:slug`. Mientras `slug` no exista en la base, el slug se arma con el título y el inicio del id. `/product/:id` sigue abriendo la ficha.
- [x] Reels verticales con scroll-snap, IntersectionObserver y precarga limitada al reel activo y a los vecinos.
- [ ] Aplicar a mano `20261223000000_stage3_discovery.sql` en el SQL Editor de Supabase.
- [ ] Después de aplicarla, recargar la app y confirmar que la búsqueda usa `search_products` y que la ficha abre por el slug guardado.

## Pendiente heredado

- [ ] Configurar `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en Vercel (Production y Preview). Sin ellas la app no arranca.
- [ ] Revisar y aplicar `supabase/migrations/20261218000000_prepare_cls_rls.sql` contra el esquema real. Ese archivo ya incluye `category_id` y `slug` en el grant de lectura.
- [ ] Después de esa migración, activar `VITE_USE_VIEW_RPC` y `VITE_USE_PUBLIC_PROFILES`.
- [ ] Restringir el panel admin en servidor cuando RLS esté activo.
- [ ] Crear el endpoint de firma de R2 antes de poner `VITE_MEDIA_PROVIDER=r2`.
