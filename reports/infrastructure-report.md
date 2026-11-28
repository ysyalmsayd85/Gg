# Infrastructure Report

> Generated: 2026-11-28T19:40:33+00:00 by the Infrastructure Agent.

## Docker
- CLI available: True
- Daemon reachable: True

### Containers

| Name | Image | Status |
|---|---|---|
| `bayan-backend-main-postgres-1` | `postgres:15-alpine` | Up 21 minutes (healthy) |
| `bayan-backend-main-redis-1` | `redis:7.4-alpine` | Up 21 minutes (healthy) |
| `audit-grafana` | `grafana/grafana:11.6.0` | Up 23 minutes |
| `audit-pyroscope` | `grafana/pyroscope:1.11.0` | Up 23 minutes |
| `audit-loki` | `grafana/loki:3.4.2` | Up 23 minutes |
| `audit-prometheus` | `prom/prometheus:v3.5.0` | Up 23 minutes |
| `audit-node-exporter` | `prom/node-exporter:v1.9.1` | Up 23 minutes |

## Services

| Service | Port | Up |
|---|---|---|
| frontend | 3000 | yes |
| backend_api | 8000 | yes |
| grafana | 3001 | yes |
| prometheus | 9091 | yes |
| pyroscope | 4040 | yes |
| loki | 3100 | yes |
| tempo | 3200 | no |
| zap | 8081 | no |

## Host resources
- Disk (`/workspaces`): 25.0/33.6 GB used (74.2%)
- Load average: [0.3, 1.21, 2.06]

## Findings
- Healthy services: frontend, backend_api, grafana, prometheus, pyroscope, loki
- Unavailable services: tempo, zap
