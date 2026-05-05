# Active Context: EKS Sizing Calculator

## Current State

**Project Status**: ✅ MVP complete, ready to run with `docker compose up -d`

The Next.js starter template was replaced with a production-ready MVP for an
EKS Sizing Calculator. The app calculates Kubernetes/EKS resource requirements
for grouped microservice workloads and estimates the required EC2 nodes for a
chosen instance type.

## Stack

- **Frontend**: React 18 + Vite + TypeScript + react-router-dom (port 3000)
- **Backend**: FastAPI + SQLAlchemy 2 + Pydantic v2 (port 8000)
- **Database**: PostgreSQL 16 (port 5432)
- **Containerization**: Docker + docker-compose

## Recently Completed

- [x] Removed Next.js template files
- [x] FastAPI backend with full REST API:
  - `/api/component-types` (CRUD, deletion blocked when in use)
  - `/api/instance-types` (CRUD, deletion blocked when in use)
  - `/api/quotes` (list, get, create, delete, duplicate, export-csv)
  - `/api/calculate` (live preview without persisting)
- [x] SQLAlchemy ORM models with snapshot fields on quotes/quote_items
- [x] Pydantic v2 schemas with non-negative validation
- [x] Authoritative calculation engine (`calculate_totals`) verified against
      the exact sample-quote expected values (132 pods / 105.6 vCPU /
      158.4 GB / 2640 GB / 14 nodes / CPU-bound / $3360)
- [x] Seed routine: 3 component types, 4 instance types, 1 sample quote
- [x] Database wait-for-ready loop on backend startup
- [x] React frontend with five pages: Dashboard, New Quote, Quote Details,
      Component Types, Instance Types
- [x] Live calculation in New Quote (debounced backend call)
- [x] CSV export for saved quotes
- [x] Docker Compose with health-checked Postgres dependency
- [x] README with architecture, formulas, sample quote, cURL examples

## Project Layout

```
backend/   FastAPI service (Dockerfile, requirements.txt, app/)
frontend/  React + Vite SPA (Dockerfile, package.json, src/)
docker-compose.yml
README.md
```

## Default URLs

| Service     | URL                              |
| ----------- | -------------------------------- |
| Frontend    | http://localhost:3000            |
| Backend API | http://localhost:8000            |
| Swagger UI  | http://localhost:8000/docs       |
| Postgres    | localhost:5432 (eks_sizing/postgres/postgres) |

## Run / Stop / Reset

- Run:   `docker compose up -d`
- Stop:  `docker compose down`
- Reset: `docker compose down -v && docker compose up -d`

## Key Design Points

- **Backend is the source of truth** — frontend calls `/api/calculate` for
  live previews; saving uses backend-computed totals.
- **Snapshots** — instance and component-type names/specs are copied onto
  quotes and quote_items so historical quotes don't change when catalogs
  are edited later.
- **Storage is displayed but never used for node count** — node sizing is
  CPU + memory only, with `ceil`.
- **No authentication** (per MVP scope).
- **Deletion guards** — component types and instance types cannot be deleted
  while referenced by saved quotes.

## Session History

| Date       | Changes                                                         |
| ---------- | --------------------------------------------------------------- |
| 2026-05-05 | Replaced Next.js template with full EKS Sizing Calculator MVP   |
