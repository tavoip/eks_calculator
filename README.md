# EKS Sizing Calculator

A production-ready MVP web application that calculates Kubernetes/EKS resource
requirements for **grouped microservice workloads** and estimates the required
number of EC2 nodes for a chosen instance type.

The calculator works with **component groups**, not individual microservice
names. A single quote item represents N microservices that share the same
resource profile (CPU, memory, storage, replicas).

---

## Architecture

```
+------------+        HTTP        +-----------+      SQL      +------------+
|  Frontend  |  <-------------->  |  Backend  |  <--------->  |  Postgres  |
|  React +   |   localhost:8000   |  FastAPI  |   psycopg2    |    16      |
|  Vite      |                    |  + SQLA   |               |            |
+------------+                    +-----------+               +------------+
   :3000                              :8000                       :5432
```

- **Frontend** — React 18 + Vite + react-router-dom + TypeScript
- **Backend** — FastAPI + SQLAlchemy 2 + Pydantic v2
- **Database** — PostgreSQL 16
- **Containerization** — Docker + Docker Compose

The **backend is the source of truth** for all sizing calculations. The frontend
calls `POST /api/calculate` for live previews and `POST /api/quotes` to persist
a quote, and snapshots of catalog values are stored on every saved quote so
historical results are stable even if catalogs are edited later.

---

## How to run locally

Requirements: **Docker** and **Docker Compose**.

```bash
docker compose up -d
```

That's it. The first start will:

1. Start PostgreSQL and wait for it to become healthy.
2. Start the backend, which creates the schema and seeds the catalogs and a
   sample quote.
3. Start the React frontend on port 3000.

### URLs

| Service       | URL                              |
| ------------- | -------------------------------- |
| Frontend      | http://localhost:3000            |
| Backend API   | http://localhost:8000            |
| API docs      | http://localhost:8000/docs       |
| Health check  | http://localhost:8000/api/health |
| PostgreSQL    | `localhost:5432` (db `eks_sizing`, user `postgres`, pwd `postgres`) |

### Stop the app

```bash
docker compose down
```

### Reset the database

```bash
docker compose down -v   # removes the pgdata volume
docker compose up -d     # fresh DB will be re-seeded
```

### View logs

```bash
docker compose logs -f backend
docker compose logs -f frontend
```

---

## Environment variables

These can be overridden in a `.env` file next to `docker-compose.yml`:

| Variable             | Default                                                          |
| -------------------- | ---------------------------------------------------------------- |
| `POSTGRES_DB`        | `eks_sizing`                                                     |
| `POSTGRES_USER`      | `postgres`                                                       |
| `POSTGRES_PASSWORD`  | `postgres`                                                       |
| `DATABASE_URL`       | `postgresql+psycopg2://postgres:postgres@postgres:5432/eks_sizing` |
| `VITE_API_BASE`      | `http://localhost:8000` (used by the browser)                    |

---

## Functional pages

| Page                | Route                  | Purpose                                                         |
| ------------------- | ---------------------- | --------------------------------------------------------------- |
| Dashboard           | `/`                    | List all saved quotes + create new                              |
| New Quote           | `/quotes/new`          | Build a sizing quote with dynamic component groups, live calc   |
| Quote Details       | `/quotes/:id`          | View / duplicate / delete / export CSV                          |
| Component Types     | `/component-types`     | CRUD catalog of component types                                 |
| EC2 Instance Types  | `/instance-types`      | CRUD catalog of EC2 instances                                   |

---

## API endpoints

### Component Types
- `GET    /api/component-types`
- `POST   /api/component-types`
- `PUT    /api/component-types/{id}`
- `DELETE /api/component-types/{id}` — only when not used by any saved quote

### Instance Types
- `GET    /api/instance-types`
- `POST   /api/instance-types`
- `PUT    /api/instance-types/{id}`
- `DELETE /api/instance-types/{id}` — only when not used by any saved quote

### Quotes
- `GET    /api/quotes`
- `GET    /api/quotes/{id}`
- `POST   /api/quotes`
- `DELETE /api/quotes/{id}`
- `POST   /api/quotes/{id}/duplicate`
- `GET    /api/quotes/{id}/export-csv`

### Calculator
- `POST   /api/calculate` — returns calculation results without saving

Full interactive docs: <http://localhost:8000/docs>

---

## Calculation formulas

For each component group:

```
total_pods            = number_of_microservices * replicas_per_microservice
calculated_cpu_vcpu   = (number_of_microservices * replicas_per_microservice * cpu_millicores_per_pod) / 1000
calculated_memory_gb  = (number_of_microservices * replicas_per_microservice * memory_mb_per_pod) / 1000
calculated_storage_gb = number_of_microservices * replicas_per_microservice * (storage_app_gb_per_pod + storage_logs_gb_per_pod)
```

Quote totals (sum across all component groups):

```
total_cpu_vcpu     = sum(calculated_cpu_vcpu)
total_memory_gb    = sum(calculated_memory_gb)
total_storage_gb   = sum(calculated_storage_gb)
total_pods         = sum(total_pods)
```

