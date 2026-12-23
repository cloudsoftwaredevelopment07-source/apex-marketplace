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

## Etapa 3 — Descubrimiento y Reels

Estado: completada. La migración `20261223000000_stage3_discovery.sql` ya está aplicada en el proyecto real.

- [x] Búsqueda tolerante a tildes y errores tipográficos, también por nombre de categoría.
- [x] `/explorar` usa `search_products`.
- [x] Ficha `/p/:slug` y Reels con scroll-snap, IntersectionObserver y precarga limitada.

## Etapa 4 — Pago Protegido y multi-vendedor

Estado: completada. La migración `20261224000000_stage4_protected_payment.sql` ya está aplicada en el proyecto real.

- [x] Migración para una orden por vendedor, montos en centavos y Pago Protegido.
- [x] El carrito agrupa productos por vendedor.
- [x] Comisión preparada en el servidor: 6% vendedor y 5% + $0.50 comprador, por cada orden de vendedor.
- [x] RPC `quote_protected_checkout` y `create_protected_checkout`. El navegador no calcula precios ni comisiones.
- [x] Página `/pedidos` con estados claros. `/orders` redirige a `/pedidos`.
- [x] Base de verificación de entrega con QR y PIN de 6 dígitos: `delivery_challenges`, `issue_delivery_codes` y `confirm_protected_delivery`.
- [x] Migración aplicada a mano en el SQL Editor de Supabase.

## Etapa 5 — Chat profesional estilo WhatsApp

Estado: completada. La migración `20261225000000_stage5_chat.sql` ya está aplicada en el proyecto real.

- [x] Diseño responsive de 3 breakpoints: escritorio con lista y chat, tablet con lista más estrecha, móvil de lista a hilo.
- [x] Teclado virtual en iOS Safari y Android con `--kb-inset`.
- [x] Canales Realtime privados `conversation:<id>`, con respaldo público mientras la migración no esté aplicada.
- [x] Cursores de lectura en `conversation_reads`, con respaldo al marcado anterior de `messages.read_at`.
- [x] Envío de imágenes en el chat, re-codificadas a WebP sin EXIF.
- [x] Ofertas estructuradas: Hacer oferta, Aceptar y Contraofertar. El monto en centavos lo guarda el servidor.
- [x] Banner fijo del producto y, si existe, de la orden relacionada.
- [x] Protección básica anti-phishing: el cliente y el trigger rechazan enlaces externos y pedidos de claves o códigos.
- [x] Migración aplicada a mano en el SQL Editor de Supabase.

## Etapa 6 — Recomendaciones y telemetría ligera

Estado: implementada en el cliente. La migración `20261226000000_stage6_recommendations.sql` está escrita y todavía no se aplicó.

- [x] Registro de vistas, clics y likes con deduplicación en el cliente y en `record_user_event`.
- [x] Compactación en `user_event_stats` y purga de `user_events` con `purge_user_events`.
- [x] Sección de recomendados en inicio, con `recommend_products` cuando la función exista.
- [x] Límites de consulta: máximo 12 recomendados, ventanas de 30 y 10 minutos, y tope de 400 eventos crudos por usuario.
- [ ] Aplicar a mano `20261226000000_stage6_recommendations.sql` en el SQL Editor de Supabase.
- [ ] Después de aplicarla, recargar y confirmar una vista, un clic, un like y la sección de recomendados.

## Pendiente heredado

- [ ] Configurar `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en Vercel (Production y Preview).
- [ ] Revisar y aplicar `supabase/migrations/20261218000000_prepare_cls_rls.sql` contra el esquema real.
- [ ] Después de esa migración, activar `VITE_USE_VIEW_RPC` y `VITE_USE_PUBLIC_PROFILES`.
- [ ] Restringir el panel admin en servidor cuando RLS esté activo.
- [ ] Crear el endpoint de firma de R2 antes de poner `VITE_MEDIA_PROVIDER=r2`.

## Etapa 7

Estado: pendiente. No iniciada.
