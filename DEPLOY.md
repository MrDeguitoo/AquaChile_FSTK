# Fly.io Deployment Guide - AquaChile FSTK

## Prerequisites

1. **flyctl** installed: `curl -L https://fly.io/install.sh | sh`
2. **Docker** installed and running
3. **Fly.io account** with billing set up (required for Postgres)
4. **PostgreSQL database** (Fly Postgres, Neon, or Supabase)

---

## Database Setup

### Option A: Fly Postgres (Recommended - same network, low latency)

```bash
# Create Postgres cluster
fly postgres create --name aquachile-db --region scl --vm-size shared-cpu-1x --volume-size 3

# Get connection string (outputs DATABASE_URL)
fly postgres connect -a aquachile-db
# Or: fly postgres attach aquachile-db --app aquachile-fstk
```

**Connection string format:**
```
postgresql://user:password@aquachile-db.internal:5432/database?sslmode=disable
```

### Option B: Neon (Serverless, generous free tier)

1. Create project at [neon.tech](https://neon.tech)
2. Copy connection string (use **pooled** endpoint):
```
postgresql://user:pass@ep-xxx.us-east-1.aws.neon.tech/db?sslmode=require
```

### Option C: Supabase

1. Create project at [supabase.com](https://supabase.com)
2. Use **PgBouncer** connection string (port 6543):
```
postgresql://user:pass@pooler.supabase.com:6543/postgres?pgbouncer=true
```

---

## Environment Variables

### Required (set in Fly.io Dashboard or `fly secrets set`)

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string (see above) | `postgresql://...` |
| `JWT_SECRET` | Access token secret (32+ chars) | `openssl rand -base64 32` |
| `JWT_REFRESH_SECRET` | Refresh token secret (32+ chars) | `openssl rand -base64 32` |
| `FRONTEND_URL` | Production frontend URL | `https://aquachile-fstk.fly.dev` |
| `RESEND_API_KEY` | Resend API key for emails | `re_xxx` |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID | `xxx.apps.googleusercontent.com` |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret | `xxx` |
| `GOOGLE_REDIRECT_URI` | OAuth callback URL | `https://aquachile-fstk.fly.dev/api/google/callback` |
| `GEMINI_API_KEY` | Google AI Studio API key | `xxx` |

### Optional (have defaults)

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `8080` | HTTP port (Fly.io uses 8080) |
| `NODE_ENV` | `production` | Environment mode |
| `DB_SSL_REJECT_UNAUTHORIZED` | `false` | SSL verification for DB |
| `UPLOAD_DIR` | `/app/server/uploads` | CV upload directory |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | - | For Drive service account |
| `GOOGLE_PRIVATE_KEY` | - | For Drive service account |
| `GOOGLE_DRIVE_FOLDER_ID` | - | Drive folder for CVs |

### Set secrets via CLI:

```bash
# One by one
fly secrets set JWT_SECRET="$(openssl rand -base64 32)"
fly secrets set DATABASE_URL="postgresql://..."

# Or batch from .env.production file
fly secrets import < .env.production
```

---

## Persistent Volume for Uploads

The app stores CV uploads locally. Fly.io provides persistent volumes:

```bash
# Create 1GB volume in Santiago region
fly volumes create uploads --region scl --size 1 --app aquachile-fstk

# Mount is configured in fly.toml [mounts] section
```

**Alternative: Use S3-compatible storage (Supabase Storage, AWS S3, Cloudflare R2)**
- Update `saveCVFile` in `server/src/app.js` to upload to S3
- Remove `[mounts]` from fly.toml

---

## Deploy Steps

### 1. Initialize Fly.io app (first time only)

```bash
cd /path/to/AquaChile_FSTK
fly launch --name aquachile-fstk --region scl --no-deploy
# Creates fly.toml (already done), .dockerignore
```

### 2. Set secrets

```bash
fly secrets set JWT_SECRET="$(openssl rand -base64 32)"
fly secrets set JWT_REFRESH_SECRET="$(openssl rand -base64 32)"
fly secrets set DATABASE_URL="postgresql://..."
fly secrets set FRONTEND_URL="https://aquachile-fstk.fly.dev"
fly secrets set RESEND_API_KEY="re_xxx"
fly secrets set GOOGLE_CLIENT_ID="xxx"
fly secrets set GOOGLE_CLIENT_SECRET="xxx"
fly secrets set GOOGLE_REDIRECT_URI="https://aquachile-fstk.fly.dev/api/google/callback"
fly secrets set GEMINI_API_KEY="xxx"
```

### 3. Create volume for uploads

```bash
fly volumes create uploads --region scl --size 1 --app aquachile-fstk
```

### 4. Deploy

```bash
fly deploy --app aquachile-fstk
```

### 5. Run database migrations

```bash
# Option A: SSH into running machine
fly ssh console --app aquachile-fstk
# Inside container:
cd /app/server && node scripts/migrate.js

# Option B: Run one-off machine
fly machine run --app aquachile-fstk --image $(fly releases --app aquachile-fstk --json | jq -r '.[0].image') --standby --metadata fly_cast=disable --env NODE_ENV=production --entrypoint "node server/scripts/migrate.js"
```

### 6. Verify deployment

```bash
fly status --app aquachile-fstk
fly logs --app aquachile-fstk
curl https://aquachile-fstk.fly.dev/api/health
```

---

## Google Cloud Console Updates

Update **Authorized redirect URIs** in Google Cloud Console:
- Add: `https://aquachile-fstk.fly.dev/api/google/callback`
- Remove old localhost URIs

---

## Scaling & Monitoring

### Auto-scaling (configured in fly.toml)
- `auto_stop_machines = true` - stops when idle
- `auto_start_machines = true` - starts on request
- `min_machines_running = 0` - scale to zero

### Manual scaling

```bash
# Scale to 2 machines
fly scale count 2 --app aquachile-fstk

# Scale memory/CPU
fly scale vm shared-cpu-1x --memory 512mb --app aquachile-fstk
```

### Health checks

Built-in at `/api/health` - Fly.io uses this for:
- Readiness probes
- Auto-healing (restarts unhealthy machines)

### Monitoring

```bash
# Real-time logs
fly logs --app aquachile-fstk

# Metrics dashboard
fly dashboard --app aquachile-fstk
# Opens: https://fly.io/apps/aquachile-fstk/metrics
```

---

## Troubleshooting

### Build fails

```bash
# Check build logs
fly deploy --app aquachile-fstk --build-only
# Or build locally:
docker build -t aquachile-fstk .
docker run -p 8080:8080 --env-file .env aquachile-fstk
```

### Database connection fails

1. Verify `DATABASE_URL` secret is set: `fly secrets list`
2. Check SSL mode: Neon requires `sslmode=require`, Fly Postgres uses `sslmode=disable`
3. Test from container: `fly ssh console` then `psql $DATABASE_URL`

### Uploads not persisting

1. Verify volume is created: `fly volumes list --app aquachile-fstk`
2. Check mount in fly.toml `[mounts]` section
3. Verify directory exists: `fly ssh console` then `ls -la /app/server/uploads`

### Google OAuth "redirect_uri_mismatch"

1. Verify `GOOGLE_REDIRECT_URI` secret matches Google Cloud Console exactly
2. Check `FRONTEND_URL` for CORS
3. Ensure HTTPS (Fly.io provides automatic HTTPS)

### Out of memory (OOM)

```bash
# Increase memory
fly scale vm shared-cpu-1x --memory 512mb --app aquachile-fstk
# Or use larger VM
fly scale vm shared-cpu-2x --memory 1gb --app aquachile-fstk
```

---

## Cost Estimation (Monthly, USD)

| Resource | Config | Est. Cost |
|----------|--------|-----------|
| **App VM** | shared-cpu-1x, 256MB, auto-stop | $0-5 (scales to 0 when idle) |
| **App VM** | shared-cpu-1x, 256MB, always on (1 machine) | ~$3-5 |
| **Postgres** | shared-cpu-1x, 256MB, 3GB storage | ~$5-10 |
| **Volume** | 1GB uploads | ~$0.15 |
| **Bandwidth** | 100GB out | ~$2 |
| **Total (dev)** | Auto-stop, low traffic | **$5-15/mo** |
| **Total (prod)** | 1-2 machines always on | **$15-30/mo** |

*Fly.io free tier: $5/mo credit (covers small apps)*

---

## Key Differences from Vercel

| Aspect | Vercel | Fly.io |
|--------|--------|--------|
| **Runtime** | Serverless (30s timeout) | Container (no timeout) |
| **File uploads** | Must use S3/Supabase | Local volume works |
| **DB connections** | Pooler required | Direct or pooled |
| **WebSockets** | No | Yes |
| **Cost** | Free tier generous | $5-30/mo |
| **Config** | `vercel.json` | `Dockerfile` + `fly.toml` |
| **Scaling** | Automatic per-function | Per-VM auto-stop/start |

---

## Rollback

```bash
fly releases --app aquachile-fstk
fly rollback --app aquachile-fstk <release-version>
```

---

## Useful Commands

```bash
# Open SSH to running machine
fly ssh console --app aquachile-fstk

# Run one-off command
fly ssh console --app aquachile-fstk -C "node server/scripts/migrate.js"

# View secrets (values hidden)
fly secrets list --app aquachile-fstk

# Update secret
fly secrets set JWT_SECRET="new-value"

# Delete app (careful!)
fly apps destroy aquachile-fstk
```

---

## Migration from Vercel

If migrating from Vercel:

1. **Remove Vercel-specific code** in `server/src/app.js`:
   - Remove `process.env.VERCEL` checks
   - Remove `useTempFiles: isVercel`
   - Simplify `UPLOAD_DIR` to `/app/server/uploads`
   - Remove `getCookieDomain()` - use `undefined` for production

2. **Update Google OAuth redirect URI** to Fly.io domain

3. **Test locally with Docker**:
   ```bash
   docker build -t aquachile-fstk .
   docker run -p 8080:8080 --env-file .env aquachile-fstk
   ```

4. **Deploy to Fly.io** following steps above