Overhead and buffer:

```
adjustment_factor   = 1 + ((kubernetes_overhead_percent + buffer_percent) / 100)
adjusted_cpu_vcpu   = total_cpu_vcpu * adjustment_factor
adjusted_memory_gb  = total_memory_gb * adjustment_factor
```

Node count (ceiling):

```
nodes_by_cpu       = ceil(adjusted_cpu_vcpu  / instance.vcpu)
nodes_by_memory    = ceil(adjusted_memory_gb / instance.memory_gb)
required_nodes     = max(nodes_by_cpu, nodes_by_memory)
limiting_factor    = "CPU" if nodes_by_cpu >= nodes_by_memory else "Memory"
```

Cost:

```
estimated_monthly_cost = required_nodes * instance.monthly_cost_usd
```

> **Storage is calculated and displayed but does NOT influence node count.**
> Node count is based on CPU and memory only, using ceiling.

---

## Sample quote (auto-seeded on first start)

| Field                 | Value                       |
| --------------------- | --------------------------- |
| Quote name            | Production Connector Sizing |
| Customer / Project    | Sample Project              |
| Environment           | Production                  |
| Instance type         | t3.2xlarge (8 vCPU / 32 GB) |
| K8s overhead %        | 0                           |
| Buffer %              | 0                           |

Component group:

| Field                          | Value      |
| ------------------------------ | ---------- |
| Component type                 | Connector  |
| # of microservices             | 11         |
| Replicas per microservice      | 12         |
| CPU millicores per pod         | 800        |
| Memory MB per pod              | 1200       |
| Storage app GB per pod         | 5          |
| Storage logs GB per pod        | 15         |

Expected results:

| Metric                  | Value         |
| ----------------------- | ------------- |
| Total pods              | 132           |
| Total CPU               | 105.60 vCPU   |
| Total memory            | 158.40 GB     |
| Total storage           | 2,640.00 GB   |
| Nodes by CPU            | 14            |
| Nodes by memory         | 5             |
| Required nodes          | **14**        |
| Limiting factor         | **CPU**       |
| Estimated monthly cost  | **$3,360.00** |

---

## Example usage (cURL)

Calculate without saving:

```bash
curl -X POST http://localhost:8000/api/calculate \
  -H "Content-Type: application/json" \
  -d '{
    "instance_type_id": 2,
    "kubernetes_overhead_percent": 0,
    "buffer_percent": 0,
    "items": [{
      "component_type_id": 1,
      "environment": "Production",
      "number_of_microservices": 11,
      "replicas_per_microservice": 12,
      "cpu_millicores_per_pod": 800,
      "memory_mb_per_pod": 1200,
      "storage_app_gb_per_pod": 5,
      "storage_logs_gb_per_pod": 15
    }]
  }'
```

Save a quote:

```bash
curl -X POST http://localhost:8000/api/quotes \
  -H "Content-Type: application/json" \
  -d '{
    "quote_name": "My Quote",
    "customer_name": "ACME",
    "environment": "Production",
    "instance_type_id": 2,
    "kubernetes_overhead_percent": 10,
    "buffer_percent": 5,
    "items": [{
      "component_type_id": 1,
      "group_description": "Production connectors",
      "environment": "Production",
      "number_of_microservices": 11,
      "replicas_per_microservice": 12,
      "cpu_millicores_per_pod": 800,
      "memory_mb_per_pod": 1200,
      "storage_app_gb_per_pod": 5,
      "storage_logs_gb_per_pod": 15
    }]
  }'
```

---

## Project layout

```
.
├── docker-compose.yml
├── README.md
├── backend
│   ├── Dockerfile
│   ├── requirements.txt
│   └── app
│       ├── main.py             # FastAPI app entrypoint, startup, CORS, routers
│       ├── database.py         # SQLAlchemy engine + session
│       ├── models.py           # ORM models (component_types, instance_types, quotes, quote_items)
│       ├── schemas.py          # Pydantic schemas
│       ├── calculations.py     # Authoritative sizing engine
│       ├── seed.py             # Seed catalogs + sample quote
│       └── routes
│           ├── component_types.py
│           ├── instance_types.py
│           ├── quotes.py
│           └── calculator.py
└── frontend
    ├── Dockerfile
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── index.html
    └── src
        ├── main.tsx
        ├── App.tsx
        ├── styles.css
        ├── lib
        │   └── api.ts          # Typed API client
        └── pages
            ├── Dashboard.tsx
            ├── ComponentTypes.tsx
            ├── InstanceTypes.tsx
            ├── NewQuote.tsx
            └── QuoteDetails.tsx
```

---

## Notes

- No authentication is included (MVP scope).
- Catalogs (component types and instance types) cannot be deleted while in use
  by saved quotes.
- Saved quotes capture **snapshots** of the instance and component-type values
  used at quote-time, so editing the catalogs later does not change historical
  quotes.
