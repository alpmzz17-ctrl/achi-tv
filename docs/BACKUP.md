# Backup and restore

## What to back up
1. **PostgreSQL** — all application data.
2. **`ENCRYPTION_KEY`** — stream URLs and provider secrets are encrypted with it. Store it in a password
   manager or secret store, separately from database backups. Without it, encrypted sources must be re-entered.
3. **Uploaded media** — the S3 bucket (enable versioning) or the `uploads` volume for local storage.

## PostgreSQL
```bash
# backup (custom format, compressed)
pg_dump --format=custom --no-owner --file=achi_tv_$(date +%F).dump "$DATABASE_URL"
# restore into an empty database
pg_restore --no-owner --clean --if-exists --dbname="$DATABASE_URL" achi_tv_YYYY-MM-DD.dump
```
Docker Compose: `docker compose exec postgres pg_dump -U achi -Fc achi_tv > achi_tv.dump`.

Render: paid PostgreSQL plans include daily backups with point-in-time recovery (dashboard → database →
*Recovery*). The free plan has no backups — export with `pg_dump` using the *External Database URL*.

## After restoring
Run `npm run db:deploy` so the schema matches the deployed version, then check `/api/health`.
Sessions remain valid; users with Telegram enabled keep their notification settings.
