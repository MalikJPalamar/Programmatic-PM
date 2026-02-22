# Programmatic PM

> Smart-contract project management — every task is a fulfillable contract.

## Concept

Traditional PM tools (Linear, ClickUp, Monday) are passive recorders. Context falls through the cracks, dependencies are soft, and no one enforces that a task is _actually_ done before the next one starts.

**Programmatic PM** applies the smart-contract principle to project management:

- Every task unit (**Component**) is a contract with a binary **Ideal State Condition (ISC)**
- A component can only be marked `fulfilled` when its ISC is verifiably met
- A component can only _start_ when all its upstream dependencies are `fulfilled`
- Human and AI agents are first-class participants
- Roadblocks create **Tickets** that block progress until resolved
- The visual graph makes the state of every dependency visible at a glance

### Edge / Connection States

| Line style | Meaning |
|------------|---------|
| Solid green | Upstream dependency fulfilled — gate open |
| Dashed blue (animated) | Upstream in progress |
| Dashed red | Upstream blocked — roadblock |
| Faint dotted | Upstream pending — not started |

## Stack

| Layer | Tech |
|-------|------|
| Backend | Python 3 + FastAPI + SQLite (SQLAlchemy) |
| Frontend | React 18 + Vite + TypeScript |
| Graph | React Flow (@xyflow/react) |
| Styling | Tailwind CSS v4 |

## Quick Start

```bash
bash start.sh
```

This will:
1. Create a Python virtualenv and install backend deps
2. Seed the database with a demo project (first run only)
3. Start the FastAPI backend on `:8000`
4. Start the Vite dev server on `:5173`

Open **http://localhost:5173** in your browser.

API docs (auto-generated): **http://localhost:8000/docs**

## Manual Start

**Backend:**
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python seed.py          # first time only
uvicorn main:app --reload --port 8000
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

## Project Structure

```
Programmatic-PM/
├── CRD.md                    # Critical Requirements Document
├── start.sh                  # One-command startup
├── backend/
│   ├── main.py               # FastAPI app + CORS
│   ├── models.py             # SQLAlchemy models (Project, Sprint, Component, Agent, Ticket)
│   ├── schemas.py            # Pydantic request/response schemas
│   ├── database.py           # SQLite engine + session
│   ├── seed.py               # Demo data seeder
│   └── routers/
│       ├── projects.py       # Project + Sprint CRUD
│       ├── components.py     # Component CRUD + status gating
│       ├── agents.py         # Agent CRUD
│       └── tickets.py        # Ticket create + resolve
└── frontend/
    └── src/
        ├── api/client.ts     # Axios API client
        ├── types/index.ts    # Shared TypeScript types
        ├── components/
        │   ├── ComponentNode.tsx       # React Flow node
        │   ├── ProjectGraph.tsx        # Swim lane graph
        │   ├── ComponentPanel.tsx      # Side panel (detail + status + tickets)
        │   └── CreateComponentModal.tsx
        └── pages/
            ├── Dashboard.tsx           # Project list
            └── ProjectView.tsx         # Graph view + tabs
```

## Core Rules (Enforced by API)

1. **Dependency gate**: `PATCH /components/:id/status {status: "in_progress"}` fails if any dependency is not `fulfilled`
2. **Ticket gate**: A component cannot be marked `fulfilled` while it has open tickets
3. **Auto-block**: Creating a ticket on a component automatically moves it to `blocked`
4. **Auto-unblock**: Resolving the last open ticket moves the component back to `in_progress`
