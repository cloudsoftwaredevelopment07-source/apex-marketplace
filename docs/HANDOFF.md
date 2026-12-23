# Handoff

Punto de partida para continuar APEX Marketplace. La Etapa 3 está cerrada. La Etapa 4 es el siguiente paso y todavía no empezó.

## Estado

La app es una SPA de React + Vite. Las etapas 1, 2 y 3 están cerradas.

En el proyecto real ya están aplicadas:

- `supabase/migrations/20261222000000_stage2_photo_first.sql` — `categories`, `products.category_id` y `product_media`.
- `supabase/migrations/20261223000000_stage3_discovery.sql` — `unaccent`, `pg_trgm`, `products.slug` y `search_products`.

Los productos publicados tienen `category_id` y `slug`. `product_media` puede estar vacía; en ese caso el cliente sigue leyendo `images`, `video_url` y `videos`.

No aplicar `supabase/migrations/20261218000000_prepare_cls_rls.sql` sin revisarla contra el esquema real.

## Descubrimiento

- `/explorar` llama a `search_products` cuando esa función está disponible. Así la búsqueda usa `unaccent` y `pg_trgm` en la base.
- La búsqueda en el navegador solo se usa si `search_products` no responde.
- La búsqueda ignora tildes y acepta un error corto de tipeo. `camiza` encuentra `camisa azul`. `electronica` y `electrónica` encuentran Electrónica.
- Filtros: categoría, precio mínimo, precio máximo, orden y solo con video. Quedan en la URL.
- `/explore` redirige a `/explorar` y conserva la query.
- La ficha pública es `/p/:slug`, con el slug guardado. `/product/:id` sigue funcionando.

## Reels

- `/reels` usa scroll vertical con `scroll-snap`.
- IntersectionObserver marca el reel visible.
- Solo el reel activo y el anterior y el siguiente reciben `src`. El resto no precarga video.
- El reel activo empieza en silencio. El botón **Activar sonido** quita el silencio.
- La barra de progreso se actualiza con `requestAnimationFrame`.

## Cómo correr la app

```bash
cp .env.example .env
# Completar VITE_SUPABASE_ANON_KEY
npm install
npx tsc --noEmit && npm run build
npm run dev
```

## Qué no hacer

- No restaurar la demo HTML/JS.
- No hardcodear la URL ni la anon key.
- No aplicar la migración de CLS sin revisarla.
- No poner secretos de R2, service role ni pagos en el cliente.
- No romper login, publicación ni el carrito `apex_cart`.
- No iniciar la Etapa 4 en un cambio que solo cierra la Etapa 3.

## Siguiente paso

La Etapa 4 es el siguiente paso. No empezarla hasta que se pida. La migración de CLS de la Etapa 1 sigue pendiente.
