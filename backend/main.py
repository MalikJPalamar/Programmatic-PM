from dotenv import load_dotenv
load_dotenv()  # loads .env from cwd — no-op in Docker (env vars passed directly)

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import engine
from models import Base
from routers import projects, components, agents, tickets, custodian

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Programmatic PM API",
    description="Smart-contract-based project management — every task is a fulfillable contract.",
    version="0.1.0",
)

import os
_cors_origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:3000").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(projects.router)
app.include_router(components.router)
app.include_router(agents.router)
app.include_router(tickets.router)
app.include_router(custodian.router)


@app.get("/health")
def health():
    return {"status": "ok", "version": "0.1.0"}
