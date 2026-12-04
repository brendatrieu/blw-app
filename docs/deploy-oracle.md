# Deploying to Oracle Cloud (Always Free)

This is the runbook for running blw-app on an Oracle Cloud "Always Free" Ampere A1
VM: app + Postgres in Docker Compose behind Caddy, for $0/mo plus the cost of a
domain name (or $0 during beta on DuckDNS).

## 1. Provision the VM

1. Sign up for an Oracle Cloud account. A credit card is required for identity
   verification but is never charged for Always Free resources.
2. Pick your home region carefully at signup — Always Free capacity is
   region-bound and you can't move it later. If your preferred region shows
   "Out of capacity" for Ampere A1 shapes, that's common; keep retrying
   (a few minutes to a few days depending on region/time of day) rather than
   switching regions, since switching forfeits your Always Free allotment in
   the original region.
3. Create a Compute instance:
   - Shape: **VM.Standard.A1.Flex** (Ampere, arm64). 2 OCPU / 12 GB RAM is
     plenty; the Always Free tier covers up to 4 OCPU / 24 GB total across
     your A1 instances if you want more headroom.
   - Image: **Ubuntu 24.04 (aarch64)**.
   - Add your SSH public key during creation (or upload one after).
   - Boot volume: the default (50 GB) is fine; Always Free covers up to
     200 GB total across your block volumes.
4. Note the instance's public IP — you'll point DNS at it and use it for the
   `VM_HOST` GitHub secret below.

## 2. Open the firewall — twice

Oracle's Ubuntu images ship with **both** a cloud-level firewall (the VCN
security list) **and** a restrictive host-level `iptables`/netfilter
configuration. Caddy being unreachable from the internet after you've
"opened" only one of these is the classic gotcha here — you need both.

### 2a. VCN security list (cloud firewall)

