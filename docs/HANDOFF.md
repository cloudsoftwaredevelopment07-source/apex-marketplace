# Handoff

Punto de partida para continuar APEX Marketplace después de implementar la Etapa 3 en el cliente.

## Estado

La app es una SPA de React + Vite. La Etapa 1 y la Etapa 2 están cerradas. La migración de la Etapa 2 ya está aplicada: existen `categories`, `products.category_id` y `product_media`. Los productos publicados tienen `category_id`. `product_media` puede estar vacía; en ese caso el cliente sigue leyendo `images`, `video_url` y `videos`.

La Etapa 3, descubrimiento y Reels, está implementada en el cliente. La migración `supabase/migrations/20261223000000_stage3_discovery.sql` está escrita y no se aplicó. Mientras no exista, la búsqueda corre en el navegador y el slug de `/p/:slug` se genera con el título y los primeros 8 caracteres del id.

No aplicar `supabase/migrations/20261218000000_prepare_cls_rls.sql` en este paso.

## Cómo aplicar la migración de la Etapa 3

Hacerlo a mano en el SQL Editor de Supabase. No pegar claves en el chat ni en el repositorio.

1. Abrir el proyecto de Supabase cuyo URL es `https://ssvhmzeqyrkbccnrmskn.supabase.co`.
2. Entrar a **SQL Editor** y pulsar **New query**.
3. Copiar completo `supabase/migrations/20261223000000_stage3_discovery.sql` y pegarlo solo.
4. No pegar en la misma query la migración de CLS ni la de la Etapa 2.
5. Pulsar **Run**. Si aparece un error, detenerse y conservar el mensaje. En especial, si falla `create extension`, no seguir con el resto a mano.
6. En una query nueva, comprobar:

```sql
select slug, title from public.products order by created_at desc;
select public.apex_normalize('Electrónica');
select id, title, slug from public.search_products('electronica', null, null, null, 'recent', false);
```

7. El resultado esperado es: cada producto tiene slug, `apex_normalize('Electrónica')` devuelve `electronica`, y la búsqueda `electronica` devuelve los productos de esa categoría.
8. Recargar la app. El cliente recuerda en memoria si `slug` y `search_products` existen; una pestaña abierta antes de la migración sigue en el modo anterior hasta recargar.

## Descubrimiento

- `/explorar` busca por título, descripción y categoría. Ignora tildes y acepta un error corto de tipeo, por ejemplo `camiza` encuentra `camisa azul` y `electronica` encuentra Electrónica.
- Filtros: categoría, precio mínimo, precio máximo, orden y solo con video. Quedan en la URL.
- `/explore` redirige a `/explorar` y conserva la query.
- La ficha pública es `/p/:slug`. `/product/:id` sigue funcionando.
- Si `search_products` ya existe, `/explorar` usa esa función. Si no, filtra en el cliente.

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

## Siguiente paso

Aplicar a mano `20261223000000_stage3_discovery.sql` con los pasos de arriba. Después, recargar y confirmar búsqueda por RPC y ficha por slug guardado. La migración de CLS de la Etapa 1 sigue pendiente.
