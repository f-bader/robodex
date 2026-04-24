# Robodex

A personal CRM (Contact Relationship Manager) for keeping track of your network. Built with Express.js, React, SQLite, and WebAuthn passkey authentication.

## Features

- Contact management with tags, attributes, notes, photos, and recycle bin restore
- Event tracking with contact linking and bulk import
- Interactive network explorer for contacts, tags, events, and companies with zoom, drag-and-drop, and expandable graph workspace
- Deep links from contact details into the network graph, including company-based exploration
- WhereMyMVPs.at conference search, preview, and import integration
- Full-text search across contacts, tags, attributes, and notes
- AI-powered summaries and contact suggestions via OpenAI, Anthropic, or Ollama
- WebAuthn passkey authentication with recovery phrase fallback
- Session and passkey management
- Dark mode with system preference detection
- Mobile-friendly with bottom navigation
- Email notifications for reconnect reminders and birthdays
- Database backup, restore, and upload
- Import contacts from CSV

## Demo

![A video of the core features of robodex](docs/screenshots/robodex.gif)

## Tech Stack

- **Backend:** Node.js, Express, TypeScript, SQLite (better-sqlite3)
- **Frontend:** React 19, TypeScript, TailwindCSS v4, React Query, Recharts
- **Auth:** WebAuthn passkeys, JWT in HTTP-only cookies
- **Shared:** TypeScript types shared between frontend and backend

## Quick Start (Development)

```bash
# 1. Install dependencies (each package separately)
cd shared && npm install && npm run build && cd ..
cd backend && npm install && cd ..
cd frontend && npm install && cd ..

# 2. Create backend .env
cp .env.example backend/.env
# Edit backend/.env and set JWT_SECRET

# 3. Start both servers
./run.sh
# Or manually:
# Terminal 1: cd backend && npm run dev
# Terminal 2: cd frontend && npm run dev
```

The app is available at `http://localhost:5173` (frontend dev server), which proxies API requests to `http://localhost:3000`.

---

## Deploying with Docker

The fastest way to deploy Robodex. Pre-built images are published to GitHub Container Registry -- no cloning or building required. Caddy handles automatic HTTPS.

### Prerequisites

- A server with Docker and Docker Compose installed
- A domain name with DNS pointed at your server IP (e.g. `crm.example.com`)

### 1. Create a Project Directory

```bash
mkdir robodex && cd robodex
```

### 2. Create the Environment File

```bash
cat > .env << 'EOF'
# REQUIRED -- generate a strong secret:
#   openssl rand -base64 32
JWT_SECRET=CHANGE_ME

# REQUIRED -- encryption key for stored provider/API secrets
SECRET_ENCRYPTION_KEY=CHANGE_ME_TO_ANOTHER_LONG_RANDOM_SECRET

# Optional but recommended -- separate key for session IP hashing
# IP_HASH_HMAC_KEY=CHANGE_ME_TO_ANOTHER_LONG_RANDOM_SECRET

# Database (inside the container)
DATABASE_PATH=/app/data/robodex.db

# WebAuthn -- replace with your actual domain
RP_ID=crm.example.com
ORIGIN=https://crm.example.com
FRONTEND_URL=https://crm.example.com

# Trust proxy headers from Caddy
TRUST_PROXY=true
EOF
```

**Replace `crm.example.com` with your actual domain** and generate a real `JWT_SECRET`.

### 3. Create the Caddyfile

```bash
cat > Caddyfile << 'EOF'
crm.example.com {
    reverse_proxy robodex:3000
    encode gzip zstd
}
EOF
```

**Replace `crm.example.com` with your actual domain.** Caddy automatically provisions and renews HTTPS certificates from Let's Encrypt.

### 4. Create docker-compose.yml

```bash
cat > docker-compose.yml << 'EOF'
services:
  robodex:
    image: ghcr.io/f-bader/robodex:latest
    container_name: robodex
    restart: unless-stopped
    env_file:
      - .env
    environment:
      - NODE_ENV=production
    volumes:
      - robodex-data:/app/data
      - robodex-uploads:/app/uploads
      - robodex-backups:/app/backups
    healthcheck:
      test: ["CMD", "node", "-e", "fetch('http://localhost:3000/health').then(r => { if (!r.ok) process.exit(1) })"]
      interval: 30s
      timeout: 5s
      start_period: 10s
      retries: 3

  caddy:
    image: caddy:2
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy-data:/data
      - caddy-config:/config
    depends_on:
      - robodex

volumes:
  robodex-data:
  robodex-uploads:
  robodex-backups:
  caddy-data:
  caddy-config:
EOF
```

### 5. Start

```bash
docker compose up -d
```

That's it. Caddy obtains a TLS certificate automatically. Your app is live at `https://crm.example.com`.

