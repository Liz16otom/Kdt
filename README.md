# KDT POS v2 Electron

Proyecto combinado:

- Base Electron/Nextron tomada de `kdt-pos-v2-nuevo-main`.
- Frontend de venta e inventario tomado de `Kdt-pos-v2-inicio-inventario-v2`.
- Conexion Supabase desde el renderer con `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## Ejecutar

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Supabase

Configura las variables en `renderer/.env.local`.

> Importante: este proyecto arranca Next usando la carpeta `renderer`, por eso el archivo debe estar dentro de `renderer` y no solo en la raiz del proyecto.

```bash
NEXT_PUBLIC_SUPABASE_URL=tu_url_de_supabase_aqui
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu_clave_anon_de_supabase_aqui
```

La app intenta leer y guardar en las tablas `products` y `departments`. Si las variables o tablas no existen, sigue funcionando en modo local con datos de ejemplo.

Si necesitas crear las tablas desde cero, usa `supabase/schema.sql`.
