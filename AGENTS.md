# APEX Marketplace

Reglas para cualquier agente o persona que modifique este repositorio.

## Prohibiciones inviolables

- No vuelvas a introducir la demo HTML/JS: nada de páginas sueltas `*.html` de producto, ni carpetas `css/` o `js/` de la versión anterior. El único HTML de la app es `index.html`, la entrada de Vite.
- No pongas la service role key, secretos de pago ni credenciales privadas en el cliente, en el repositorio ni en logs.
- No hardcodees `VITE_SUPABASE_URL` ni `VITE_SUPABASE_ANON_KEY`. El cliente en `src/lib/supabase.js` lee solo esas variables.
- No subas `.env` ni archivos con claves. Usa `.env.example` como plantilla.
- No desactives RLS, no amplíes grants de columna y no uses `select("*")` para saltarte `src/lib/security/columns.js`.
- No permitas que el navegador escriba `profiles.role` fuera del alta controlada, ni que un usuario se asigne `admin`.
- No rompas el login, la publicación de productos ni el carrito (`apex_cart` en `localStorage`).
- No cambies el color principal `#00A86B`.
- No pongas credenciales de Cloudflare R2 en el cliente, en el repositorio ni en logs. El navegador solo puede llamar a un endpoint de firma.
- No apliques `supabase/migrations/20261218000000_prepare_cls_rls.sql`, `supabase/migrations/20261222000000_stage2_photo_first.sql`, `supabase/migrations/20261223000000_stage3_discovery.sql`, `supabase/migrations/20261224000000_stage4_protected_payment.sql`, `supabase/migrations/20261225000000_stage5_chat.sql` ni `supabase/migrations/20261226000000_stage6_recommendations.sql` sin revisar tipos y políticas contra el esquema real.
- No calcules precios, totales ni comisiones en el navegador. El dinero de checkout vive en centavos y lo calcula el servidor.
- No uses la palabra Escrow en la interfaz. El nombre del flujo es Pago Protegido.

## Seguridad

- El navegador usa únicamente la anon key pública. La autorización real vive en Supabase: RLS y privilegios por columna.
- Toda lectura nombra un alcance de `columns.js`. Toda escritura pasa por `pick()`.
- Las rutas privadas pasan por `ProtectedRoute`. El panel admin no debe convertirse en un bypass de permisos del servidor.
- Los flags `VITE_USE_VIEW_RPC` y `VITE_USE_PUBLIC_PROFILES` se activan solo después de aplicar la migración SQL preparatoria.

## Continuidad

- Conserva la estructura React + Vite que ya funciona. Limpia deuda; no reescribas flujos estables sin necesidad.
- Antes de dar por cerrado un cambio: `npx tsc --noEmit && npm run build`.
- El estado del trabajo vive en `docs/ROADMAP_TRACKER.md` y `docs/HANDOFF.md`. Actualízalos al cerrar una etapa.