In the OCI console: **Networking → Virtual Cloud Networks →** (your VCN) **→
Security Lists →** (the list attached to your instance's subnet) **→ Add
Ingress Rules**. Add two rules, both with source CIDR `0.0.0.0/0`:

| Protocol | Destination port |
|---|---|
| TCP | 80 |
| TCP | 443 |

### 2b. Instance OS firewall (iptables)

SSH into the VM (`ssh ubuntu@<VM_HOST>`) and open the same ports at the OS
level:

```bash
sudo iptables -I INPUT -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT -p tcp --dport 443 -j ACCEPT
```

Ubuntu 24.04 on Oracle images persists iptables rules via
`netfilter-persistent`. Save the rules so they survive a reboot:

```bash
sudo apt-get update
sudo apt-get install -y iptables-persistent
sudo netfilter-persistent save
```

Verify from your own machine once both are done: `curl -I http://<VM_HOST>`
should get a response (even a 404/502 before the app is deployed means the
port is reachable — a hang or connection refused means one of the two
firewalls above still needs fixing).

## 3. Install Docker Engine

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl gnupg
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Optional: run docker without sudo
sudo usermod -aG docker "$USER"
newgrp docker
```

The Docker apt repo publishes `arm64` packages, so this installs the native
arm64 build of Docker Engine — no emulation needed on the VM itself (emulation
only happens in CI, cross-building the image for arm64 from an x86 runner).

Confirm with `docker compose version` (the Compose v2 plugin, invoked as
`docker compose`, not the old standalone `docker-compose`).

## 4. Point DNS at the VM

**Option A — real domain.** Add an `A` record for your domain (or a
subdomain, e.g. `app.example.com`) pointing at the VM's public IP.

**Option B — DuckDNS (free, good for beta).** Create a free subdomain at
[duckdns.org](https://www.duckdns.org) (e.g. `blw-app.duckdns.org`) pointed
at the VM's IP. Caddy's automatic HTTPS works the same either way — it just
needs a resolvable hostname with port 80 reachable for the ACME HTTP-01
challenge. Swap in a real domain later by changing `DOMAIN` in `.env` and
restarting Caddy; no code changes needed.

## 5. Set up `/opt/blw`

On the VM:

```bash
sudo mkdir -p /opt/blw
sudo chown "$USER":"$USER" /opt/blw
cd /opt/blw
```

Copy `docker-compose.yml` and `Caddyfile` from the repo onto the VM (`scp`
from your machine, or `curl` the raw GitHub URLs — this directory is **not**
a git checkout on the VM; it's just the two files plus `.env`):

```bash
scp docker-compose.yml Caddyfile ubuntu@<VM_HOST>:/opt/blw/
```

Then create `/opt/blw/.env` on the VM (this file is never committed —
`.gitignore` at the repo root already excludes `.env*`). Every variable the
stack reads:

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | `postgres://<POSTGRES_USER>:<POSTGRES_PASSWORD>@db:5432/<POSTGRES_DB>` — must use the same three values as the `POSTGRES_*` vars below, and the `db` hostname (the Compose service name), not the VM's IP. |
| `POSTGRES_USER` | yes | Used by the `db` service to initialize Postgres. |
| `POSTGRES_PASSWORD` | yes | Generate with `openssl rand -base64 24 \| tr '+/' '-_'` — the URL-safe alphabet matters, because this value is pasted into `DATABASE_URL` and a raw-base64 `/` or `+` breaks URL parsing intermittently. |
| `POSTGRES_DB` | yes | Database name, e.g. `blw`. |
| `DOMAIN` | yes | The hostname from step 4, e.g. `app.example.com` or `blw-app.duckdns.org`. Caddy reads this to request/renew its TLS cert. |
| `BETTER_AUTH_SECRET` | yes | Generate with `openssl rand -base64 32`. |
| `BETTER_AUTH_URL` | yes | The public origin, e.g. `https://app.example.com`. |
| `GOOGLE_CLIENT_ID` | optional | Only needed to enable "Sign in with Google". |
| `GOOGLE_CLIENT_SECRET` | optional | Pairs with the above. |
| `RESEND_API_KEY` | optional | Turns on email (password reset, sign-up confirmation) through Resend, once `littlemeals.org` is verified there. Without it the app runs, mail is dropped (logged by subject only), and "Forgot password?" stays hidden (`/api/auth-config` reports `emailEnabled: false`); the admin page's Password help links work either way. |
| `EMAIL_FROM` | with `RESEND_API_KEY` | The sender, on the verified domain: `Little Meals <no-reply@littlemeals.org>`. Unset, it falls back to Resend's test sender, which only reaches the Resend account's own inbox, so "Forgot password?" stays hidden (any `@resend.dev` sender counts as unset). |
| `KEY_ENCRYPTION_SECRET` | yes | Encrypts each user's own Anthropic API key at rest (AES-256-GCM). Generate with `openssl rand -base64 32` and never rotate it without a migration plan — rotating it without re-encrypting existing rows locks users out of their saved key. |
| `USAGE_RATE_LIMIT_MAX` | optional | Requests per hour per caller for `POST /api/usage` (keyed by user when signed in, by IP when not). Default 120; an ordinary session sends far fewer. |
| `USAGE_RETENTION_DAYS` | optional | How long anonymous usage events are kept. Default 180. The purge runs on boot and daily, cutting on the server's own `received_at`. |
| `ADMIN_EMAILS` | optional | Comma-separated emails that get the metrics dashboard without a database write — how the owner gets in on a fresh deployment, and how access is revoked by editing a file. Matched case-insensitively. Everyone else gets a plain 404 from every `/api/admin/*` route (see docs/analytics.md). |

`APP_VERSION` is deliberately **not** in `.env`: the image bakes it in from the
deploy's commit SHA (`ARG GITHUB_SHA` in the Dockerfile's runner stage, the
same build-arg the client's `__APP_VERSION__` uses, truncated to 12 characters
by `config.ts`). That is how the server writes one `deploys` row per build, so
the dashboard can mark "this change shipped here". An image built by hand
without the build-arg simply writes no marker.

Example:

```bash
cat > /opt/blw/.env <<'EOF'
POSTGRES_USER=blw
POSTGRES_PASSWORD=change-me-generate-a-real-one
POSTGRES_DB=blw
DATABASE_URL=postgres://blw:change-me-generate-a-real-one@db:5432/blw
DOMAIN=app.example.com
BETTER_AUTH_SECRET=change-me-generate-a-real-one
BETTER_AUTH_URL=https://app.example.com
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
RESEND_API_KEY=
EMAIL_FROM=Little Meals <no-reply@littlemeals.org>
KEY_ENCRYPTION_SECRET=change-me-generate-a-real-one
EOF
chmod 600 /opt/blw/.env
```

Bring the stack up:

```bash
cd /opt/blw
docker compose up -d --wait
docker compose logs -f app   # first boot runs migrations + seeds; watch it succeed
```

