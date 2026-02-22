# Programmatic PM

> Smart-contract project management — every task is a fulfillable contract.

Traditional PM tools (Linear, ClickUp, Monday) are passive recorders. Context falls through the cracks between meetings, handoffs are lossy, and nothing stops someone from marking a task "done" when the upstream dependency is still broken.

**Programmatic PM** applies the smart-contract principle: every task is a contract with a binary condition. Either the condition is met, or it is not. No partial states. No ambiguity. No trust required.

---

## Core Concept

### Components — Smart Contracts

Every unit of work is a **Component** with an **Ideal State Condition (ISC)** — a binary, verifiable statement of what "done" actually means:

```
GIVEN the database schema migration has been applied,
WHEN POST /auth/register is called with valid data,
THEN the API returns HTTP 201 with a user object containing id, email, and created_at —
     confirmed by automated test test_registration_success.
```

The ISC is written _before_ implementation begins (TDD-first). It is the passing test. Fulfillment is binary: either this statement is true, or the component is not done.

### Zero-Trust Dependency Gating

The system **enforces** dependency rules at the API layer — not as a convention, but as a hard gate:

| Attempted action | Result if condition not met |
|---|---|
| Start a Component | Rejected if any upstream dependency is not `fulfilled` |
| Fulfill a Component | Rejected if it has open Tickets |
| Create a Ticket | Automatically moves Component to `blocked` |
| Resolve the last Ticket | Automatically moves Component back to `in_progress` |

### Visual Graph — Swim Lanes

Components are displayed as nodes in a directed graph, grouped into Sprint swim lanes. Dependency edges encode the live state of the upstream component:

| Edge style | Meaning |
|---|---|
| **Solid green** | Upstream `fulfilled` — gate is open |
| **Animated dashed blue** | Upstream `in_progress` |
| **Red dashed** | Upstream `blocked` — roadblock |
| **Faint dotted** | Upstream `pending` — not yet started |

Every person on the team can see exactly where they are, what is blocking them, and what their fulfillment of a component unlocks for the next person.

---

## The CRD Custodian

The **CRD Custodian** is an AI agent (powered by Claude claude-opus-4-6) that acts as the project's requirements architect. It has three capabilities:

### 1 — Generate CRD

Give the Custodian your project's desired outcome. It applies reverse-engineering thinking — "what must be TRUE for this outcome to exist?" — and writes a full **Critical Requirements Document** in MDX format:

- Problem statement
- Functional requirements (numbered, action-verb-led, testable)
- Non-functional requirements
- Constraints and hard limits
- Explicit out-of-scope boundaries
- Success metrics (measurable)

Every CRD is versioned. You always know what the requirements were at any point in the project lifecycle.

### 2 — Break Down Project (TDD-first)

The Custodian reads the live CRD and decomposes the project into Sprints and Components. For each Component it writes an ISC in the form:

```
GIVEN [precondition / context],
WHEN  [the action or event that triggers completion],
THEN  [specific, observable, measurable result]
```

It also maps inter-component dependencies (producing a valid DAG — no cycles), suggests Human or AI agent types per component, and creates all Sprint, Component, and Agent records in the database automatically.

### 3 — Change Request Analysis

Propose a change to the CRD. The Custodian analyses the full impact before anything is approved:

| Impact dimension | What the Custodian provides |
|---|---|
| Cost | lower / same / higher + explanation |
| Timeline | Delta in days (+/-) + explanation |
| Tooling | New tools, services, or infrastructure required |
| Risks | List with severity (low / medium / high / critical) |
| Agents needed | Human skills or AI capabilities not currently in the project |
| Components affected | Existing contracts that must be re-opened |
| Recommendation | approve / approve_with_conditions / reconsider / reject + rationale |

If approved, the Custodian produces an updated CRD saved as a new version. The full history is always available.

---

## Quick Start (Local Dev)

**Prerequisites:** Python 3.11+, Node.js 20+

```bash
git clone https://github.com/MalikJPalamar/Programmatic-PM.git
cd Programmatic-PM

cp .env.example .env
# Edit .env — add your ANTHROPIC_API_KEY (required for the CRD Custodian)

bash start.sh
```

This will:
1. Create a Python virtualenv and install backend dependencies
2. Seed the database with a demo project (first run only)
3. Start the FastAPI backend on **:8000**
4. Start the Vite dev server on **:5173**

Open **http://localhost:5173** in your browser.
Interactive API docs: **http://localhost:8000/docs**

---

## Deploy to VPS (Hostinger / any Ubuntu server)

```bash
cp .env.example .env
# Edit .env — set ANTHROPIC_API_KEY and PORT

bash deploy.sh YOUR_SERVER_IP
# For non-root:  SSH_USER=ubuntu bash deploy.sh YOUR_SERVER_IP
```

The deploy script:
1. Installs Docker on the VPS if not present
2. Clones / updates the repository
3. Builds both containers (backend + frontend)
4. Starts the stack with `docker compose up -d`
5. Seeds the database on first run

