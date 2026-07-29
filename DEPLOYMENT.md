# Production Deployment & Configurations Guide

This document describes how to configure and deploy the SkillForge AI platform in production.

---

## 1. Environment Configurations (.env)

Adjust the following values in your backend environment configuration file (`.env`):

| Variable | Description | Default |
|---|---|---|
| `PROJECT_NAME` | The application name header | `SkillForge AI` |
| `SECRET_KEY` | Key used to sign JWT access tokens | (Generate a random hex value) |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Access token lifespan in minutes | `1440` (24 hours) |
| `DB_FILE` | Persistent SQLite file path | `instance/aggroso.db` |
| `OPENAI_API_KEY` | (Optional) Key for live agent tool selection | None |

---

## 2. Server Configurations

### Nginx Reverse Proxy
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

## 3. Persistent Database Storage
- **Volume Mounts**: When deploying Docker containers, ensure you map a persistent host volume to `/backend/instance` to prevent SQLite database resets when the container is recreated.
  ```yaml
  volumes:
    - /var/lib/aggroso/db:/backend/instance
  ```