Once `docker compose ps` shows `app`, `db`, and `caddy` all healthy, visit
`https://<DOMAIN>` — Caddy issues its certificate on first request.

## 6. Wire up GitHub Actions deploys

`deploy.yml` builds and pushes an arm64 image on every push to `main`, then
SSHes in and redeploys — but only once you opt in.

**Repository variable** (Settings → Secrets and variables → Actions →
Variables tab):

- `DEPLOY_ENABLED` = `true` — the deploy job is a no-op until this is set,
  so CI can run safely on this repo long before the VM exists.

**Repository secrets** (same page, Secrets tab):

- `VM_HOST` — the VM's public IP or DNS name.
- `VM_USER` — `ubuntu` on the stock Oracle image.
- `VM_SSH_KEY` — the **private** half of a keypair whose public half is
  authorized on the VM (either the key you provisioned the instance with, or
  a dedicated deploy key added to `~/.ssh/authorized_keys` for `VM_USER`).
  Paste the raw PEM contents, not a path.

No registry secret is needed — the workflow pushes to GHCR using the
repo-scoped `GITHUB_TOKEN`, and a public repo gets unlimited free GHCR
storage/bandwidth.

The first deploy still needs step 5 done manually once (the workflow only
runs `docker compose pull app caddy && docker compose up -d --wait` — it assumes
`/opt/blw/docker-compose.yml`, `Caddyfile`, and `.env` already exist).

## 7. Backups

Idle Oracle Always Free accounts can be reclaimed after a period of
inactivity, so offsite backups aren't optional here.

**Nightly dump, kept on-box:**

```bash
sudo mkdir -p /opt/blw/backups
cat > /opt/blw/backup.sh <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
cd /opt/blw
set -a; source .env; set +a
STAMP=$(date +%Y%m%d-%H%M%S)
docker compose exec -T db pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" \
  | gzip > "/opt/blw/backups/blw-$STAMP.sql.gz"
find /opt/blw/backups -name '*.sql.gz' -mtime +14 -delete
EOF
chmod +x /opt/blw/backup.sh
```

Add to root's crontab (`sudo crontab -e`):

```
0 3 * * * /opt/blw/backup.sh >> /var/log/blw-backup.log 2>&1
```

> **What runs today (since 2026-11):** the nightly job is `/etc/cron.d/littlemeals-backup` at **08:15 UTC**, encrypted and copied offsite, not this root crontab line. The steps above are the original setup.

