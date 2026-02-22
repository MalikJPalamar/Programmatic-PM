from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import Project, Sprint, Component, ComponentStatus
from schemas import (
    ProjectCreate, ProjectUpdate, ProjectRead, ProjectSummary,
    SprintCreate, SprintRead,
)

router = APIRouter(prefix="/projects", tags=["projects"])


# ── Projects ───────────────────────────────────────────────────────────────

@router.get("/", response_model=list[ProjectSummary])
def list_projects(db: Session = Depends(get_db)):
    projects = db.query(Project).order_by(Project.created_at.desc()).all()
    result = []
    for p in projects:
        comps = db.query(Component).filter(Component.project_id == p.id).all()
        fulfilled = sum(1 for c in comps if c.status == ComponentStatus.fulfilled)
        result.append(ProjectSummary(
            id=p.id,
            name=p.name,
            description=p.description,
            status=p.status,
            created_at=p.created_at,
            sprint_count=len(p.sprints),
            component_count=len(comps),
            fulfilled_count=fulfilled,
        ))
    return result


@router.post("/", response_model=ProjectRead, status_code=201)
def create_project(body: ProjectCreate, db: Session = Depends(get_db)):
    project = Project(**body.model_dump())
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@router.get("/{project_id}", response_model=ProjectRead)
def get_project(project_id: str, db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@router.patch("/{project_id}", response_model=ProjectRead)
def update_project(project_id: str, body: ProjectUpdate, db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(project, field, value)
    db.commit()
    db.refresh(project)
    return project


@router.delete("/{project_id}", status_code=204)
def delete_project(project_id: str, db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    db.delete(project)
    db.commit()


# ── Sprints ────────────────────────────────────────────────────────────────

@router.get("/{project_id}/sprints", response_model=list[SprintRead])
def list_sprints(project_id: str, db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return db.query(Sprint).filter(Sprint.project_id == project_id).order_by(Sprint.order).all()


@router.post("/{project_id}/sprints", response_model=SprintRead, status_code=201)
def create_sprint(project_id: str, body: SprintCreate, db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    sprint = Sprint(project_id=project_id, **body.model_dump())
    db.add(sprint)
    db.commit()
    db.refresh(sprint)
    return sprint


@router.delete("/{project_id}/sprints/{sprint_id}", status_code=204)
def delete_sprint(project_id: str, sprint_id: str, db: Session = Depends(get_db)):
    sprint = db.query(Sprint).filter(Sprint.id == sprint_id, Sprint.project_id == project_id).first()
    if not sprint:
        raise HTTPException(status_code=404, detail="Sprint not found")
    db.delete(sprint)
    db.commit()
