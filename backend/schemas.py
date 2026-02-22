from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field
from models import ComponentStatus, AgentType, TicketSeverity, TicketStatus, ProjectStatus, SprintStatus


# ── Agent ──────────────────────────────────────────────────────────────────

class AgentCreate(BaseModel):
    name: str
    type: AgentType = AgentType.human
    color: str = "#6366f1"


class AgentRead(BaseModel):
    id: str
    name: str
    type: AgentType
    color: str
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Ticket ─────────────────────────────────────────────────────────────────

class TicketCreate(BaseModel):
    title: str
    description: str = ""
    severity: TicketSeverity = TicketSeverity.medium


class TicketRead(BaseModel):
    id: str
    component_id: str
    title: str
    description: str
    severity: TicketSeverity
    status: TicketStatus
    created_at: datetime
    resolved_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


# ── Component ──────────────────────────────────────────────────────────────

class ComponentCreate(BaseModel):
    sprint_id: str
    name: str
    description: str = ""
    ideal_state_condition: str
    agent_ids: List[str] = Field(default_factory=list)
    depends_on: List[str] = Field(default_factory=list)  # component ids
    position_x: float = 0.0
    position_y: float = 0.0


class ComponentUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    ideal_state_condition: Optional[str] = None
    agent_ids: Optional[List[str]] = None
    depends_on: Optional[List[str]] = None
    position_x: Optional[float] = None
    position_y: Optional[float] = None


class ComponentStatusUpdate(BaseModel):
    status: ComponentStatus


class ComponentRead(BaseModel):
    id: str
    sprint_id: str
    project_id: str
    name: str
    description: str
    ideal_state_condition: str
    status: ComponentStatus
    complexity: str = ""
    first_principles_rationale: str = ""
    position_x: float
    position_y: float
    created_at: datetime
    updated_at: datetime
    agents: List[AgentRead] = []
    depends_on: List[str] = []  # list of component ids
    tickets: List[TicketRead] = []

    model_config = {"from_attributes": True}


# ── Sprint ─────────────────────────────────────────────────────────────────

class SprintCreate(BaseModel):
    name: str
    description: str = ""
    order: int = 0


class SprintRead(BaseModel):
    id: str
    project_id: str
    name: str
    description: str
    rationale: str = ""
    order: int
    status: SprintStatus
    created_at: datetime
    components: List[ComponentRead] = []

    model_config = {"from_attributes": True}


# ── Project ────────────────────────────────────────────────────────────────

class ProjectCreate(BaseModel):
    name: str
    description: str = ""
    crd_content: str = ""


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    crd_content: Optional[str] = None
    status: Optional[ProjectStatus] = None


class ProjectRead(BaseModel):
    id: str
    name: str
    description: str
    crd_content: str
    status: ProjectStatus
    created_at: datetime
    updated_at: datetime
    sprints: List[SprintRead] = []

    model_config = {"from_attributes": True}


class ProjectSummary(BaseModel):
    id: str
    name: str
    description: str
    status: ProjectStatus
    created_at: datetime
    sprint_count: int = 0
    component_count: int = 0
    fulfilled_count: int = 0

    model_config = {"from_attributes": True}
