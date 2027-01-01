# Metal Tab on a server

This folder is all a server needs: `compose.yaml` runs the app image (FrankenPHP, assets built in) and a PostgreSQL 19 database. Recordings never reach the server: it keeps accounts, tabs and marks.

## Prerequisites

- Docker Engine with the Compose plugin.
- A mossyleaf accounts server (Authentik) with a `metal-tab` OIDC application whose redirect address is `https://<domain>/login/check`.
- A reverse proxy that terminates HTTPS and forwards to `APP_PORT`, with the `Host`, `X-Forwarded-For`, `X-Forwarded-Proto` and `X-Forwarded-Host` headers. Without HTTPS, browsers refuse the microphone.

## First install

```bash
cp .env.dist .env
chmod 600 .env
```

| Variable | Value |
|---|---|
| `IMAGE` / `TAG` | Image to run and its release tag |
| `APP_PORT` | Host port the app listens on |
| `APP_BIND` | `127.0.0.1` when the proxy runs on this server, `0.0.0.0` when it is on another machine |
| `TRUSTED_PROXIES` | Who may set `X-Forwarded-*`: the proxy's address or `private_ranges` |
| `DEFAULT_URI` | Public address, e.g. `https://metal-tab.example.com` |
| `APP_SECRET` | `openssl rand -hex 32` |
| `POSTGRES_PASSWORD` | `openssl rand -hex 24`, never changed after the first start |
| `OIDC_CLIENT_SECRET` | Client secret of the `metal-tab` application in mossyleaf accounts |

```bash
docker compose pull
docker compose up -d
docker compose logs -f app
```

On every start the container refuses to run when `APP_SECRET`, `OIDC_CLIENT_SECRET` or `DEFAULT_URI` is empty, waits for the database, runs pending migrations, then serves. `GET /health` answers 200 when the database answers.

## Update and roll back

A `v*` tag on main makes CI build and publish the image. Once it is green, on the server: write the tag as `TAG` in `.env`, then `docker compose pull app` and `docker compose up -d`. From a checkout, `make smoke-prod SMOKE_URL=https://<domain>` checks the result. To roll back, do the same with the previous tag. Migrations only move forward: restore a backup before rolling back across a schema change.

## Backup

```bash
docker compose exec -T database pg_dump -U app app | gzip > backup-$(date +%F).sql.gz
gunzip -c backup.sql.gz | docker compose exec -T database psql -U app app
```
