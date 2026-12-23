# Handoff

Punto de partida para continuar APEX Marketplace. La Etapa 4 está cerrada y su migración ya está aplicada. La Etapa 5 está implementada en el cliente. La migración del chat todavía no se aplicó. La Etapa 6 no empezó.

## Estado

La app es una SPA de React + Vite. Las etapas 1, 2, 3 y 4 están cerradas.

En el proyecto real ya están aplicadas:

- `supabase/migrations/20261222000000_stage2_photo_first.sql`
- `supabase/migrations/20261223000000_stage3_discovery.sql`
- `supabase/migrations/20261224000000_stage4_protected_payment.sql`

La Etapa 5 agrega el chat profesional. La migración `supabase/migrations/20261225000000_stage5_chat.sql` está escrita y no se aplicó. En el esquema real todavía no existen `conversation_reads` ni `chat_offers`.

Mientras esa migración no esté aplicada, el chat sigue enviando mensajes e imágenes. Las ofertas quedan desactivadas. La lectura usa el marcado anterior de `messages.read_at`. El canal Realtime intenta ser privado y, si el canal privado no entra, usa el canal público anterior.

No aplicar `supabase/migrations/20261218000000_prepare_cls_rls.sql` en este paso.
No aplicar de nuevo la migración de la Etapa 4.

## Cómo aplicar la migración de la Etapa 5

Hacerlo a mano en el SQL Editor de Supabase. No pegar claves en el chat ni en el repositorio.

1. Abrir el proyecto de Supabase cuyo URL es `https://ssvhmzeqyrkbccnrmskn.supabase.co`.
2. Entrar a **SQL Editor** y pulsar **New query**.
3. Copiar completo `supabase/migrations/20261225000000_stage5_chat.sql` y pegarlo solo.
4. No pegar en la misma query la migración de CLS ni las de las etapas 2, 3 o 4.
5. Pulsar **Run**. Si aparece un error, detenerse y conservar el mensaje. No activar RLS sobre `realtime.messages`: esa tabla ya lo tiene y un `ALTER TABLE` aborta el script.
6. En una query nueva, comprobar:

```sql
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in ('conversation_reads', 'chat_offers')
order by table_name;

select proname
from pg_proc
where pronamespace = 'public'::regnamespace
  and proname in (
    'mark_conversation_read',
    'create_chat_offer',
    'respond_chat_offer',
    'reject_phishing_message'
  )
order by proname;

select polname
from pg_policy
where polrelid = 'realtime.messages'::regclass
  and polname = 'conversation_private_realtime';

select tgname
from pg_trigger
where tgrelid = 'public.messages'::regclass
  and tgname = 'reject_phishing_message';
```

7. El resultado esperado es:
   - las tablas `chat_offers` y `conversation_reads`
   - las 4 funciones
   - la política `conversation_private_realtime`
   - el trigger `reject_phishing_message`
8. Recargar la app. El cliente recuerda en memoria si las tablas de la Etapa 5 existen.
9. Con dos sesiones reales, abrir un chat desde un producto. Enviar un mensaje y una imagen. Hacer una oferta, contraofertar y aceptar. Confirmar que el otro lado ve la lectura. Un enlace externo debe ser rechazado.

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
- No empezar la Etapa 6.

## Siguiente paso

Aplicar a mano `20261225000000_stage5_chat.sql` con los pasos de arriba. Después, recargar y confirmar un chat real. La Etapa 6 no empieza en este punto.