Three named volumes store persistent data:

| Volume            | Container Path | Contents         |
| ----------------- | -------------- | ---------------- |
| `robodex-data`    | `/app/data`    | SQLite database  |
| `robodex-uploads` | `/app/uploads` | Contact photos   |
| `robodex-backups` | `/app/backups` | Database backups |

### 6. Verify

```bash
# Check containers are running
docker compose ps

# Check logs
docker compose logs -f robodex

# Test the health endpoint
curl https://crm.example.com/health
```

Visit `https://crm.example.com` in your browser. You should see the setup page.

### Updating

```bash
docker compose pull
docker compose up -d
```

Named volumes persist across updates -- your database, uploads, and backups are safe.

### Docker Backups

Back up the SQLite database from a running container:

```bash
docker compose exec robodex cp /app/data/robodex.db /app/backups/robodex-$(date +%Y%m%d).db
```

Or copy it to the host:

```bash
docker compose cp robodex:/app/data/robodex.db ./robodex-backup.db
```

---


---

## Deploying to a VPS

This guide walks through deploying Robodex on a fresh VPS (e.g. DigitalOcean, Hetzner, Linode) with HTTPS via Caddy.

### Prerequisites

- A VPS running Ubuntu 22.04 or later (1 GB RAM minimum)
- A domain name pointed at your VPS IP (e.g. `crm.example.com`)
- SSH access to the server

### 1. Server Setup

```bash
# SSH into your server
ssh root@your-server-ip

# Update packages
apt update && apt upgrade -y

# Install Node.js 22 (LTS)
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs

# Install build tools (needed for native modules: bcrypt, better-sqlite3, sharp)
apt install -y build-essential python3

# Verify
node -v   # v22.x.x
npm -v    # 10.x.x
```

### 2. Create an Application User

```bash
# Create a dedicated user (don't run the app as root)
adduser --disabled-password --gecos "" robodex
mkdir -p /opt/robodex
chown robodex:robodex /opt/robodex
```

### 3. Deploy the Application

```bash
# Switch to the app user
su - robodex
cd /opt/robodex

# Clone the repository
git clone https://github.com/your-username/robodex.git app
cd app

# Install and build shared types
cd shared && npm ci && npm run build && cd ..

# Install and build backend
cd backend && npm ci && npm run build && cd ..

# Install and build frontend
cd frontend && npm ci && npm run build && cd ..

# Copy frontend build to backend's public directory
# (the backend serves static files from backend/public/ in production)
cp -r frontend/dist backend/public
```

### 4. Configure Environment

```bash
# Create the backend .env file
cat > /opt/robodex/app/backend/.env << 'EOF'
NODE_ENV=production
PORT=3000

# REQUIRED -- generate a strong secret:
#   openssl rand -base64 32
JWT_SECRET=CHANGE_ME_TO_A_RANDOM_SECRET

# REQUIRED -- encryption key for stored provider/API secrets
SECRET_ENCRYPTION_KEY=CHANGE_ME_TO_ANOTHER_LONG_RANDOM_SECRET

# Optional but recommended -- separate key for session IP hashing
# IP_HASH_HMAC_KEY=CHANGE_ME_TO_ANOTHER_LONG_RANDOM_SECRET

# Database location
DATABASE_PATH=/opt/robodex/data/robodex.db

# WebAuthn -- set these to your actual domain
RP_ID=crm.example.com
ORIGIN=https://crm.example.com
FRONTEND_URL=https://crm.example.com

# Trust proxy headers (required when behind Caddy)
TRUST_PROXY=true

# Optional: Email notifications
# SMTP_HOST=smtp.gmail.com
# SMTP_PORT=587
# SMTP_USER=your-email@gmail.com
# SMTP_PASSWORD=your-app-password
# SMTP_FROM=Robodex <noreply@example.com>
# EMAIL_NOTIFICATIONS_ENABLED=true
EOF
```

**Important:** Replace `crm.example.com` with your actual domain and generate a real `JWT_SECRET`.

```bash
# Create persistent data directories
mkdir -p /opt/robodex/data
mkdir -p /opt/robodex/app/uploads
mkdir -p /opt/robodex/app/backups

# Lock down the .env file
chmod 600 /opt/robodex/app/backend/.env
```

### 5. Test the Server

```bash
# Still as the robodex user
cd /opt/robodex/app/backend
node dist/index.js
```

You should see:
```
Robodex server running on port 3000
   Environment: production
   Database: /opt/robodex/data/robodex.db
```

Press `Ctrl+C` to stop. If you see errors, check your `.env` configuration.

### 6. Create a systemd Service

Switch back to root (`exit` or `su - root`) and create the service file:

