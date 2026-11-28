# Deployment Guide — Bayan Library

## Prerequisites

- Python 3.12+, PostgreSQL 15+, Redis 7.4+
- SMTP server (for email verification)
- Groq API key (primary LLM) + Gemini API key (fallback)

## Quick Start

```bash
cp .env.example .env   # edit with your keys
docker compose up -d   # starts bot, API, worker, and Redis
```

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `BOT_TOKEN` | Yes | Telegram Bot API token |
| `DATABASE_URL` | Yes | `postgresql+asyncpg://user:pass@host/db` |
| `REDIS_URL` | Yes | `redis://host:6379/0` |
| `GROQ_API_KEY` | Yes | Primary LLM provider |
| `GEMINI_API_KEY` | No | Fallback LLM provider |
| `JWT_SECRET_KEY` | Yes | ≥ 32 bytes, HS256 |
| `AUDIT_HMAC_KEY` | Yes | ≥ 32 bytes, HMAC-SHA256 audit signing |
| `ADMIN_ID` | Yes | Telegram user ID of super admin |
| `SMTP_HOST/PORT/USER/PASS` | No | Email verification |
| `API_CORS_ORIGINS` | No | JSON array of allowed CORS origins (default `["http://localhost:3000"]`) |

## Docker Services

| Service | Entrypoint | Port | Health Check |
|---------|-----------|------|-------------|
| `bayan-bot` | `entrypoints/bot_main.py` | 8080 | `/health` |
| `bayan-api` | `entrypoints/api_main.py` | 8000 | `/health/ready` |
| `bayan-worker` | `entrypoints/worker_main.py` | — | `pgrep` |

## Database Migrations

```bash
alembic upgrade head          # Apply auth schema migrations
python -m scripts/backfill    # Legacy → auth data migration
```

## CORS Configuration

The API uses `API_CORS_ORIGINS` (or `CORS_ORIGINS` in settings) to control cross-origin requests.
Default value: `["http://localhost:3000"]` (the frontend dev server).

For production, set `API_CORS_ORIGINS` to a JSON array containing your frontend domain:
```bash
API_CORS_ORIGINS='["https://bayan.example.com"]'
```

All API routes are mounted under `/api/v1/`. Health, metrics, and OpenAPI docs remain at root.

## API Documentation

Once running, FastAPI auto-generates docs:
- Swagger UI: `http://localhost:8000/docs`
- OpenAPI JSON: `http://localhost:8000/openapi.json`

## Monitoring

Metrics endpoint: `GET /metrics` (Prometheus format) on both API (8000) and bot (8080) ports.
A Grafana dashboard template is available at `ops/grafana/dashboard.json`.
