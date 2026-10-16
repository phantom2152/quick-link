# quick-link

Transload service to get fast URLs from slow ones :)

Paste a slow download URL, get a link on your own domain that streams the file through Cloudflare's edge. Works with `wget`, `curl`, `aria2c` and browsers, and supports resume (`Range` requests).

> **Personal project.** I built this for my own use. It's single-user, protected by one shared password, and not meant to be a polished or supported product. Feel free to look around or fork it, but expect rough edges.

## Stack

- **Backend:** [Hono](https://hono.dev) on Cloudflare Workers
- **Database:** [Turso](https://turso.tech) (libSQL)
- **Frontend:** React + Tailwind v4, bundled with Bun, served as Workers static assets

## Environment variables

| Name | What it is |
| --- | --- |
| `TURSO_DATABASE_URL` | libSQL URL of your Turso database |
| `TURSO_AUTH_TOKEN` | Auth token for that database |
| `APP_PASSWORD` | The password you log in with |
| `AUTH_SECRET` | Long random string used to sign session tokens |

Generate a secret with `openssl rand -base64 32`.

The login rate limiter (`LOGIN_LIMITER`) is a binding defined in `wrangler.toml`, so there's nothing to set for it.

**Local dev:** put the four values in a `.dev.vars` file (git-ignored):

```
TURSO_DATABASE_URL=libsql://your-db.turso.io
TURSO_AUTH_TOKEN=...
APP_PASSWORD=...
AUTH_SECRET=...
```

**Production:** set each one as a secret:

```
bunx wrangler secret put TURSO_DATABASE_URL
bunx wrangler secret put TURSO_AUTH_TOKEN
bunx wrangler secret put APP_PASSWORD
bunx wrangler secret put AUTH_SECRET
```

The `urls` table is created automatically on the first API request.

## Run it

```
bun install
bun run dev        # builds the frontend, then starts wrangler dev
bun run dev:web    # optional, second terminal: rebuild the frontend on changes
```

## Deploy

```
bun run deploy     # builds the frontend, then wrangler deploy
```

If you deploy through Cloudflare's Git integration instead, use `bun run build` as the build command and `bunx wrangler deploy` as the deploy command. The frontend is built into `public/`, which is not committed.

## Layout

```
src/    Worker: routes, auth, db helpers
web/    React frontend (built into public/ by build.ts)
```

## API

All `/api/*` routes need a valid session cookie except login and logout.

| Route | Purpose |
| --- | --- |
| `POST /api/login` | Log in with `{ "password": "..." }` |
| `POST /api/logout` | Clear the session |
| `GET /api/me` | 200 if logged in, 401 if not |
| `POST /api/create` | Create a link from `{ "url": "..." }` |
| `GET /api/urls?q=&page=&limit=` | List links, with optional filter |
| `POST /api/urls/delete` | Delete links with `{ "ids": [...] }` (max 100) |
| `GET /api/info/:id` | Info for one link |
| `GET /download/:id/:filename?` | Public. Streams the original file |

## Good to know

- `/download/...` links are public. Anyone with the link can download through your Worker. IDs are random 10-character strings.
- Sessions last 30 days. Changing `AUTH_SECRET` logs everyone out.