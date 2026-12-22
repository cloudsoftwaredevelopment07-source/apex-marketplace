# Handoff

Punto de partida para continuar APEX Marketplace. La Etapa 2 está pendiente de aplicación manual de la migración SQL.

## Estado

La app es una SPA de React + Vite. La Etapa 1 está cerrada. La Etapa 2 está implementada en el cliente. La migración `supabase/migrations/20261222000000_stage2_photo_first.sql` fue revisada contra el esquema real y todavía no está aplicada.

En el proyecto real, antes de aplicarla:

- `public.products.id` y `public.products.seller_id` son uuid.
- `public.products.category` es texto. Los valores publicados son `ropa`, `calzado`, `accesorios`, `electronica`, `hogar` y `otros`.
- Existen `products.images`, `products.video_url` y `products.videos`.
- No existen `public.categories`, `public.product_media` ni `public.products.category_id`.
- Hay publicaciones con más de 6 fotos o más de 1 video. La migración no copia esos medios a `product_media`, porque el trigger rechazaría esas filas.

Cuando la migración esté aplicada, el cliente prioriza `category_id` y `product_media`. Si un producto todavía no tiene filas en `product_media`, sigue leyendo `images`, `video_url` y `videos`.

No aplicar `supabase/migrations/20261218000000_prepare_cls_rls.sql` en este paso. Esa migración de CLS sigue pendiente y es un archivo distinto.

## Cómo aplicar la migración de la Etapa 2

Hacerlo a mano en el SQL Editor de Supabase. No usar la service role desde esta app y no pegar claves en el chat ni en el repositorio.

1. Abrir el proyecto de Supabase cuyo URL es `https://ssvhmzeqyrkbccnrmskn.supabase.co`.
2. En el menú izquierdo, entrar a **SQL Editor**.
3. Pulsar **New query**.
4. Abrir en el repositorio el archivo `supabase/migrations/20261222000000_stage2_photo_first.sql`.
5. Copiar el archivo completo, desde el primer comentario hasta la última línea, y pegarlo en la query vacía.
6. Confirmar que el editor contiene solo ese archivo. No pegar `20261218000000_prepare_cls_rls.sql` en la misma query.
7. Pulsar **Run**.
8. El resultado esperado es éxito, sin error. Si Supabase muestra un error, detenerse, no volver a ejecutar a ciegas y conservar el mensaje.
9. En una query nueva, ejecutar esta comprobación de solo lectura:

```sql
select slug, name, sort_order, active
from public.categories
order by sort_order;

select
  count(*) as products,
  count(category_id) as with_category_id
from public.products;

select count(*) as product_media_rows
from public.product_media;

select column_name
from information_schema.columns
where table_schema = 'public'
  and table_name = 'products'
  and column_name in ('category', 'category_id', 'images', 'video_url', 'videos')
order by column_name;
```

10. El resultado esperado es:
    - 6 categorías: `ropa`, `calzado`, `accesorios`, `electronica`, `hogar`, `otros`.
    - `with_category_id` igual al número de productos cuyo `category` coincide con uno de esos slugs.
    - `product_media_rows` igual a 0 justo después de aplicar la migración. Las filas nuevas aparecen cuando se publique o se guarde un producto.
    - Las cinco columnas de `products` siguen presentes.
11. Recargar la app. El cliente guarda en memoria si las tablas nuevas existen; una pestaña abierta antes de la migración sigue usando el esquema anterior hasta recargar.
12. Con una sesión real, publicar un producto con fotos y confirmar que se escribieron `products.category_id` y filas en `product_media`. El catálogo, el carrito y los reels deben seguir mostrando el producto.

La migración se puede volver a ejecutar: crea las tablas si faltan, agrega `category_id` si falta y vuelve a sembrar las categorías. Aun así, si el primer intento falló a mitad, revisar el error antes de repetirla.

## Cómo correr la app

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
- `src/lib/api.js` — acceso a datos. Antes de la migración usa el esquema actual. Después prioriza `category_id` y `product_media`.
- `src/lib/security/columns.js` — columnas permitidas en el cliente.
- `src/lib/cart.js` — carrito en `localStorage` con la clave `apex_cart`.
- `supabase/migrations/20261218000000_prepare_cls_rls.sql` — RLS y grants preparados, todavía no aplicados.
- `supabase/migrations/20261222000000_stage2_photo_first.sql` — categorías, `category_id` y `product_media`, pendiente de aplicación manual.
- `vercel.json` — build de Vite y rewrite de la SPA.

## Publicación

- Rutas privadas: `/publicar` y `/editar/:id`. `/publish` redirige a `/publicar`.
- Alta nueva: al menos una foto, máximo 6, convertidas a WebP sin EXIF.
- Video opcional: uno solo, tramo seleccionado de 30 segundos o menos.
- La edición conserva fotos y videos ya publicados. Un producto antiguo que solo tiene video se puede guardar sin exigir una foto nueva.
- El guardado sigue escribiendo `images`, `video_url` y `videos`.
- Después de la migración, el guardado también escribe `category_id` y reemplaza las filas de `product_media`.
- Si `product_media` tiene filas, el catálogo, el detalle, el carrito, los reels y el carrusel leen esas filas. Si no tiene filas, leen las columnas actuales.
- Si `category_id` existe, el filtro y la etiqueta de categoría salen de esa columna. Si `category_id` es null, se usa `products.category`.
- Medios: `VITE_MEDIA_PROVIDER` por defecto es Supabase, bucket `product-images`. R2 exige `VITE_R2_SIGN_URL` y `VITE_R2_PUBLIC_BASE_URL`. El navegador no recibe el secret de R2.

## Flujos que deben seguir funcionando

- Login, registro, Google y recuperación de contraseña.
- Publicación, edición y borrado de productos, incluido el recorte de video.
- Agregar al carrito, ver el carrito y crear el pedido en checkout.
- Color principal `#00A86B`.

## Qué no hacer

- No restaurar `explore.html`, `js/` ni `css/` de la demo.
- No volver a hardcodear la URL o la anon key.
- No aplicar la migración de CLS de la Etapa 1 en el mismo paso que la de la Etapa 2.
- No poner credenciales de R2, service role ni secretos de pago en el cliente.
- No tratar el chequeo de rol o de dueño en el navegador como seguridad suficiente.
- No empezar la Etapa 3 mientras la migración de la Etapa 2 siga sin aplicarse.

## Siguiente paso

Aplicar a mano `supabase/migrations/20261222000000_stage2_photo_first.sql` en el SQL Editor, con los pasos de arriba. Después, recargar la app y confirmar un alta real. La Etapa 3 no empieza en este punto.
