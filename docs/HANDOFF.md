# Handoff

Punto de partida para continuar APEX Marketplace. Las etapas 1 a 5 están cerradas y sus migraciones ya están aplicadas. La Etapa 6 está implementada en el cliente. La migración de recomendaciones todavía no se aplicó. La Etapa 7 no empezó.

## Estado

La app es una SPA de React + Vite.

En el proyecto real ya están aplicadas:

- `supabase/migrations/20261222000000_stage2_photo_first.sql`
- `supabase/migrations/20261223000000_stage3_discovery.sql`
- `supabase/migrations/20261224000000_stage4_protected_payment.sql`
- `supabase/migrations/20261225000000_stage5_chat.sql`

La Etapa 6 agrega telemetría ligera y recomendados. La migración `supabase/migrations/20261226000000_stage6_recommendations.sql` está escrita y no se aplicó. En el esquema real todavía no existen `user_event_stats`, `product_likes` ni `recommend_products`.

Mientras esa migración no esté aplicada, el inicio sigue armando recomendados con las vistas recientes y el registro de vistas sigue el camino anterior. Los likes avisan que falta la migración.

No aplicar `supabase/migrations/20261218000000_prepare_cls_rls.sql` en este paso.
No aplicar de nuevo las migraciones de las etapas 2 a 5.

## Cómo aplicar la migración de la Etapa 6

Hacerlo a mano en el SQL Editor de Supabase. No pegar claves en el chat ni en el repositorio.

1. Abrir el proyecto de Supabase cuyo URL es `https://ssvhmzeqyrkbccnrmskn.supabase.co`.
2. Entrar a **SQL Editor** y pulsar **New query**.
3. Copiar completo `supabase/migrations/20261226000000_stage6_recommendations.sql` y pegarlo solo.
4. No pegar en la misma query la migración de CLS ni las de las etapas 2 a 5.
5. Pulsar **Run**. Si aparece un error, detenerse y conservar el mensaje.
6. En una query nueva, comprobar:

```sql
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in ('user_event_stats', 'product_likes')
order by table_name;

select proname
from pg_proc
where pronamespace = 'public'::regnamespace
  and proname in (
    'record_user_event',
    'toggle_product_like',
    'recommend_products',
    'purge_user_events'
  )
order by proname;

select indexname
from pg_indexes
where schemaname = 'public'
  and indexname in (
    'user_events_user_created_idx',
    'user_events_created_idx',
    'user_events_dedupe_idx',
    'user_event_stats_user_last_idx'
  )
order by indexname;
```

7. El resultado esperado es:
   - las tablas `product_likes` y `user_event_stats`
   - las 4 funciones
   - los 4 índices
8. Recargar la app. El cliente recuerda en memoria si las tablas y la función de la Etapa 6 existen.
9. Con una sesión real, abrir un producto, pulsar **Me gusta**, volver al inicio y confirmar la sección **Recomendados para ti**.
10. Para purgar eventos crudos, en el SQL Editor ejecutar solo:

```sql
select public.purge_user_events(30);
```

Esa función borra eventos de `user_events` con más de 30 días y deja como máximo 400 filas crudas por usuario. Los totales de `user_event_stats` se conservan. No conceder esa función al navegador. Conviene repetir la purga de vez en cuando desde el SQL Editor.

## Recomendaciones y telemetría

- Una vista del mismo producto no se vuelve a contar durante 30 minutos. Un clic no se vuelve a contar durante 10 minutos.
- El navegador también evita repetir el mismo evento mientras la pestaña sigue abierta.
- El inicio pide como máximo 8 productos a `recommend_products`. La función no devuelve más de 12.
- Los likes viven en `product_likes`. El ranking usa likes, clics y vistas ya compactados.
- El navegador no calcula precios ni comisiones.

## Chat

- `/chat` sigue protegido. `/chat?product=` abre o crea la conversación de ese producto.
- Escritorio: lista y hilo a la vez. Tablet: la misma pareja con la lista más estrecha. Móvil: lista y, al abrir, el hilo.
- `--kb-inset` sube el compositor cuando aparece el teclado virtual.
- El banner fijo muestra el producto y, si hay una orden de Pago Protegido entre esas dos personas, su estado y el total en centavos que ya guardó el servidor.
- El navegador no convierte el monto de la oferta a centavos. Envía el texto a `create_chat_offer`.
- Aceptar una oferta no crea un checkout.
- Las imágenes del chat se re-codifican a WebP antes de subirlas.

## Reglas de dinero

- `products.price` sigue en dólares. El checkout convierte a centavos en el servidor.
- Comisión por cada orden de vendedor: 6% al vendedor, y 5% + 50 centavos al comprador.
- El cargo fijo de $0.50 se cobra en cada orden de vendedor, porque cada orden se paga por separado.
- El navegador solo muestra los centavos que devuelve el servidor. No calcula totales ni comisiones.
- El flujo se llama Pago Protegido.
- El monto de una oferta también queda en centavos en el servidor.

## Carrito, checkout y pedidos

- El carrito sigue en `localStorage` con la clave `apex_cart`.
- `/cart` agrupa las líneas por vendedor.
- `/checkout` cotiza y crea las órdenes con RPC.
- `/pedidos` muestra compras y ventas. `/orders` redirige a `/pedidos`.
- El comprador puede pedir PIN y QR. El vendedor verifica la entrega con ambos códigos. Si coinciden, la orden pasa a liberada.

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
- No aplicar esta migración ni la de CLS sin revisarlas.
- No calcular precios ni comisiones en el navegador.
- No poner secretos de pago, R2 ni service role en el cliente.
- No romper login, publicación ni el carrito `apex_cart`.
- No empezar la Etapa 7.

## Siguiente paso

Aplicar a mano `20261226000000_stage6_recommendations.sql` con los pasos de arriba. Después, recargar y confirmar una vista, un like y los recomendados. La Etapa 7 no empieza en este punto.
