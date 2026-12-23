# Handoff

Punto de partida para continuar APEX Marketplace. La Etapa 4 está implementada en el cliente. La migración SQL todavía no se aplicó. La Etapa 5 no empezó.

## Estado

La app es una SPA de React + Vite. Las etapas 1, 2 y 3 están cerradas.

En el proyecto real ya están aplicadas:

- `supabase/migrations/20261222000000_stage2_photo_first.sql`
- `supabase/migrations/20261223000000_stage3_discovery.sql`

La Etapa 4 agrega Pago Protegido y una orden por vendedor. La migración `supabase/migrations/20261224000000_stage4_protected_payment.sql` está escrita y no se aplicó. En el esquema real, `orders` todavía no tiene `seller_id` ni columnas `*_cents`, y no existe `quote_protected_checkout`.

No aplicar `supabase/migrations/20261218000000_prepare_cls_rls.sql` en este paso.

## Cómo aplicar la migración de la Etapa 4

Hacerlo a mano en el SQL Editor de Supabase. No pegar claves en el chat ni en el repositorio.

1. Abrir el proyecto de Supabase cuyo URL es `https://ssvhmzeqyrkbccnrmskn.supabase.co`.
2. Entrar a **SQL Editor** y pulsar **New query**.
3. Copiar completo `supabase/migrations/20261224000000_stage4_protected_payment.sql` y pegarlo solo.
4. No pegar en la misma query la migración de CLS, la de la Etapa 2 ni la de la Etapa 3.
5. Pulsar **Run**. Si aparece un error, detenerse y conservar el mensaje. Si falla `create extension pgcrypto`, no seguir con el resto a mano.
6. En una query nueva, comprobar:

```sql
select column_name
from information_schema.columns
where table_schema = 'public'
  and table_name = 'orders'
  and column_name in (
    'seller_id', 'checkout_id', 'merchandise_cents', 'buyer_fee_cents',
    'seller_fee_cents', 'buyer_total_cents', 'seller_payout_cents'
  )
order by column_name;

select public.apex_price_cents(80.00) as cents;
select public.apex_fee_cents(8000, 600) as seller_fee_cents;
select public.apex_fee_cents(8000, 500) + 50 as buyer_fee_cents;

select proname
from pg_proc
where pronamespace = 'public'::regnamespace
  and proname in (
    'quote_protected_checkout',
    'create_protected_checkout',
    'issue_delivery_codes',
    'confirm_protected_delivery'
  )
order by proname;
```

7. El resultado esperado es:
   - las 7 columnas nuevas de `orders`
   - `cents = 8000`
   - `seller_fee_cents = 480`
   - `buyer_fee_cents = 450`
   - las 4 funciones
8. Recargar la app. El cliente recuerda en memoria si las funciones de la Etapa 4 existen.
9. Con una sesión real, armar un carrito con productos de uno o más vendedores y confirmar el checkout. Debe crearse una orden por vendedor, con estado **Pago Protegido**, PIN de 6 dígitos y código QR. El navegador no debe calcular esos montos.

## Reglas de dinero

- `products.price` sigue en dólares. El checkout convierte a centavos en el servidor.
- Comisión por cada orden de vendedor: 6% al vendedor, y 5% + 50 centavos al comprador.
- El cargo fijo de $0.50 se cobra en cada orden de vendedor, porque cada orden se paga por separado.
- El navegador solo muestra los centavos que devuelve el servidor. No calcula totales ni comisiones.
- El flujo se llama Pago Protegido.

## Carrito, checkout y pedidos

- El carrito sigue en `localStorage` con la clave `apex_cart`.
- `/cart` agrupa las líneas por vendedor.
- `/checkout` cotiza y crea las órdenes con RPC. Si la migración no está aplicada, no cobra y lo indica.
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
- No empezar la Etapa 5.

## Siguiente paso

Aplicar a mano `20261224000000_stage4_protected_payment.sql` con los pasos de arriba. Después, recargar y confirmar un checkout real. La Etapa 5 no empieza en este punto.
