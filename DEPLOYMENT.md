# Production Deployment & Configurations Guide

This document describes how to configure and deploy the SkillForge AI platform in production using PostgreSQL.

---

## 1. Environment Configurations (.env)

Adjust the following values in your backend environment configuration file (`.env`):

| Variable | Description | Default |
|---|---|---|
| `PROJECT_NAME` | The application name header | `SkillForge AI` |
| `SECRET_KEY` | Key used to sign JWT access tokens | (Generate a random hex value) |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Access token lifespan in minutes | `1440` (24 hours) |
| `DATABASE_URL` | PostgreSQL connection URL | `postgresql+psycopg://username:password@host:5432/aggrosodb` |
| `OPENAI_API_KEY` | (Optional) Key for live agent tool selection | None |

---

## 2. PostgreSQL Database Setup

### Local / Self-Hosted PostgreSQL
1. Create a PostgreSQL database and user:
   ```sql
   CREATE DATABASE aggrosodb;
   CREATE USER aggroso WITH PASSWORD 'aggrosopass';
   GRANT ALL PRIVILEGES ON DATABASE aggrosodb TO aggroso;
   ```
2. Run database migrations with Alembic:
   ```bash
   cd backend
   alembic upgrade head
   ```

### Render PostgreSQL Deployment
1. Log in to [Render Dashboard](https://dashboard.render.com/) and create a new **PostgreSQL Instance**.
2. Copy the **Internal Database URL** or **External Database URL**.
3. In your Render Web Service configuration for the backend, add the environment variable:
   - `DATABASE_URL`: `postgresql+psycopg://<USER>:<PASSWORD>@<HOST>/<DATABASE>` (Render `postgres://` URLs are automatically converted).
   - `SECRET_KEY`: Set your secret production JWT key.
   - `ACCESS_TOKEN_EXPIRE_MINUTES`: `1440`

---

## 3. Server & Nginx Reverse Proxy Configurations

In production, place the compiled React frontend static assets behind Nginx. Nginx handles standard HTTP static delivery and forwards requests prefixed with `/api` directly to the FastAPI server:

```nginx
server {
    listen 80;
    server_name example.com;

    location / {
        root /var/www/html;
        try_files $uri $uri/ /index.html;
    }

    location /api {
        proxy_pass http://localhost:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

---

## 4. Persistent Database Storage in Docker

When deploying Docker containers with `docker-compose.yml`, PostgreSQL handles data persistence using a named volume:
```yaml
volumes:
  postgres_data:
```
This ensures zero data loss across backend container restarts and deployments.
