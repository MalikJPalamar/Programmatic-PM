# CLAUDE.md — Programmatic PM

This file is read automatically by Claude Code at the start of every session.
It defines the project structure, conventions, and commands Claude should use.

---

## Project Overview

**Programmatic PM** is a smart-contract-based project management tool.
Every task unit (**Component**) is a contract with a binary **Ideal State Condition (ISC)**.
The system enforces zero-trust dependency gating: a component cannot start until all upstream dependencies are `fulfilled`, and cannot be fulfilled while open tickets exist.

The **CRD Custodian** is an AI agent (Claude claude-opus-4-6) that:
- Generates the Critical Requirements Document (CRD) in MDX format
- Decomposes the project into Sprints + Components using TDD-first ISC writing
- Analyses change requests with full cost / timeline / risk / tooling impact

---

## Repository Layout

```
Programmatic-PM/
├── CLAUDE.md                         ← this file
├── README.md                         ← user-facing documentation
├── CRD.md                            ← system's own Critical Requirements Document
├── .env.example                      ← required env vars (copy to .env)
├── start.sh                          ← one-command local dev startup
├── deploy.sh                         ← one-command VPS deploy
├── docker-compose.yml                ← production Docker Compose
│
├── backend/
│   ├── main.py                       ← FastAPI app, CORS, router registration
│   ├── database.py                   ← SQLAlchemy engine (DATABASE_URL from env)
│   ├── models.py                     ← All SQLAlchemy ORM models
│   ├── schemas.py                    ← Pydantic request/response schemas
│   ├── seed.py                       ← Demo data seeder (run once on fresh DB)
│   ├── requirements.txt
│   ├── Dockerfile
│   ├── agents/
│   │   └── crd_custodian.py          ← CRD Custodian Claude agent (tool-use)
│   └── routers/
│       ├── projects.py               ← Project + Sprint CRUD
│       ├── components.py             ← Component CRUD + dependency/ticket gating
│       ├── agents.py                 ← Agent CRUD
│       ├── tickets.py                ← Ticket create + resolve
│       └── custodian.py              ← CRD Custodian API endpoints
│
└── frontend/
    ├── Dockerfile                    ← Multi-stage: node build → nginx serve
    ├── nginx-frontend.conf           ← SPA routing + /api/ proxy
    └── src/
        ├── api/client.ts             ← All Axios API calls (single source of truth)
        ├── types/index.ts            ← Shared TypeScript types
        ├── App.tsx                   ← React Router root
        ├── components/
        │   ├── ComponentNode.tsx     ← React Flow node (status color + agents)
        │   ├── ProjectGraph.tsx      ← Swim lane DAG graph (edge states)
        │   ├── ComponentPanel.tsx    ← Side panel: detail, status, tickets
        │   ├── CreateComponentModal.tsx
        │   └── CustodianPanel.tsx    ← CRD Custodian UI (4 sub-tabs)
        └── pages/
            ├── Dashboard.tsx         ← Project list
            └── ProjectView.tsx       ← Graph + CRD + Agents + Custodian tabs
```

---

## Dev Commands

### Local Development (fastest path)
```bash
bash start.sh
# Backend:  http://localhost:8000
# API docs: http://localhost:8000/docs
# Frontend: http://localhost:5173
```

### Backend only
```bash
cd backend
source .venv/bin/activate          # or: python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt    # first time
python seed.py                     # first time — seeds demo project
uvicorn main:app --reload --port 8000
```

### Frontend only
```bash
cd frontend
npm install                        # first time
npm run dev                        # dev server on :5173
npm run build                      # production build (check for TS errors)
npm run lint                       # ESLint
```

### Docker (production-equivalent)
```bash
cp .env.example .env               # then edit: add ANTHROPIC_API_KEY
docker compose up --build          # builds + starts backend + frontend
docker compose logs -f             # tail logs
docker compose down                # stop
```