```bash
cat > /etc/systemd/system/robodex.service << 'EOF'
[Unit]
Description=Robodex Personal CRM
After=network.target

[Service]
Type=simple
User=robodex
Group=robodex
WorkingDirectory=/opt/robodex/app/backend
ExecStart=/usr/bin/node dist/index.js
Restart=on-failure
RestartSec=5

# Environment hardening
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/opt/robodex/data /opt/robodex/app/uploads /opt/robodex/app/backups

# Logging
StandardOutput=journal
StandardError=journal
SyslogIdentifier=robodex

[Install]
WantedBy=multi-user.target
EOF
```

```bash
# Enable and start the service
systemctl daemon-reload
systemctl enable robodex
systemctl start robodex

# Check status
systemctl status robodex

# View logs
journalctl -u robodex -f
```

### 7. Install and Configure Caddy

[Caddy](https://caddyserver.com/) automatically provisions and renews HTTPS certificates from Let's Encrypt. No manual certificate management needed.

```bash
# Install Caddy
apt install -y debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | tee /etc/apt/sources.list.d/caddy-stable.list
apt update
apt install -y caddy
```

Create the Caddyfile:

```bash
cat > /etc/caddy/Caddyfile << 'EOF'
crm.example.com {
    reverse_proxy localhost:3000

    # Security headers (Caddy adds many by default, these are extras)
    header {
        X-Content-Type-Options "nosniff"
        X-Frame-Options "DENY"
        Referrer-Policy "strict-origin-when-cross-origin"
        -Server
    }

    # Compress responses
    encode gzip zstd

    # Optional: access logging
    log {
        output file /var/log/caddy/robodex.log
    }
}
EOF
```

**Replace `crm.example.com` with your actual domain.**

```bash
# Create log directory
mkdir -p /var/log/caddy
chown caddy:caddy /var/log/caddy

# Restart Caddy to apply config
systemctl restart caddy

# Verify Caddy is running
systemctl status caddy
```

Caddy will automatically obtain a TLS certificate from Let's Encrypt. Make sure your domain's DNS A record points to your server's IP address before this step.

### 8. Configure the Firewall

```bash
# Allow SSH, HTTP (for ACME challenge), and HTTPS
ufw allow OpenSSH
ufw allow 80
ufw allow 443
ufw enable

# Block direct access to port 3000 (only Caddy should access it)
ufw deny 3000
```

### 9. Verify the Deployment

1. Visit `https://crm.example.com` in your browser
2. You should see the Robodex setup page
3. Create your account with a passkey
4. Verify the HTTPS certificate (padlock icon in browser)
5. Check the health endpoint: `curl https://crm.example.com/health`

---

## Updating

To deploy a new version:

```bash
su - robodex
cd /opt/robodex/app

# Pull latest code
git pull origin main

# Rebuild everything
cd shared && npm ci && npm run build && cd ..
cd backend && npm ci && npm run build && cd ..
cd frontend && npm ci && npm run build && cd ..

# Update frontend static files
rm -rf backend/public
cp -r frontend/dist backend/public

# Switch back to root and restart the service
exit
systemctl restart robodex
```

Database migrations run automatically on startup -- no manual migration step needed.

---

## Backups

The SQLite database is a single file at the configured `DATABASE_PATH`. Robodex also has a built-in backup system accessible from Settings.

For external backups, you can copy the database file while the server is stopped, or use SQLite's backup API:

```bash
# Stop the service first for a consistent backup
systemctl stop robodex
cp /opt/robodex/data/robodex.db /opt/robodex/backups/robodex-$(date +%Y%m%d).db
systemctl start robodex
```

You should also back up:
- `/opt/robodex/app/uploads/` (contact photos)
- `/opt/robodex/app/backend/.env` (configuration)

---

## Environment Variables Reference

### Required

| Variable                | Description                                                                                  |
| ----------------------- | -------------------------------------------------------------------------------------------- |
| `JWT_SECRET`            | Secret key for signing JWT tokens. Generate with `openssl rand -base64 32`.                  |
| `SECRET_ENCRYPTION_KEY` | Encryption key used to protect stored integration secrets/settings. Use a long random value. |

### Recommended for Production

| Variable           | Default                 | Description                                                                                                        |
| ------------------ | ----------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `NODE_ENV`         | `development`           | Set to `production` for security headers, HSTS, CSP, and static file serving.                                      |
| `RP_ID`            | `localhost`             | WebAuthn Relying Party ID. Set to your domain (e.g. `crm.example.com`).                                            |
| `ORIGIN`           | `http://localhost:3000` | WebAuthn origin. Set to your full URL (e.g. `https://crm.example.com`).                                            |
| `FRONTEND_URL`     | `http://localhost:5173` | Allowed CORS origin. Set to your full URL (e.g. `https://crm.example.com`).                                        |
| `TRUST_PROXY`      | `false`                 | Set to `true` when running behind a reverse proxy (Caddy, nginx).                                                  |
| `IP_HASH_HMAC_KEY` | `JWT_SECRET`            | Optional dedicated key for hashing session IP bindings. Set to a different long random value for better isolation. |

### Optional

| Variable                           | Default                         | Description                                                                                            |
| ---------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `PORT`                             | `3000`                          | Port the backend listens on.                                                                           |
| `DATABASE_PATH`                    | `./data/robodex.db`             | Path to the SQLite database file.                                                                      |
| `UPLOAD_MAX_SIZE`                  | `5242880`                       | Maximum upload size in bytes (default 5 MB).                                                           |
| `LOG_LEVEL`                        | `info`                          | Logging level (`error`, `warn`, `info`, `debug`).                                                      |
| `SMTP_HOST`                        | --                              | SMTP server hostname for email notifications.                                                          |
| `SMTP_PORT`                        | --                              | SMTP server port.                                                                                      |
| `SMTP_USER`                        | --                              | SMTP username.                                                                                         |
| `SMTP_PASSWORD`                    | --                              | SMTP password.                                                                                         |
| `SMTP_FROM`                        | --                              | Sender address for emails.                                                                             |
| `EMAIL_NOTIFICATIONS_ENABLED`      | `false`                         | Enable email notifications (requires SMTP config).                                                     |
| `DEMO_MODE`                        | `false`                         | Enables demo mode with simulated AI responses and sample data. Not allowed in production.              |
| `AUTH_BYPASS`                      | `false`                         | Bypass authentication for local development/tests only. Allowed only in development/test environments. |
| `WHEREMYMVPS_API_URL`              | `https://wheremymvps.at/api/v1` | Base URL for WhereMyMVPs integration.                                                                  |
| `WHEREMYMVPS_API_TOKEN`            | --                              | Optional demo token used for WhereMyMVPs conference integration.                                       |
| `WHEREMYMVPS_TOKEN_ENCRYPTION_KEY` | --                              | Deprecated fallback for secret encryption. Use `SECRET_ENCRYPTION_KEY` instead.                        |
| `ALLOW_PRODUCTION_SEED`            | `false`                         | Safety override for running the seed script in production environments.                                |

### Frontend (optional)

| Variable           | Default | Description                                                           |
| ------------------ | ------- | --------------------------------------------------------------------- |
| `VITE_API_URL`     | `/api`  | Frontend API base URL. Leave unset in development to use Vite proxy.  |
| `VITE_AUTH_BYPASS` | `false` | Enables frontend auth bypass mode for local development/testing only. |

---

## Alternative: Using nginx Instead of Caddy

If you prefer nginx, install it and use certbot for certificates:

```bash
apt install -y nginx certbot python3-certbot-nginx
```

Create `/etc/nginx/sites-available/robodex`:

```nginx
server {
    listen 80;
    server_name crm.example.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";

        # Increase timeouts for LLM requests
        proxy_read_timeout 120s;
        proxy_send_timeout 120s;
    }

    client_max_body_size 10M;
}
```

```bash
ln -s /etc/nginx/sites-available/robodex /etc/nginx/sites-enabled/
rm /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

# Obtain certificate (follow the prompts)
certbot --nginx -d crm.example.com
```

Certbot will modify the nginx config to add HTTPS and set up automatic renewal.

---

## Troubleshooting

**Passkey registration fails**
- Ensure `RP_ID` matches your domain exactly (no protocol, no port)
- Ensure `ORIGIN` matches what's in the browser address bar exactly (`https://crm.example.com`)
- WebAuthn requires HTTPS in production (except `localhost`)

**502 Bad Gateway from Caddy/nginx**
- Check if the backend is running: `systemctl status robodex` (bare metal) or `docker compose ps` (Docker)
- Check backend logs: `journalctl -u robodex --since "5 min ago"` (bare metal) or `docker compose logs robodex` (Docker)
- Verify the backend is listening: `curl http://localhost:3000/health`

**Database permission errors**
- Bare metal: Ensure the `robodex` user owns the data directory: `chown -R robodex:robodex /opt/robodex/data`
- Docker: Volume permissions are handled automatically. If migrating from bare metal, ensure files are readable

**CORS errors in browser console**
- Ensure `FRONTEND_URL` in `.env` matches the URL you access the app from (including `https://`)

**Certificate not issued**
- Ensure your domain's DNS A record points to the server IP
- Ensure ports 80 and 443 are open: `ufw status`
- Check Caddy logs: `journalctl -u caddy --since "5 min ago"` (bare metal) or `docker compose logs caddy` (Docker)
