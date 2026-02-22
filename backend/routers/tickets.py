from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import Ticket, Component, ComponentStatus, TicketStatus
from schemas import TicketCreate, TicketRead

router = APIRouter(prefix="/components/{component_id}/tickets", tags=["tickets"])


def _get_component(component_id: str, db: Session) -> Component:
    comp = db.query(Component).filter(Component.id == component_id).first()
    if not comp:
        raise HTTPException(status_code=404, detail="Component not found")
    return comp


@router.get("/", response_model=list[TicketRead])
def list_tickets(component_id: str, db: Session = Depends(get_db)):
    _get_component(component_id, db)
    return db.query(Ticket).filter(Ticket.component_id == component_id).all()


@router.post("/", response_model=TicketRead, status_code=201)
def create_ticket(component_id: str, body: TicketCreate, db: Session = Depends(get_db)):
    comp = _get_component(component_id, db)
    ticket = Ticket(component_id=component_id, **body.model_dump())
    db.add(ticket)
    # Opening a ticket blocks the component
    comp.status = ComponentStatus.blocked
    db.commit()
    db.refresh(ticket)
    return ticket


@router.patch("/{ticket_id}/resolve", response_model=TicketRead)
def resolve_ticket(component_id: str, ticket_id: str, db: Session = Depends(get_db)):
    comp = _get_component(component_id, db)
    ticket = db.query(Ticket).filter(
        Ticket.id == ticket_id, Ticket.component_id == component_id
    ).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    if ticket.status == TicketStatus.resolved:
        raise HTTPException(status_code=400, detail="Ticket already resolved")

    ticket.status = TicketStatus.resolved
    ticket.resolved_at = datetime.utcnow()
    db.flush()

    # If no more open tickets, unblock the component.
    # Move to in_progress only if all dependencies are already fulfilled;
    # otherwise move back to pending (dependency gate must still be respected).
    open_count = db.query(Ticket).filter(
        Ticket.component_id == component_id,
        Ticket.status == TicketStatus.open,
    ).count()
    if open_count == 0 and comp.status == ComponentStatus.blocked:
        all_deps_fulfilled = all(
            dep.depends_on_component.status == ComponentStatus.fulfilled
            for dep in comp.dependencies
        )
        comp.status = ComponentStatus.in_progress if all_deps_fulfilled else ComponentStatus.pending

    db.commit()
    db.refresh(ticket)
    return ticket
