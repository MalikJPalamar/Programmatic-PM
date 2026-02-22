# Critical Requirements Document (CRD)
## Programmatic Project Management Tool
**Version:** 0.1.0-prototype
**Date:** 2026-02-22
**Status:** Active

---

## 1. Problem Statement

Existing project management tools (Linear, ClickUp, Monday) suffer from:
- Context loss between handoffs — rich verbal/whiteboard context never makes it into the tool
- No enforced dependency gates — tasks are marked done without upstream conditions actually being met
- Passive tracking — tools report state but do not enforce contract fulfillment
- Human-only workflows — no native model for AI agents as first-class participants

---

## 2. Core Mental Model

### 2.1 Smart Contract Principle
Every task unit (called a **Component**) is a **smart contract**:
- It has an **Ideal State Condition (ISC)** — a binary, unambiguous statement of what "done" means
- It can only be marked `fulfilled` when its ISC is verified as met
- It can only be **started** when all dependency Components are `fulfilled`
- Trust is irrelevant — the condition is either met or it is not

### 2.2 Entity Hierarchy
```
Project
  └── Sprint (ordered phase)
        └── Component (smart contract unit)
              ├── Ideal State Condition (binary)
              ├── Assigned Agents (human or AI)
              ├── Dependencies → other Components
              └── Tickets (roadblocks)
```

### 2.3 Component Lifecycle
```
pending → in_progress → fulfilled
                ↓
            blocked (ticket created) → in_progress (ticket resolved)
```

---

## 3. Functional Requirements

### FR-1: Project Management
- FR-1.1: Create, read, update projects with name, description, and CRD content
- FR-1.2: A project has one or more Sprints (ordered phases)
- FR-1.3: Project status is derived: all Components fulfilled = project complete

### FR-2: Component (Smart Contract) Management
- FR-2.1: Create Components within a Sprint with: name, description, Ideal State Condition
- FR-2.2: Assign one or more Agents to a Component
- FR-2.3: Define inter-Component dependencies (DAG — Directed Acyclic Graph)
- FR-2.4: Component status transitions:
  - `pending` → `in_progress` (only if all dependency Components are `fulfilled`)
  - `in_progress` → `fulfilled` (only if ISC is confirmed met)
  - `in_progress` → `blocked` (ticket created)
  - `blocked` → `in_progress` (ticket resolved)
- FR-2.5: Fulfillment is binary — no partial credit

### FR-3: Agent Management
- FR-3.1: Agents have: name, type (human | ai), color/avatar identifier
- FR-3.2: Agents can be assigned to multiple Components across projects
- FR-3.3: An Agent's workload is visible from their Component assignments

### FR-4: Ticket (Roadblock) System
- FR-4.1: A Ticket represents a blocker on a Component
- FR-4.2: Tickets have: title, description, severity (low | medium | high | critical), status (open | resolved)
- FR-4.3: Creating a Ticket on a Component automatically transitions that Component to `blocked`
- FR-4.4: Resolving the last open Ticket transitions the Component back to `in_progress`
- FR-4.5: Tickets reference the source requirement (from CRD/PRD) when applicable

### FR-5: Visualization (Swim Lane Graph)
- FR-5.1: Display Components as nodes in a directed graph
- FR-5.2: Swim lanes organized by Sprint (horizontal bands)
- FR-5.3: Dependency edges rendered by Component status:
  - **Solid line** — upstream dependency is `fulfilled`
  - **Dashed line** — upstream dependency is `in_progress`
  - **Broken/red line** — upstream dependency is `blocked`
- FR-5.4: Node color encodes Component status:
  - Grey — `pending`
  - Blue — `in_progress`
  - Red — `blocked`
  - Green — `fulfilled`
- FR-5.5: Each node displays: Component name, assigned Agent names, ISC snippet
- FR-5.6: Clicking a node opens the Component detail panel

---

## 4. Non-Functional Requirements

- NFR-1: Prototype must run locally with zero cloud dependencies
- NFR-2: Open source stack only
- NFR-3: Single command startup (dev mode)
- NFR-4: API-first backend — UI is a client to the REST API
- NFR-5: No authentication in prototype (single-user local tool)

---

## 5. Technology Stack (Prototype)

| Layer | Choice | Rationale |
|-------|--------|-----------|
| Backend | Python 3.11 + FastAPI | Minimal boilerplate, auto-docs at /docs |
| Database | SQLite via SQLAlchemy | Zero config, file-based, portable |
| Frontend | React 18 + Vite | Fast dev cycle |
| Graph | React Flow | Purpose-built for node/edge DAG UIs |
| Styling | Tailwind CSS | Utility-first, no component library lock-in |
| API client | Axios | Simple HTTP, typed with TypeScript |

---

## 6. Data Model

```
Project
  id, name, description, crd_content, status, created_at

Sprint
  id, project_id, name, description, order, status

Component
  id, sprint_id, project_id, name, description
  ideal_state_condition  (text — the binary "done" statement)
  status  [pending | in_progress | blocked | fulfilled]
  position_x, position_y  (graph layout hint)
  created_at, updated_at

Agent
  id, name, type  [human | ai], color

ComponentAgent  (junction)
  component_id, agent_id

ComponentDependency  (DAG edges)
  component_id, depends_on_component_id

Ticket
  id, component_id, title, description
  severity  [low | medium | high | critical]
  status  [open | resolved]
  created_at, resolved_at
```

---

## 7. Ideal State Conditions — Authoring Guide

An ISC must be:
- **Binary**: "The API returns HTTP 200 with a valid JWT" ✓ vs "Auth works" ✗
- **Verifiable**: Observable by any agent without subjective interpretation
- **Scoped**: Covers exactly this Component, not its downstream effects
- **Present-tense statement**: "The CI pipeline passes all tests with zero failures" ✓

---

## 8. Out of Scope (Prototype v0.1)

- Authentication / multi-tenant
- Real-time collaboration (WebSockets)
- AI agent execution engine
- Email / Slack notifications
- Time tracking
- File attachments
- Audit log

---

## 9. Success Criteria for Prototype

- [ ] A project with 3+ sprints and 10+ components can be created via UI
- [ ] Dependencies between components are enforced (cannot start if deps not fulfilled)
- [ ] Graph renders with correct edge styles (solid/dashed/broken)
- [ ] Tickets block components and are resolvable
- [ ] Seed data demonstrates a realistic project end-to-end
