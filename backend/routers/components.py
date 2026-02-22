from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import (
    Component, ComponentAgent, ComponentDependency,
    Agent, Sprint, ComponentStatus, Ticket, TicketStatus,
)
from schemas import ComponentCreate, ComponentUpdate, ComponentRead, ComponentStatusUpdate

router = APIRouter(prefix="/projects/{project_id}/components", tags=["components"])


def _build_read(comp: Component) -> ComponentRead:
    return ComponentRead(
        id=comp.id,
        sprint_id=comp.sprint_id,
        project_id=comp.project_id,
        name=comp.name,
        description=comp.description,
        ideal_state_condition=comp.ideal_state_condition,
        status=comp.status,
        complexity=comp.complexity or "",
        first_principles_rationale=comp.first_principles_rationale or "",
        position_x=comp.position_x,
        position_y=comp.position_y,
        created_at=comp.created_at,
        updated_at=comp.updated_at,
        agents=[ca.agent for ca in comp.agents],
        depends_on=[d.depends_on_component_id for d in comp.dependencies],
        tickets=comp.tickets,
    )


@router.get("/", response_model=list[ComponentRead])
def list_components(project_id: str, db: Session = Depends(get_db)):
    comps = db.query(Component).filter(Component.project_id == project_id).all()
    return [_build_read(c) for c in comps]


@router.post("/", response_model=ComponentRead, status_code=201)
def create_component(project_id: str, body: ComponentCreate, db: Session = Depends(get_db)):
    sprint = db.query(Sprint).filter(Sprint.id == body.sprint_id).first()
    if not sprint or sprint.project_id != project_id:
        raise HTTPException(status_code=404, detail="Sprint not found in this project")

    comp = Component(
        sprint_id=body.sprint_id,
        project_id=project_id,
        name=body.name,
        description=body.description,
        ideal_state_condition=body.ideal_state_condition,
        position_x=body.position_x,
        position_y=body.position_y,
    )
    db.add(comp)
    db.flush()  # get comp.id

    # Assign agents
    for agent_id in body.agent_ids:
        agent = db.query(Agent).filter(Agent.id == agent_id).first()
        if not agent:
            raise HTTPException(status_code=404, detail=f"Agent {agent_id} not found")
        db.add(ComponentAgent(component_id=comp.id, agent_id=agent_id))

    # Set dependencies
    for dep_id in body.depends_on:
        dep = db.query(Component).filter(Component.id == dep_id, Component.project_id == project_id).first()
        if not dep:
            raise HTTPException(status_code=404, detail=f"Dependency component {dep_id} not found")
        db.add(ComponentDependency(component_id=comp.id, depends_on_component_id=dep_id))

    db.commit()
    db.refresh(comp)
    return _build_read(comp)


@router.get("/{component_id}", response_model=ComponentRead)
def get_component(project_id: str, component_id: str, db: Session = Depends(get_db)):
    comp = db.query(Component).filter(
        Component.id == component_id, Component.project_id == project_id
    ).first()
    if not comp:
        raise HTTPException(status_code=404, detail="Component not found")
    return _build_read(comp)


@router.patch("/{component_id}", response_model=ComponentRead)
def update_component(project_id: str, component_id: str, body: ComponentUpdate, db: Session = Depends(get_db)):
    comp = db.query(Component).filter(
        Component.id == component_id, Component.project_id == project_id
    ).first()
    if not comp:
        raise HTTPException(status_code=404, detail="Component not found")

    if body.name is not None:
        comp.name = body.name
    if body.description is not None:
        comp.description = body.description
    if body.ideal_state_condition is not None:
        comp.ideal_state_condition = body.ideal_state_condition
    if body.position_x is not None:
        comp.position_x = body.position_x
    if body.position_y is not None:
        comp.position_y = body.position_y

    if body.agent_ids is not None:
        db.query(ComponentAgent).filter(ComponentAgent.component_id == comp.id).delete()
        for agent_id in body.agent_ids:
            agent = db.query(Agent).filter(Agent.id == agent_id).first()
            if not agent:
                raise HTTPException(status_code=404, detail=f"Agent {agent_id} not found")
            db.add(ComponentAgent(component_id=comp.id, agent_id=agent_id))

    if body.depends_on is not None:
        db.query(ComponentDependency).filter(ComponentDependency.component_id == comp.id).delete()
        for dep_id in body.depends_on:
            dep = db.query(Component).filter(Component.id == dep_id, Component.project_id == project_id).first()
            if not dep:
                raise HTTPException(status_code=404, detail=f"Dependency component {dep_id} not found")
            db.add(ComponentDependency(component_id=comp.id, depends_on_component_id=dep_id))

    db.commit()
    db.refresh(comp)
    return _build_read(comp)


@router.patch("/{component_id}/status", response_model=ComponentRead)
def update_component_status(
    project_id: str, component_id: str, body: ComponentStatusUpdate, db: Session = Depends(get_db)
):
    comp = db.query(Component).filter(
        Component.id == component_id, Component.project_id == project_id
    ).first()
    if not comp:
        raise HTTPException(status_code=404, detail="Component not found")

    new_status = body.status

    # Gate: can only move to in_progress if all dependencies are fulfilled
    if new_status == ComponentStatus.in_progress:
        for dep in comp.dependencies:
            dep_comp = db.query(Component).filter(Component.id == dep.depends_on_component_id).first()
            if dep_comp and dep_comp.status != ComponentStatus.fulfilled:
                raise HTTPException(
                    status_code=400,
                    detail=f"Dependency '{dep_comp.name}' is not fulfilled yet. "
                           "All dependencies must be fulfilled before starting this component.",
                )

    # Gate: can only fulfill if no open tickets
    if new_status == ComponentStatus.fulfilled:
        open_tickets = db.query(Ticket).filter(
            Ticket.component_id == component_id,
            Ticket.status == TicketStatus.open,
        ).count()
        if open_tickets > 0:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot fulfill component: {open_tickets} open ticket(s) must be resolved first.",
            )

    comp.status = new_status
    db.commit()
    db.refresh(comp)
    return _build_read(comp)


@router.delete("/{component_id}", status_code=204)
def delete_component(project_id: str, component_id: str, db: Session = Depends(get_db)):
    comp = db.query(Component).filter(
        Component.id == component_id, Component.project_id == project_id
    ).first()
    if not comp:
        raise HTTPException(status_code=404, detail="Component not found")
    db.delete(comp)
    db.commit()
