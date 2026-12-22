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

Estado: Etapa 2 - Pendiente de aplicación manual de migración SQL.

- [x] Migración `supabase/migrations/20261222000000_stage2_photo_first.sql` para `categories`, `products.category_id` y `product_media`.
- [x] Revisión de compatibilidad contra el esquema real: ids uuid, `products.category` con los slugs actuales, y columnas `images`, `video_url` y `videos` presentes.
- [x] La migración es aditiva: conserva `products.images`, `products.video_url` y `products.videos`.
- [x] Publicación con hasta 6 fotos, reencode a WebP por canvas (sin EXIF) y 1 video de hasta 30 segundos.
- [x] Páginas protegidas `/publicar` y `/editar/:id`. `/publish` redirige a `/publicar`.
- [x] Estructura de Cloudflare R2 detrás de un endpoint de firma. El valor por defecto sigue siendo Supabase Storage.
- [x] El cliente prioriza `category_id` y `product_media` cuando la migración ya está aplicada, y usa las columnas actuales si un producto todavía no tiene filas de medios.
- [x] Instrucciones de aplicación manual en `docs/HANDOFF.md`.
- [ ] Aplicar a mano `20261222000000_stage2_photo_first.sql` en el SQL Editor de Supabase.
- [ ] Después de aplicarla, recargar la app y confirmar que un alta nueva escribe `category_id` y filas en `product_media`.

## Pendiente heredado de la Etapa 1

- [ ] Configurar `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en Vercel (Production y Preview). Sin ellas la app no arranca.
- [ ] Revisar y aplicar `supabase/migrations/20261218000000_prepare_cls_rls.sql` contra el esquema real. Ese archivo ya incluye grants de `category_id` para no bloquear la Etapa 2.
- [ ] Después de esa migración, activar `VITE_USE_VIEW_RPC` y `VITE_USE_PUBLIC_PROFILES`.
- [ ] Restringir el panel admin en servidor cuando RLS esté activo. Hoy un usuario autenticado puede abrir `/admin`, igual que en la demo.
- [ ] Crear el endpoint de firma de R2 antes de poner `VITE_MEDIA_PROVIDER=r2`. El secret de R2 no va en el cliente.

## Etapa 3 — Continuación modular

Estado: pendiente. No empezar mientras la migración SQL de la Etapa 2 siga sin aplicarse.

- [ ] Seguir modularizando por dominio (auth, catálogo, publicación, carrito, pedidos, chat) sin romper login, publicación ni carrito.