After deployment, the app is available at `http://YOUR_SERVER_IP`.

### Manual Docker Compose

```bash
cp .env.example .env          # fill in ANTHROPIC_API_KEY
docker compose up --build -d  # build and start
docker compose logs -f        # tail logs
docker compose down           # stop
```

**Architecture:**
```
:80  →  nginx (frontend container)
           ├── /*     → React SPA
           └── /api/* → FastAPI backend (port 8000, internal)
                            └── SQLite at /app/data/*.db (named volume)
```

---

## Manual Start

**Backend:**
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python seed.py           # first time only — creates demo project
uvicorn main:app --reload --port 8000
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev              # http://localhost:5173
```

---

## Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | Yes (for Custodian) | — | Your Anthropic API key |
| `PORT` | No | `80` | External port for the nginx container |
| `DATABASE_URL` | No | `sqlite:///./programmatic_pm.db` | SQLAlchemy DB URL |
| `CORS_ORIGINS` | No | `http://localhost,http://localhost:80` | Comma-separated allowed origins |

Copy `.env.example` to `.env` and fill in the values.

---

## Project Structure

```
Programmatic-PM/
├── CLAUDE.md                         ← Claude Code context and dev conventions
├── README.md                         ← this file
├── CRD.md                            ← system's own Critical Requirements Document
├── .env.example                      ← environment variable template
├── start.sh                          ← local dev startup (backend + frontend)
├── deploy.sh                         ← VPS deploy script
├── docker-compose.yml                ← production stack
│
├── backend/
│   ├── main.py                       ← FastAPI application
│   ├── database.py                   ← SQLite / SQLAlchemy setup
│   ├── models.py                     ← ORM models
│   ├── schemas.py                    ← Pydantic schemas
│   ├── seed.py                       ← Demo data seeder
│   ├── requirements.txt
│   ├── Dockerfile
│   ├── agents/
│   │   └── crd_custodian.py          ← CRD Custodian (Claude tool-use agent)
│   └── routers/
│       ├── projects.py               ← Projects + Sprints
│       ├── components.py             ← Components (gated status transitions)
│       ├── agents.py                 ← Agents
│       ├── tickets.py                ← Tickets (roadblocks)
│       └── custodian.py              ← CRD Custodian endpoints
│
└── frontend/
    ├── Dockerfile
    ├── nginx-frontend.conf
    └── src/
        ├── api/client.ts             ← All API calls
        ├── types/index.ts            ← TypeScript types
        ├── components/
        │   ├── ComponentNode.tsx     ← Graph node
        │   ├── ProjectGraph.tsx      ← Swim lane graph (React Flow)
        │   ├── ComponentPanel.tsx    ← Component detail + ticket management
        │   ├── CreateComponentModal.tsx
        │   └── CustodianPanel.tsx    ← Custodian UI
        └── pages/
            ├── Dashboard.tsx         ← Project list
            └── ProjectView.tsx       ← Main project view
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Python 3.11 + FastAPI + SQLite (SQLAlchemy) |
| AI Agent | Anthropic Claude claude-opus-4-6 (tool-use) |
| Frontend | React 18 + Vite + TypeScript |
| Graph | React Flow (`@xyflow/react`) |
| Styling | Tailwind CSS v4 |
| Serving | Nginx (production) |
| Container | Docker + Docker Compose |

---

## API Reference

Full interactive docs are available at `/docs` when the backend is running.

```
# Projects
GET    /projects/
POST   /projects/
GET    /projects/:id
PATCH  /projects/:id
DELETE /projects/:id

# Sprints
GET    /projects/:id/sprints
POST   /projects/:id/sprints

# Components
GET    /projects/:id/components
POST   /projects/:id/components
PATCH  /projects/:id/components/:cid
PATCH  /projects/:id/components/:cid/status   ← gated transition
DELETE /projects/:id/components/:cid

# Tickets
POST   /components/:id/tickets
PATCH  /components/:id/tickets/:tid/resolve

# CRD Custodian
POST   /projects/:id/custodian/generate-crd
POST   /projects/:id/custodian/breakdown
GET    /projects/:id/custodian/crd-versions
GET    /projects/:id/custodian/change-requests
POST   /projects/:id/custodian/change-requests
PATCH  /projects/:id/custodian/change-requests/:crid/approve
PATCH  /projects/:id/custodian/change-requests/:crid/reject
```

---

## Roadmap

- [ ] Real-time updates (WebSocket / SSE) for multi-user sessions
- [ ] AI agent execution engine — agents that autonomously attempt to fulfill components
- [ ] ISC auto-verification — connect CI results, test runners, and external checks as objective verifiers
- [ ] Timeline view alongside the graph
- [ ] Multi-tenant / authentication layer
- [ ] Slack / email notifications on status changes and roadblocks
- [ ] Export (PDF, CSV, Markdown)
