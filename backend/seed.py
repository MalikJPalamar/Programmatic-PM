"""Seed the database with a realistic demo project."""
import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from database import engine, SessionLocal
from models import Base, Project, Sprint, Agent, Component, ComponentAgent, ComponentDependency, AgentType

Base.metadata.create_all(bind=engine)
db = SessionLocal()

# ── Agents ──────────────────────────────────────────────────────────────────
agents = [
    Agent(name="Alice Chen", type=AgentType.human, color="#6366f1"),
    Agent(name="Bob Mwangi", type=AgentType.human, color="#f59e0b"),
    Agent(name="Clara Ortiz", type=AgentType.human, color="#10b981"),
    Agent(name="AI-Planner", type=AgentType.ai, color="#3b82f6"),
    Agent(name="AI-Coder", type=AgentType.ai, color="#8b5cf6"),
]
for a in agents:
    db.add(a)
db.flush()
alice, bob, clara, ai_planner, ai_coder = agents

# ── Project ──────────────────────────────────────────────────────────────────
project = Project(
    name="Auth & User Profile Feature",
    description="Add authentication, user profiles, and settings to the platform.",
    crd_content="""# CRD — Auth & User Profile Feature

## Outcome
Users can register, log in, manage their profile, and update settings securely.

## Ideal Final State
- JWT-based auth flow working end-to-end
- Profile CRUD API live and tested
- Frontend auth screens integrated
- All tests passing in CI
""",
)
db.add(project)
db.flush()

# ── Sprints ──────────────────────────────────────────────────────────────────
s1 = Sprint(project_id=project.id, name="Sprint 1 — Foundation", order=0)
s2 = Sprint(project_id=project.id, name="Sprint 2 — Core API", order=1)
s3 = Sprint(project_id=project.id, name="Sprint 3 — Frontend", order=2)
for s in [s1, s2, s3]:
    db.add(s)
db.flush()

# ── Components ────────────────────────────────────────────────────────────────
# Sprint 1
c_prd = Component(
    sprint_id=s1.id, project_id=project.id,
    name="Define PRD & Acceptance Criteria",
    description="Document all requirements, edge cases, and acceptance criteria.",
    ideal_state_condition="PRD is approved by all stakeholders and acceptance criteria are documented in the repo.",
    position_x=50, position_y=80,
)
c_db = Component(
    sprint_id=s1.id, project_id=project.id,
    name="Database Schema Design",
    description="Design users, sessions, and profiles tables.",
    ideal_state_condition="Schema migration runs successfully on a fresh DB with zero errors; reviewed and approved.",
    position_x=350, position_y=80,
)
c_env = Component(
    sprint_id=s1.id, project_id=project.id,
    name="Dev Environment Setup",
    description="Docker compose, env vars, local dev scripts.",
    ideal_state_condition="Any team member can run `docker compose up` and reach the API at localhost:8000 within 5 minutes.",
    position_x=650, position_y=80,
)

# Sprint 2
c_reg = Component(
    sprint_id=s2.id, project_id=project.id,
    name="User Registration API",
    description="POST /auth/register — validate, hash password, create user.",
    ideal_state_condition="POST /auth/register returns 201 with user object; duplicate email returns 409; all edge cases covered by tests.",
    position_x=50, position_y=300,
)
c_login = Component(
    sprint_id=s2.id, project_id=project.id,
    name="Login & JWT Issuance",
    description="POST /auth/login — verify credentials, issue JWT access + refresh tokens.",
    ideal_state_condition="POST /auth/login returns signed JWT; invalid credentials return 401; token expiry tested.",
    position_x=350, position_y=300,
)
c_profile = Component(
    sprint_id=s2.id, project_id=project.id,
    name="Profile CRUD API",
    description="GET/PATCH /users/:id/profile — read and update profile fields.",
    ideal_state_condition="PATCH /users/:id/profile updates fields and returns updated object; unauthenticated requests return 401.",
    position_x=650, position_y=300,
)
c_ci = Component(
    sprint_id=s2.id, project_id=project.id,
    name="CI Pipeline",
    description="GitHub Actions: lint, test, build on every PR.",
    ideal_state_condition="CI runs on every PR; all tests pass; pipeline fails the PR if any test or lint check fails.",
    position_x=950, position_y=300,
)

