# Programmatic PM

> Smart-contract project management — every task is a fulfillable contract enforced at the API layer.

Traditional PM tools (Linear, ClickUp, Monday) are passive recorders. Context falls through the cracks between meetings, handoffs are lossy, and nothing stops someone from marking a task "done" when the upstream dependency is still broken.

**Programmatic PM** applies the smart-contract principle: every unit of work is a **Component** with a binary **Ideal State Condition (ISC)**. Either the condition is met or it is not. No partial states. No ambiguity. No trust required.

An AI agent — the **CRD Custodian** (Claude claude-opus-4-6) — generates the Critical Requirements Document, decomposes it into a dependency-linked sprint plan, and analyses every proposed change for cost, timeline, risk, and tooling impact before anything is approved.

---

## Table of Contents

1. [Core Concept](#core-concept)
2. [What Was Built](#what-was-built)
3. [Architecture](#architecture)
4. [Codebase Index](#codebase-index)
5. [Data Model](#data-model)
6. [Business Rules](#business-rules)
7. [CRD Custodian — AI Agent](#crd-custodian--ai-agent)
8. [API Reference](#api-reference)
9. [Installation — Local Dev](#installation--local-dev)
10. [Installation — Docker / VPS](#installation--docker--vps)
11. [Environment Variables](#environment-variables)
12. [Tech Stack](#tech-stack)
13. [Roadmap](#roadmap)

---

## Core Concept

### Components — Smart Contracts

Every unit of work is a **Component** with an **Ideal State Condition (ISC)** — a binary, verifiable statement of what "done" actually means:

```
GIVEN the database schema migration has been applied,
WHEN  POST /auth/register is called with valid data,
THEN  the API returns HTTP 201 with a user object containing id, email,
      and created_at — confirmed by automated test test_registration_success.
```

The ISC is written *before* implementation begins (TDD-first). It is the passing test. Fulfillment is binary.

### Zero-Trust Dependency Gating

The system **enforces** dependency rules at the API layer — not as a convention, but as a hard gate:

| Attempted action | Result if condition not met |
|---|---|
| Start a Component | Rejected if any upstream dependency is not `fulfilled` |
| Fulfill a Component | Rejected if it has open Tickets |
| Create a Ticket | Automatically moves Component to `blocked` |
| Resolve the last Ticket | Returns Component to `in_progress` if all deps fulfilled, `pending` if not |

### Visual Graph — Swim Lanes

Components are displayed in a directed graph grouped into Sprint swim lanes. Dependency edges encode the live state of the upstream component:

| Edge style | Meaning |
|---|---|
| **Solid green** | Upstream `fulfilled` — gate is open |
| **Animated dashed blue** | Upstream `in_progress` |
| **Red dashed** | Upstream `blocked` — roadblock upstream |
| **Faint dotted** | Upstream `pending` — not yet started |

---

## What Was Built

This is a full-stack prototype covering:

### Backend (FastAPI + SQLite)
- **Project, Sprint, Component CRUD** with proper relational data model
- **DAG dependency engine** — directed acyclic graph of Component dependencies validated at write time
- **Gated status transitions** — API rejects illegal state changes (start before deps, fulfill with open tickets)
- **Ticket system** — blockers that auto-move the parent Component to `blocked` / `pending` on create/resolve
- **CRD Custodian agent** — three Claude tool-use calls: generate CRD, breakdown to sprints+components, analyse change requests
- **CRD versioning** — every CRD state is snapshotted as an immutable version; change requests link to the version they produced
- **Change request lifecycle** — submit → auto-analysis → approve (applies CRD update) / reject

### Frontend (React + TypeScript + React Flow)
- **Dashboard** — project list with per-project progress stats (component count, fulfilled %, blocked count)
- **Project Graph** — swim lane DAG graph built with React Flow; nodes are draggable with position persisted to backend; edges are live-coloured by upstream status
- **Component Panel** — side panel with status transitions, ticket management, complexity badge, first-principles rationale, assigned agents
- **Custodian Panel** — 4 sub-tabs:
  - *Generate CRD* — free-text goal → Claude writes the CRD
  - *Breakdown* — CRD → sprints + components + ISCs + agents, created in DB
  - *CRD History* — collapsible version timeline
  - *Change Requests* — submit change → instant AI impact analysis with full dimension breakdown, approve/reject actions

### Key fixes applied during development
- **Bug fix**: Ticket resolve on a `pending` component (one with unstarted deps) was incorrectly promoting it to `in_progress` — now correctly returns it to `pending`
- **Bug fix**: Manual change-request approval was a no-op (no CRD update applied) — approve endpoint now creates a `CRDVersion` and updates `project.crd_content`
- **Bug fix**: Graph nodes showed stale statuses after data changes — `ReactFlowProvider` key is now derived from component statuses, forcing a clean remount on change
- **Data model**: `complexity`, `first_principles_rationale` (Component) and `rationale` (Sprint) are now persisted from breakdown output and displayed in the UI

---

## Architecture

```
Browser
  └── React SPA (Vite / :5173 dev, nginx/:80 prod)
        └── Axios → /api/*
              └── FastAPI (:8000)
                    ├── SQLite (SQLAlchemy ORM)
                    └── Anthropic API (Claude claude-opus-4-6, tool-use)
```

**Production (Docker Compose):**
```
:80  →  nginx (frontend container)
           ├── /*     → React SPA (static files)
           └── /api/* → FastAPI backend (:8000, internal network)
                            └── SQLite at /app/data/*.db (named volume)
```

---

## Codebase Index

```
Programmatic-PM/
│
├── CLAUDE.md                         ← Claude Code session context + dev conventions
├── README.md                         ← this file
├── CRD.md                            ← system's own Critical Requirements Document
├── .env.example                      ← environment variable template
├── start.sh                          ← one-command local dev startup
├── deploy.sh                         ← one-command VPS deploy via SSH
├── docker-compose.yml                ← production Docker Compose stack
│
├── backend/
│   ├── main.py                       ← FastAPI app, CORS config, router registration
│   ├── database.py                   ← SQLAlchemy engine + session factory
│   ├── models.py                     ← All ORM models (Project, Sprint, Component,
│   │                                    Agent, ComponentAgent, ComponentDependency,
│   │                                    Ticket, CRDVersion, ChangeRequest)
│   ├── schemas.py                    ← Pydantic request/response schemas
│   ├── seed.py                       ← Demo data seeder (run once on fresh DB)
│   ├── requirements.txt              ← Python dependencies
│   ├── Dockerfile                    ← Backend container image
│   │
│   ├── agents/
│   │   └── crd_custodian.py          ← CRD Custodian agent (3 Claude tool-use calls)
│   │                                    generate_crd()          → MDX CRD document
│   │                                    break_down_project()    → sprints + components
│   │                                    analyse_change_request() → full impact analysis
│   │
│   └── routers/
│       ├── projects.py               ← Project CRUD + Sprint create/list
│       ├── components.py             ← Component CRUD + gated status transitions
│       ├── agents.py                 ← Agent CRUD
│       ├── tickets.py                ← Ticket create + resolve (with auto-status logic)
│       └── custodian.py              ← CRD Custodian endpoints + ChangeRequest lifecycle
│
└── frontend/
    ├── Dockerfile                    ← Multi-stage: node build → nginx serve
    ├── nginx-frontend.conf           ← SPA routing + /api/ proxy to backend
    │
    └── src/
        ├── api/
        │   └── client.ts             ← All Axios API calls (single source of truth)
        │
        ├── types/
        │   └── index.ts              ← Shared TypeScript interfaces (mirrors backend schemas)
        │
        ├── App.tsx                   ← React Router root (/ and /projects/:id)
        │
        ├── components/
        │   ├── ComponentNode.tsx     ← React Flow custom node (status colour + agent pills)
        │   ├── ProjectGraph.tsx      ← Swim lane DAG graph (edge states, drag-to-persist)
        │   ├── ComponentPanel.tsx    ← Side panel: ISC, complexity, rationale, tickets,
        │   │                            status transitions, assigned agents
        │   ├── CreateComponentModal.tsx ← Modal: create component with deps + agents
        │   └── CustodianPanel.tsx    ← 4-tab Custodian UI (generate, breakdown,
        │                                history, change requests)
        └── pages/
            ├── Dashboard.tsx         ← Project list + stats + create project
            └── ProjectView.tsx       ← Graph + CRD + Agents + Custodian tabs
```

---

## Data Model

```
Project
  │  name, description, crd_content, status
  │
  └── Sprint  (ordered phase: order 0, 1, 2…)
  │     │  name, description, rationale, order, status
  │     │
  │     └── Component  ← the smart contract
  │           ├── name, description
  │           ├── ideal_state_condition    ← binary ISC (the "passing test")
  │           ├── status                  ← pending | in_progress | blocked | fulfilled
  │           ├── complexity              ← low | medium | high  (from Custodian breakdown)
  │           ├── first_principles_rationale  ← why this component must exist
  │           ├── position_x, position_y  ← graph layout (drag-to-persist)
  │           ├── [ComponentAgent] ──→ Agent  (human | ai)
  │           ├── [ComponentDependency] ──→ upstream Components  (DAG edges)
  │           └── [Ticket]               ← roadblocks (open = blocks fulfillment)
  │
  ├── CRDVersion   ← immutable snapshot of the CRD at a point in time
  │     version_number, content (MDX), change_summary, authored_by
  │
  └── ChangeRequest  ← proposed CRD change + full AI impact analysis
        title, description, status (analyzed | approved | rejected)
        impact_cost, impact_timeline_days, impact_tooling, impact_risks,
        impact_agents_needed, impact_components_affected,
        custodian_recommendation, proposed_crd_content
```

---

## Business Rules

All rules are enforced at the API layer — the frontend cannot bypass them.

| Rule | Endpoint |
|---|---|
| Component cannot move to `in_progress` if any dependency is not `fulfilled` | `PATCH /components/:id/status` |
| Component cannot be `fulfilled` if it has open Tickets | `PATCH /components/:id/status` |
| Creating a Ticket auto-moves Component to `blocked` | `POST /tickets` |
| Resolving the last open Ticket returns Component to `in_progress` (or `pending` if deps unfulfilled) | `PATCH /tickets/:id/resolve` |
| Change requests are auto-analysed by the Custodian on submission | `POST /custodian/change-requests` |
| Approving a change request applies the proposed CRD update and creates a new CRDVersion | `PATCH /custodian/change-requests/:id/approve` |

---

## CRD Custodian — AI Agent

The Custodian is implemented in `backend/agents/crd_custodian.py` as three forced Claude tool-use calls. It never produces free text — every response is a structured JSON object captured from the tool call input.

### 1 — `generate_crd(project_name, description, goal)`

Reverse-engineers from the desired outcome to a full Critical Requirements Document in MDX format.

**Output:**
```json
{
  "mdx_content": "# CRD: ...",
  "outcome_statement": "One-sentence definition of success",
  "key_requirements": ["REQ-1: ...", "REQ-2: ..."]
}
```

### 2 — `break_down_project(crd_content, project_name)`

Reads the live CRD and produces a sprint-and-component plan with TDD-first ISCs.

**Output:**
```json
{
  "sprints": [
    { "name": "Foundation", "description": "...", "rationale": "...", "order": 0 }
  ],
  "components": [
    {
      "name": "Database Schema",
      "sprint_name": "Foundation",
      "description": "...",
      "ideal_state_condition": "GIVEN ..., WHEN ..., THEN ...",
      "complexity": "medium",
      "first_principles_rationale": "...",
      "depends_on": [],
      "suggested_agent_types": [{ "type": "human", "skill": "Backend Engineer" }]
    }
  ]
}
```

All records (Sprints, Components, Agents) are created in the database automatically.

### 3 — `analyse_change_request(current_crd, change_title, change_description, existing_components)`

Assumes ripple effects exist until proven otherwise (zero-trust change analysis).

**Output:**
```json
{
  "impact_cost": "higher",
  "impact_cost_explanation": "...",
  "impact_timeline_days": 5,
  "impact_timeline_explanation": "...",
  "impact_tooling": ["Redis", "Celery"],
  "impact_risks": [{ "risk": "...", "severity": "high" }],
  "impact_agents_needed": [{ "type": "ai", "skill": "ML Engineer", "reason": "..." }],
  "impact_components_affected": ["Auth Component", "User Profile Component"],
  "recommendation": "approve_with_conditions",
  "recommendation_rationale": "...",
  "updated_crd_content": "# Updated CRD: ..."
}
```

---

## API Reference

Full interactive docs at `http://localhost:8000/docs` when the backend is running.

```
# Projects
GET    /projects/
POST   /projects/
GET    /projects/{id}
PATCH  /projects/{id}
DELETE /projects/{id}

# Sprints  (nested under project)
GET    /projects/{id}/sprints
POST   /projects/{id}/sprints

# Components  (nested under project)
GET    /projects/{id}/components
POST   /projects/{id}/components
GET    /projects/{id}/components/{cid}
PATCH  /projects/{id}/components/{cid}
PATCH  /projects/{id}/components/{cid}/status    ← gated transition
DELETE /projects/{id}/components/{cid}

# Agents
GET    /agents/
POST   /agents/
DELETE /agents/{id}

# Tickets  (nested under component)
GET    /components/{id}/tickets
POST   /components/{id}/tickets
PATCH  /components/{id}/tickets/{tid}/resolve

# CRD Custodian  (nested under project)
POST   /projects/{id}/custodian/generate-crd
POST   /projects/{id}/custodian/breakdown
GET    /projects/{id}/custodian/crd-versions
GET    /projects/{id}/custodian/change-requests
POST   /projects/{id}/custodian/change-requests
PATCH  /projects/{id}/custodian/change-requests/{crid}/approve
PATCH  /projects/{id}/custodian/change-requests/{crid}/reject
```

---

## Installation — Local Dev

**Prerequisites:** Python 3.11+, Node.js 20+

### Step 1 — Clone the repository

```bash
git clone https://github.com/MalikJPalamar/Programmatic-PM.git
cd Programmatic-PM
```

### Step 2 — Configure environment

```bash
cp .env.example .env
```

Open `.env` and set your Anthropic API key:

```env
ANTHROPIC_API_KEY=sk-ant-...
```

> The Custodian features require a valid key. The rest of the app (graph, tickets, manual project management) works without it.

### Step 3 — Start everything

```bash
bash start.sh
```

This script:
1. Creates a Python virtual environment in `backend/.venv`
2. Installs Python dependencies (`pip install -r requirements.txt`)
3. Seeds the database with a demo project on first run (`python seed.py`)
4. Starts FastAPI on **:8000** in the background
5. Installs frontend npm packages (`npm install`)
6. Starts the Vite dev server on **:5173**

### Step 4 — Open the app

| URL | Description |
|---|---|
| `http://localhost:5173` | React frontend |
| `http://localhost:8000/docs` | Interactive Swagger API docs |

### Manual start (without the script)

**Backend:**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python seed.py                     # first time only
uvicorn main:app --reload --port 8000
```

**Frontend (separate terminal):**
```bash
cd frontend
npm install
npm run dev
```

---

## Installation — Docker / VPS

### Docker Compose (local or server)

```bash
cp .env.example .env
# Edit .env: set ANTHROPIC_API_KEY, optionally PORT (default 80)

docker compose up --build -d       # build and start detached
docker compose logs -f             # tail logs
docker compose down                # stop
```

The app will be available at `http://localhost` (or `http://localhost:PORT`).

### One-command VPS deploy

```bash
bash deploy.sh YOUR_SERVER_IP
# For non-root SSH:  SSH_USER=ubuntu bash deploy.sh YOUR_SERVER_IP
```

What the deploy script does:
1. SSH into the server
2. Install Docker and Docker Compose if not present
3. Clone / pull the latest code
4. Copy your local `.env` to the server
5. Run `docker compose up --build -d`
6. Seed the database on first run

After deployment: `http://YOUR_SERVER_IP`

---

## Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | Yes (for Custodian) | — | Anthropic API key for the CRD Custodian agent |
| `DATABASE_URL` | No | `sqlite:///./programmatic_pm.db` | SQLAlchemy database URL |
| `PORT` | No | `80` | External port for the nginx container (Docker) |
| `CORS_ORIGINS` | No | `http://localhost:5173,http://localhost:3000` | Comma-separated allowed CORS origins |

Copy `.env.example` to `.env` and fill in the values before starting.

---

## Tech Stack

| Layer | Technology | Version |
|---|---|---|
| Backend framework | FastAPI | 0.115+ |
| ORM + database | SQLAlchemy + SQLite | 2.x |
| AI agent | Anthropic Claude claude-opus-4-6 (tool-use) | latest |
| Frontend framework | React | 18 |
| Build tool | Vite + TypeScript | 6+ |
| Graph library | React Flow (`@xyflow/react`) | 12+ |
| Styling | Tailwind CSS | v4 |
| HTTP client | Axios | latest |
| Production server | Nginx | stable |
| Containerisation | Docker + Docker Compose | — |

---

## Roadmap

- [ ] Real-time updates (WebSocket / SSE) for multi-user collaborative sessions
- [ ] AI agent execution engine — agents that autonomously attempt to fulfill components
- [ ] ISC auto-verification — connect CI results, test runners, and external checks as objective verifiers
- [ ] Timeline / Gantt view alongside the dependency graph
- [ ] Multi-tenant / authentication layer
- [ ] Slack / email notifications on status changes and roadblocks
- [ ] Export (PDF, CSV, Markdown)
- [ ] Component edit UI (currently edit via API only)
