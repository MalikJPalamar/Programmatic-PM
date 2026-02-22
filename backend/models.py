from datetime import datetime
from sqlalchemy import (
    Column, String, Text, Integer, Float, Boolean,
    ForeignKey, DateTime, Enum as SAEnum
)
from sqlalchemy.orm import relationship
import enum
import uuid

from database import Base


def new_id():
    return str(uuid.uuid4())


# ── Enums ──────────────────────────────────────────────────────────────────

class ComponentStatus(str, enum.Enum):
    pending = "pending"
    in_progress = "in_progress"
    blocked = "blocked"
    fulfilled = "fulfilled"


class AgentType(str, enum.Enum):
    human = "human"
    ai = "ai"


class TicketSeverity(str, enum.Enum):
    low = "low"
    medium = "medium"
    high = "high"
    critical = "critical"


class TicketStatus(str, enum.Enum):
    open = "open"
    resolved = "resolved"


class ProjectStatus(str, enum.Enum):
    active = "active"
    completed = "completed"
    on_hold = "on_hold"


class SprintStatus(str, enum.Enum):
    pending = "pending"
    active = "active"
    completed = "completed"


# ── Models ─────────────────────────────────────────────────────────────────

class Project(Base):
    __tablename__ = "projects"

    id = Column(String, primary_key=True, default=new_id)
    name = Column(String, nullable=False)
    description = Column(Text, default="")
    crd_content = Column(Text, default="")
    status = Column(SAEnum(ProjectStatus), default=ProjectStatus.active)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    sprints = relationship("Sprint", back_populates="project", cascade="all, delete-orphan")
    components = relationship("Component", back_populates="project", cascade="all, delete-orphan")


class Sprint(Base):
    __tablename__ = "sprints"

    id = Column(String, primary_key=True, default=new_id)
    project_id = Column(String, ForeignKey("projects.id"), nullable=False)
    name = Column(String, nullable=False)
    description = Column(Text, default="")
    order = Column(Integer, default=0)
    status = Column(SAEnum(SprintStatus), default=SprintStatus.pending)
    created_at = Column(DateTime, default=datetime.utcnow)

    project = relationship("Project", back_populates="sprints")
    components = relationship("Component", back_populates="sprint", cascade="all, delete-orphan")


class Agent(Base):
    __tablename__ = "agents"

    id = Column(String, primary_key=True, default=new_id)
    name = Column(String, nullable=False)
    type = Column(SAEnum(AgentType), default=AgentType.human)
    color = Column(String, default="#6366f1")  # indigo default
    created_at = Column(DateTime, default=datetime.utcnow)

    component_assignments = relationship("ComponentAgent", back_populates="agent")


class Component(Base):
    """The smart contract unit."""
    __tablename__ = "components"

    id = Column(String, primary_key=True, default=new_id)
    sprint_id = Column(String, ForeignKey("sprints.id"), nullable=False)
    project_id = Column(String, ForeignKey("projects.id"), nullable=False)
    name = Column(String, nullable=False)
    description = Column(Text, default="")
    ideal_state_condition = Column(Text, nullable=False)  # The binary "done" statement
    status = Column(SAEnum(ComponentStatus), default=ComponentStatus.pending)
    # Graph layout hints (set by frontend drag-and-drop or auto-layout)
    position_x = Column(Float, default=0.0)
    position_y = Column(Float, default=0.0)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    sprint = relationship("Sprint", back_populates="components")
    project = relationship("Project", back_populates="components")
    agents = relationship("ComponentAgent", back_populates="component", cascade="all, delete-orphan")
    tickets = relationship("Ticket", back_populates="component", cascade="all, delete-orphan")

    # Dependencies: this component depends_on other components
    dependencies = relationship(
        "ComponentDependency",
        foreign_keys="ComponentDependency.component_id",
        back_populates="component",
        cascade="all, delete-orphan",
    )
    # Reverse: which components depend on this one
    dependents = relationship(
        "ComponentDependency",
        foreign_keys="ComponentDependency.depends_on_component_id",
        back_populates="depends_on_component",
        cascade="all, delete-orphan",
    )


class ComponentAgent(Base):
    """Junction: which agents are assigned to which component."""
    __tablename__ = "component_agents"

    component_id = Column(String, ForeignKey("components.id"), primary_key=True)
    agent_id = Column(String, ForeignKey("agents.id"), primary_key=True)

    component = relationship("Component", back_populates="agents")
    agent = relationship("Agent", back_populates="component_assignments")


class ComponentDependency(Base):
    """DAG edge: component_id depends on depends_on_component_id."""
    __tablename__ = "component_dependencies"

    component_id = Column(String, ForeignKey("components.id"), primary_key=True)
    depends_on_component_id = Column(String, ForeignKey("components.id"), primary_key=True)

    component = relationship(
        "Component",
        foreign_keys=[component_id],
        back_populates="dependencies",
    )
    depends_on_component = relationship(
        "Component",
        foreign_keys=[depends_on_component_id],
        back_populates="dependents",
    )


class Ticket(Base):
    """Roadblock on a component."""
    __tablename__ = "tickets"

    id = Column(String, primary_key=True, default=new_id)
    component_id = Column(String, ForeignKey("components.id"), nullable=False)
    title = Column(String, nullable=False)
    description = Column(Text, default="")
    severity = Column(SAEnum(TicketSeverity), default=TicketSeverity.medium)
    status = Column(SAEnum(TicketStatus), default=TicketStatus.open)
    created_at = Column(DateTime, default=datetime.utcnow)
    resolved_at = Column(DateTime, nullable=True)

    component = relationship("Component", back_populates="tickets")
