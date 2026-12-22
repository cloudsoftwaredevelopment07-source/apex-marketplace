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

## Etapa 2 — Continuación modular

Estado: pendiente. No empezar reescribiendo la Etapa 1.

Trabajo abierto que la Etapa 1 dejó preparado:

- [ ] Configurar `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en Vercel (Production y Preview). Sin ellas la app no arranca.
- [ ] Revisar y aplicar `supabase/migrations/20261218000000_prepare_cls_rls.sql` contra el esquema real.
- [ ] Después de esa migración, activar `VITE_USE_VIEW_RPC` y `VITE_USE_PUBLIC_PROFILES`.
- [ ] Restringir el panel admin en servidor cuando RLS esté activo. Hoy un usuario autenticado puede abrir `/admin`, igual que en la demo.
- [ ] Seguir modularizando por dominio (auth, catálogo, publicación, carrito, pedidos, chat) sin romper los flujos de la Etapa 1.