**Weekly offsite copy** — install [rclone](https://rclone.org/) and
configure a remote for Backblaze B2 or Cloudflare R2 (both have a free tier
well above what nightly Postgres dumps of this app need):

```bash
curl https://rclone.org/install.sh | sudo bash
rclone config   # create a remote named "blw-offsite" pointing at your B2/R2 bucket
```

Weekly sync via cron:

```
0 4 * * 0 rclone sync /opt/blw/backups blw-offsite:blw-app-backups >> /var/log/blw-rclone.log 2>&1
```

### Restore procedure

```bash
cd /opt/blw
# Fetch the dump if it's not already on-box:
rclone copy blw-offsite:blw-app-backups/blw-<STAMP>.sql.gz /opt/blw/backups/

docker compose stop app
gunzip -c /opt/blw/backups/blw-<STAMP>.sql.gz | docker compose exec -T db psql -U "$POSTGRES_USER" "$POSTGRES_DB"
docker compose start app
```

For a full disaster recovery (new VM from scratch): repeat steps 1–5 above,
restore the `.env` file from wherever you keep it outside the VM (a password
manager — it's never in git), then run the restore procedure before
`docker compose up -d --wait` starts serving traffic.

## Failed start and rollback

The container's start command is `node dist/db/migrate.js && tsx db/seeds/index.ts && node dist/index.js`
(Dockerfile). If a migration fails there:

1. `migrate.js` logs "Migration failed:" and exits 1, so the app never starts.
2. If a MIGRATION fails, the database is untouched: drizzle runs every pending
   migration in one transaction, which rolls back. The boot heals
   `healMealRecipes` and `healMealItems` (0024) run after that, each in its
   own transaction: if one fails, the migrations are already committed and
   only that heal rolls back. Pinning the previous image is still safe then,
   because those migrations only add tables and columns (and the next boot of
   the new image runs the heals again).
3. `restart: unless-stopped` restarts it into the same failure (a crash loop),
   `docker compose up -d --wait` fails, and the Deploy job turns red.
4. **The site is down** (Caddy answers 502). `up -d` has already replaced the
   old container. "Production keeps the previous release" is true only when
   the image BUILD fails (typecheck), never when the start fails.

Take a backup before any deploy that adds a migration (`/opt/blw/backup.sh`,
section 7) and copy it off the VM.

Recovery: push a fix or a revert, or pin the previous image on the VM (every
image is also tagged with its commit sha):

```bash
cd /opt/blw
docker pull ghcr.io/brendatrieu/blw-app:<prev-sha>
docker tag ghcr.io/brendatrieu/blw-app:<prev-sha> ghcr.io/brendatrieu/blw-app:latest
docker compose up -d --wait
```

Do not re-run the failed Deploy job afterwards: it pulls the bad `latest` again.

Rollback limit for 0020/0021 (several recipes per meal): rolling back to the
image before 0020 is safe while the installed app still sends one recipe per
meal (the boot heal folds back what the older image wrote). Once the app that
sends `recipeIds` ships, never roll back past the first image with 0020.

Rollback limit for 0024 (plate items, ledger 901): rolling back to the 0023
image is safe until the client that sends `items` ships; the boot heal
rebuilds the items of every meal an older image wrote. Once that client ships,
never roll back past the first 0024 image: an older server answers 400 to
every meal create, silently drops an `items` edit sent with other fields, and
400s analytics batches carrying the new values. Once the planning client
ships, never roll back past the planning server image either (the plan
endpoints would 404). Take the backup before each of those deploys.

### Plate migration dry run (0024)

The 0024 push waits for this run on a restored production backup: 0 mismatches
and drift 0. It runs on a machine the owner controls (the server, or the owner's
own laptop with the backup kept outside the repo); the script prints only counts
and pass/fail.

1. Bring the commit over as a `git bundle` (never a push to `main`). Needs
   Docker, Node 24 and pnpm; in the checkout, `pnpm install` and
   `pnpm --filter @blw/shared build`.
2. Restore the newest dump into a throwaway Postgres (production's image and
   user, so the dump's `OWNER TO blw` lines apply; port 55432 avoids the dev
   ports), and check it is one migration behind:

   ```bash
   docker run -d --name blw-dry -e POSTGRES_USER=blw -e POSTGRES_DB=blw -e POSTGRES_PASSWORD=dry -p 127.0.0.1:55432:5432 postgres:17-alpine
   until docker exec blw-dry pg_isready -h 127.0.0.1 -U blw; do sleep 1; done   # TCP: up only after init
   gunzip -c blw-<STAMP>.sql.gz | docker exec -i blw-dry psql -v ON_ERROR_STOP=1 -U blw blw
   docker exec blw-dry psql -U blw blw -tc 'SELECT count(*) FROM drizzle.__drizzle_migrations'   # 24 = at 0023
   docker exec blw-dry psql -U blw blw -c 'ANALYZE'   # what autovacuum would do a minute later
   ```
3. From `server/`, with `DATABASE_URL=postgres://blw:dry@127.0.0.1:55432/blw`
   (the script refuses any host but this machine):

   ```bash
   pnpm exec tsx scripts/plate-dry-run.ts record before.json
   pnpm exec tsx scripts/plate-dry-run.ts migrate     # boot 1, timed
   pnpm exec tsx scripts/plate-dry-run.ts migrate     # boot 2, timed
   pnpm exec tsx scripts/plate-dry-run.ts record after.json
   pnpm exec tsx scripts/plate-dry-run.ts compare before.json after.json
   pnpm exec tsx db/seeds/index.ts                    # the container seeds on start too
   ```
4. Paste the printed lines (they hold no names, foods or ids) to whoever runs
   the deploy, then `docker rm -f -v blw-dry` (`-v` also drops the data
   volume, so no copy of the data stays in Docker) and delete `before.json` and
   `after.json`, which do hold them.

## Uptime monitoring

The container healthcheck polls `GET /api/health`, which is deliberately cheap
— it answers `{"status":"ok"}` without touching Postgres, so a database blip
cannot get a recoverable container killed.

For an external pinger (UptimeRobot or Better Stack, free tier, 5-minute
interval) point it at `https://<DOMAIN>/api/health?deep=1` instead. That form
runs a `SELECT 1` and answers `{"status":"ok","database":"ok"}`, or **503**
with `{"status":"error","database":"error"}` when the app is still answering in
front of a dead database — which is exactly the failure a shallow check would
report as healthy.

Every response also carries an `x-request-id` header, and any 5xx answers
`{"error":"internal_error","requestId":"…"}` with that same id. A user who
reports a problem can read the id off the screen; it leads straight to the
logged stack (`docker compose logs app | grep <id>`), without the app ever
putting an error message into an analytics event.

## Security headers

The app sets its own security headers via `@fastify/helmet` (locked-down
CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) —
see `server/src/plugins/security.ts`. HSTS is deliberately left out of that
config: Caddy already sends `Strict-Transport-Security` for the domain once
TLS is up, and a second copy from the app would just be a duplicate header
with its own maxAge to keep in sync. If you ever move behind a different
edge proxy that doesn't set HSTS, add it there rather than re-enabling
helmet's copy.

## Client addresses and rate limits

Every request reaches the app from Caddy, so the app's socket address is
Caddy's for every user. Caddy puts the client it saw in `X-Forwarded-For`,
and by default it drops whatever `X-Forwarded-For` a client sent (it has no
`trusted_proxies`). The app trusts exactly that one hop, and only when the
socket peer is on a private network (the compose network); a direct client
(dev, tests, the loopback healthcheck) is keyed by its own address whatever
it sends. See `trustCaddyHop` in `server/src/plugins/rate-limit.ts`.

- Per client, per minute: `GLOBAL_RATE_LIMIT_MAX` (default 300) for the
  whole API, including `/api/auth/get-session` and `/api/auth/sign-out`;
  `AUTH_RATE_LIMIT_MAX` (default 10) shared across every other
  `/api/auth/*` endpoint (sign-in, sign-up, password reset, change and
  verify password). IPv6 clients count per /64. Both are optional `.env`
  overrides; nothing needs setting.
- Never publish the app's port 3000. Anything that reaches it from a private
  address is believed about who the client is.
- If something is ever put in front of Caddy (a CDN or load balancer), the
  app sees that thing as the client. Revisit `trustCaddyHop` then.
- To check on the VM: `docker compose logs app | grep remoteAddress` shows
  your phone's public address, not a `172.x` container address.

## Security maintenance (set up 2026-12-03)

- **OS updates:** `unattended-upgrades` installs security updates only
  (`/etc/apt/apt.conf.d/52unattended-upgrades-local`). The same file sets
  `Automatic-Reboot "true"` at `Automatic-Reboot-Time "08:00"`: the VM stays
  on UTC, so that is 3 AM Eastern in winter (4 AM in summer), about a minute
  offline, and only when an update needs a restart. The containers come back
  on boot (`restart: unless-stopped`). The nightly backup at 08:15 UTC runs
  after it. Keep the VM on UTC: the backup's cron time is in UTC too.
- **Caddy:** each deploy pulls `caddy:2-alpine` along with the app, so Caddy
  updates ride with the next push (a few seconds offline when it changes).
  Between deploys: `docker compose pull caddy && docker compose up -d --no-deps caddy`.
- **Postgres** (`postgres:17-alpine`) is not pulled by deploys: a minor update
  restarts the database, so do it deliberately (backup first).
- **rpcbind** (port 111, NFS only) is masked; nothing here uses NFS.
- **Docker Engine** comes from Docker's own apt repository, which these
  security-only upgrades do not cover: update it deliberately (it restarts
  every container).
- **If a new Caddy breaks the Caddyfile** at deploy time, pin the last good
  version in `docker-compose.yml` (e.g. `caddy:2.11.9-alpine`) and push, or
  on the VM edit the image tag and run `docker compose up -d --no-deps caddy`.
- Automatic restarts happen at 08:00 UTC; a deploy pushed in the minutes
  around then can be cut off or refused (logins are closed from 07:55). Re-run
  it from GitHub Actions if so.

## Known follow-up

`server/package.json`'s `db:migrate`/`db:seed` scripts run through `tsx`
directly against TypeScript source (the seed script lives outside the
compiled `src/` tree). The image installs the matching `tsx` version
globally so this works without carrying the rest of the devDependencies —
see the comment in `Dockerfile`. Moving `tsx` into `server/package.json`'s
`dependencies` would let the image drop that global install; harmless
either way, just flagging it as a small cleanup for whoever owns that file
next.
