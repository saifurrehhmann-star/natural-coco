# Connect the Vercel backend

The app now exposes its Express API through a Vercel catch-all function. Persistent records and new uploads use Supabase; local development can continue using `data/store.json` and `public/uploads`.

## Supabase setup

1. Create a Supabase project.
2. In **SQL Editor**, run [`supabase/schema.sql`](supabase/schema.sql).
3. In Supabase project settings, copy the Project URL and the server-side `service_role` key.

## Vercel environment variables

Add these under **Project Settings -> Environment Variables** for Production, then redeploy:

| Name | Value |
| --- | --- |
| `SUPABASE_URL` | Supabase Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase `service_role` key; server side only |
| `ADMIN_EMAIL` | `admin@naturacoco.pk` (or the admin email you want) |
| `ADMIN_INITIAL_PASSWORD` | A strong password with at least 14 characters |
| `ADMIN_TOKEN_SECRET` | A random secret of at least 32 characters |

Keep `SUPABASE_SERVICE_ROLE_KEY` out of `VITE_*` variables and out of source control. The first API request initializes Supabase from the repository's current `data/store.json`, replaces the bundled development admin with the configured admin password, and then reads/writes the persistent store. New uploaded images go into the public `natura-uploads` bucket.

If Vercel reports `/api/...` as not found after redeploy, confirm the Vercel project's **Root Directory** is the folder containing this `package.json`, `api/`, and `server.ts`.