# Sprint 3
c_ui_auth = Component(
    sprint_id=s3.id, project_id=project.id,
    name="Auth UI (Login + Register)",
    description="React screens for login and registration with form validation.",
    ideal_state_condition="Users can register and log in via the UI; JWT stored in httpOnly cookie; error states shown correctly.",
    position_x=200, position_y=520,
)
c_ui_profile = Component(
    sprint_id=s3.id, project_id=project.id,
    name="Profile Settings UI",
    description="React screen for viewing and editing user profile.",
    ideal_state_condition="Authenticated users can view and update their profile; changes persist after page refresh.",
    position_x=650, position_y=520,
)
c_e2e = Component(
    sprint_id=s3.id, project_id=project.id,
    name="End-to-End Tests",
    description="Playwright tests covering full auth + profile flows.",
    ideal_state_condition="All E2E test scenarios pass in CI with zero flakes over 3 consecutive runs.",
    position_x=950, position_y=520,
)

all_components = [c_prd, c_db, c_env, c_reg, c_login, c_profile, c_ci, c_ui_auth, c_ui_profile, c_e2e]
for c in all_components:
    db.add(c)
db.flush()

# ── Agent Assignments ─────────────────────────────────────────────────────────
assignments = [
    (c_prd, [alice, ai_planner]),
    (c_db, [bob, ai_planner]),
    (c_env, [bob]),
    (c_reg, [ai_coder, alice]),
    (c_login, [ai_coder]),
    (c_profile, [ai_coder, clara]),
    (c_ci, [bob]),
    (c_ui_auth, [clara, ai_coder]),
    (c_ui_profile, [clara]),
    (c_e2e, [alice, ai_coder]),
]
for comp, ag_list in assignments:
    for ag in ag_list:
        db.add(ComponentAgent(component_id=comp.id, agent_id=ag.id))

# ── Dependencies ──────────────────────────────────────────────────────────────
deps = [
    (c_db, c_prd),        # DB schema depends on PRD
    (c_reg, c_db),        # Registration depends on DB schema
    (c_reg, c_env),       # Registration depends on env setup
    (c_login, c_reg),     # Login depends on registration
    (c_profile, c_db),    # Profile depends on DB schema
    (c_profile, c_login), # Profile depends on login (auth middleware)
    (c_ci, c_env),        # CI depends on env setup
    (c_ui_auth, c_login), # Auth UI depends on login API
    (c_ui_profile, c_profile),  # Profile UI depends on profile API
    (c_ui_profile, c_ui_auth),  # Profile UI depends on auth UI (auth gate)
    (c_e2e, c_ui_auth),   # E2E depends on auth UI
    (c_e2e, c_ui_profile),# E2E depends on profile UI
    (c_e2e, c_ci),        # E2E depends on CI
]
for component, depends_on in deps:
    db.add(ComponentDependency(
        component_id=component.id,
        depends_on_component_id=depends_on.id,
    ))

# ── Set some statuses for demo realism ───────────────────────────────────────
from models import ComponentStatus
c_prd.status = ComponentStatus.fulfilled
c_env.status = ComponentStatus.fulfilled
c_db.status = ComponentStatus.fulfilled
c_reg.status = ComponentStatus.in_progress
c_login.status = ComponentStatus.pending
c_profile.status = ComponentStatus.pending
c_ci.status = ComponentStatus.in_progress

# Add a demo ticket on c_reg
from models import Ticket, TicketSeverity, TicketStatus
ticket = Ticket(
    component_id=c_reg.id,
    title="Password hashing algorithm not agreed upon",
    description="Team needs to decide: bcrypt vs argon2. Blocked until decision is made in PRD.",
    severity=TicketSeverity.high,
    status=TicketStatus.open,
)
db.add(ticket)
c_reg.status = ComponentStatus.blocked  # ticket blocks it

db.commit()
print("✓ Seed data created.")
print(f"  Project ID: {project.id}")
print(f"  Agents: {', '.join(a.name for a in agents)}")
print(f"  Components: {len(all_components)}")