### VPS Deploy
```bash
bash deploy.sh YOUR_VPS_IP         # SSH_USER=ubuntu bash deploy.sh IP  for non-root
```

---

## Key Conventions

### Backend

- **All new routes** go in `backend/routers/`. Register the router in `main.py`.
- **All models** go in `backend/models.py`. Run `Base.metadata.create_all()` is called on startup — SQLite handles migrations automatically for additive changes. For breaking schema changes, drop the DB and re-seed.
- **Pydantic schemas** go in `backend/schemas.py`. Use `model_config = {"from_attributes": True}` on all read schemas.
- **The Custodian agent** (`backend/agents/crd_custodian.py`) always uses Claude tool-use for structured output — never parse free-text responses. Add new capabilities as new tools with explicit `input_schema`.
- **Environment variables**: `DATABASE_URL`, `ANTHROPIC_API_KEY`, `CORS_ORIGINS` — all read via `os.getenv()`. Loaded from `.env` in dev via `python-dotenv`.

### Frontend

- **All API calls** go in `frontend/src/api/client.ts` — never call `axios` directly in components.
- **All types** go in `frontend/src/types/index.ts` — keep in sync with backend schemas.
- **Styling**: Tailwind CSS v4 utility classes only. Dark theme (`bg-slate-950` base). No component library.
- **Graph edges** are styled via CSS class names (`edge-fulfilled`, `edge-in_progress`, `edge-blocked`, `edge-pending`) defined in `src/index.css`.
- **TypeScript**: strict mode — no unused imports (TS6133 is an error, not a warning). Always run `npm run build` to verify before committing.

### Git

- Branch: `claude/programmatic-project-management-yYR3k`
- Commit messages: conventional — `feat:`, `fix:`, `chore:`, `docs:`
- Never commit `.env` (contains `ANTHROPIC_API_KEY`)
- Never commit `__pycache__`, `.venv`, `node_modules`, `dist`

---

## Data Model (Quick Reference)

```
Project
  └── Sprint (ordered phase, order: 0, 1, 2…)
        └── Component  ← the smart contract unit
              ├── ideal_state_condition  ← binary ISC (the "passing test")
              ├── status: pending | in_progress | blocked | fulfilled
              ├── position_x, position_y  ← graph layout (drag-to-persist)
              ├── [ComponentAgent]  → Agent (human | ai)
              ├── [ComponentDependency]  → upstream Components (DAG)
              └── [Ticket]  ← roadblocks (open blocks fulfillment)

CRDVersion   ← immutable snapshot of the CRD at a point in time
ChangeRequest ← proposed CRD change + full impact analysis from Custodian
```

---

## Business Rules (Enforced at API Layer)

| Rule | Where enforced |
|------|----------------|
| Component cannot start if any dependency is not `fulfilled` | `PATCH /components/:id/status` in `routers/components.py` |
| Component cannot be `fulfilled` if it has open tickets | Same endpoint |
| Creating a Ticket auto-moves Component to `blocked` | `POST /tickets` in `routers/tickets.py` |
| Resolving the last open Ticket auto-moves Component back to `in_progress` | `PATCH /tickets/:id/resolve` |
| CRD change requests are auto-analysed by the Custodian on submission | `POST /custodian/change-requests` |

---

## CRD Custodian — Prompting Principles

When extending the Custodian agent (`agents/crd_custodian.py`):

1. **Always use tool-use** — define a tool with explicit `input_schema`, use `tool_choice: {"type": "tool", "name": "..."}` to force the call.
2. **System prompt** (`CUSTODIAN_SYSTEM`) establishes the Custodian's identity. Do not duplicate identity text in individual prompts.
3. **ISC format** — always enforce: `GIVEN [precondition], WHEN [action], THEN [measurable result]`
4. **Reverse-engineering principle** — prompts should instruct the agent to start from the desired outcome and work backwards.
5. **Zero-trust framing** — for change analysis, instruct the agent to assume ripple effects exist until proven otherwise.
