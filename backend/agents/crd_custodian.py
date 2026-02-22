"""
CRD Custodian Agent
-------------------
Uses Claude to:
  1. Generate a CRD in MDX from a project description
  2. Break the CRD into Components (with ISC written in TDD style)
  3. Analyse a proposed change request and calculate impact

All responses that return structured data use Claude tool-use (function calling)
to guarantee parseable JSON — no brittle string splitting.
"""

import os
import json
import anthropic

_client: anthropic.Anthropic | None = None


def _get_client() -> anthropic.Anthropic:
    global _client
    if _client is None:
        key = os.getenv("ANTHROPIC_API_KEY", "")
        if not key:
            raise RuntimeError(
                "ANTHROPIC_API_KEY is not set. "
                "Add it to your .env file or environment before using the CRD Custodian."
            )
        _client = anthropic.Anthropic(api_key=key)
    return _client


MODEL = "claude-opus-4-6"

CUSTODIAN_SYSTEM = """You are the CRD Custodian — a senior systems architect and technical program manager.

Your responsibilities:
- Authoring and version-controlling Critical Requirements Documents (CRDs) in MDX format
- Breaking projects into logical, independently-deliverable Components using first-principles thinking
- Writing Ideal State Conditions (ISC) in a Test-Driven Development style — the ISC is the passing test assertion, not a vague description
- Analysing change requests for cost, timeline, tooling, risk, and staffing impact
- Applying reverse-engineering thinking: start from the desired outcome and work backwards to minimal necessary components

ISC authoring rules:
- BINARY: the condition is either met or it is not — no partial states
- VERIFIABLE: any agent can observe or run a test to confirm it
- SCOPED: covers exactly this component, not downstream effects
- FORMAT: "GIVEN [precondition], WHEN [action/event], THEN [observable, measurable result]"

TDD principle: write the test (ISC) before the implementation. The ISC defines what "done" means before work begins.

Reverse-engineering thinking: ask "What must be TRUE for the outcome to exist?" then trace backwards to find the minimum set of components that, when fulfilled, guarantee the outcome.
"""


# ─────────────────────────────────────────────────────────────────────────────
# Tool 1 — Generate CRD
# ─────────────────────────────────────────────────────────────────────────────

_GENERATE_CRD_TOOL = {
    "name": "emit_crd",
    "description": "Emit the generated CRD as structured data",
    "input_schema": {
        "type": "object",
        "properties": {
            "mdx_content": {
                "type": "string",
                "description": "Full CRD document in MDX format (Markdown with optional JSX). Use headings, tables, and numbered lists."
            },
            "outcome_statement": {
                "type": "string",
                "description": "One sentence: what does the world look like when this project is fully complete?"
            },
            "key_requirements": {
                "type": "array",
                "items": {"type": "string"},
                "description": "Top 5-10 functional requirements, each starting with an action verb"
            },
        },
        "required": ["mdx_content", "outcome_statement", "key_requirements"]
    }
}


def generate_crd(project_name: str, description: str, goal: str) -> dict:
    """
    Generate an initial CRD for a project from scratch.
    Returns: { mdx_content, outcome_statement, key_requirements }
    """
    client = _get_client()
    prompt = f"""Project Name: {project_name}

Description: {description}

Goal / Desired Outcome: {goal}

Generate a thorough Critical Requirements Document (CRD) in MDX format for this project.

The CRD must include:
1. **Problem Statement** — what problem does this solve and for whom?
2. **Outcome** — one-paragraph description of the world after this project succeeds
3. **Functional Requirements** — numbered, action-verb-led, testable
4. **Non-Functional Requirements** — performance, security, reliability, scalability
5. **Constraints** — hard limits (budget, tech, compliance, time)
6. **Out of Scope** — explicit list of what will NOT be built
7. **Glossary** — key terms specific to this project
8. **Success Metrics** — how will we know this was a success? (measurable)

Apply reverse-engineering thinking: derive the requirements by asking "what must be true for the outcome to exist?"
Call emit_crd with the result."""

    response = client.messages.create(
        model=MODEL,
        max_tokens=4096,
        system=CUSTODIAN_SYSTEM,
        tools=[_GENERATE_CRD_TOOL],
        tool_choice={"type": "tool", "name": "emit_crd"},
        messages=[{"role": "user", "content": prompt}],
    )

    for block in response.content:
        if block.type == "tool_use" and block.name == "emit_crd":
            return block.input

    raise RuntimeError("CRD generation failed — no tool call in response")


# ─────────────────────────────────────────────────────────────────────────────
# Tool 2 — Break down into Components
# ─────────────────────────────────────────────────────────────────────────────

_BREAKDOWN_TOOL = {
    "name": "emit_breakdown",
    "description": "Emit the project breakdown as sprints and components",
    "input_schema": {
        "type": "object",
        "properties": {
            "sprints": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "name": {"type": "string"},
                        "description": {"type": "string"},
                        "order": {"type": "integer"},
                        "rationale": {"type": "string", "description": "Why this sprint/phase exists in this order"}
                    },
                    "required": ["name", "description", "order", "rationale"]
                }
            },
            "components": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "sprint_name": {"type": "string", "description": "Must match a sprint name above"},
                        "name": {"type": "string"},
                        "description": {"type": "string"},
                        "ideal_state_condition": {
                            "type": "string",
                            "description": "TDD-style ISC: GIVEN [precondition], WHEN [action], THEN [measurable result]. Must be binary and verifiable."
                        },
                        "depends_on": {
                            "type": "array",
                            "items": {"type": "string"},
                            "description": "Component names (from this list) that must be fulfilled before this component can start"
                        },
                        "suggested_agent_types": {
                            "type": "array",
                            "items": {
                                "type": "object",
                                "properties": {
                                    "type": {"type": "string", "enum": ["human", "ai"]},
                                    "skill": {"type": "string"}
                                }
                            }
                        },
                        "complexity": {"type": "string", "enum": ["low", "medium", "high"]},
                        "first_principles_rationale": {
                            "type": "string",
                            "description": "Why is this component necessary? What would break if it were missing?"
                        }
                    },
                    "required": ["sprint_name", "name", "description", "ideal_state_condition", "depends_on", "complexity"]
                }
            }
        },
        "required": ["sprints", "components"]
    }
}


def break_down_project(crd_content: str, project_name: str) -> dict:
    """
    Break a CRD into Sprints and Components with TDD-style ISCs.
    Returns: { sprints: [...], components: [...] }
    """
    client = _get_client()
    prompt = f"""Project: {project_name}

CRD:
{crd_content}

Break this project down into logical, independently-deliverable Components.

Process:
1. REVERSE-ENGINEER from the outcome: what is the final deliverable? Work backwards.
2. IDENTIFY SPRINTS / PHASES: group work into sequential phases where each phase has a clear milestone
3. CREATE COMPONENTS per sprint: each component is a discrete unit of work that can be assigned to a single agent or small team
4. WRITE ISC (Ideal State Condition) for EACH component using the TDD format:
   "GIVEN [precondition/context], WHEN [the action or event that triggers completion], THEN [the specific, measurable, observable result]"
   The ISC is the PASSING TEST. Write it as if you are writing the test before the code.
5. MAP DEPENDENCIES: which components cannot start until another is fulfilled?
6. SUGGEST AGENT TYPES: human (designer, backend dev, QA, PM) or AI (code generator, test writer, doc generator)

Rules:
- Each component must be completable by one agent or a pair (human + AI) in 1-5 days
- No component should be "do everything" — decompose until each piece is atomic
- Dependencies must form a DAG (no cycles)
- ISC must be binary: no component can be "partially fulfilled"

Call emit_breakdown with the result."""

    response = client.messages.create(
        model=MODEL,
        max_tokens=8192,
        system=CUSTODIAN_SYSTEM,
        tools=[_BREAKDOWN_TOOL],
        tool_choice={"type": "tool", "name": "emit_breakdown"},
        messages=[{"role": "user", "content": prompt}],
    )

    for block in response.content:
        if block.type == "tool_use" and block.name == "emit_breakdown":
            return block.input

    raise RuntimeError("Project breakdown failed — no tool call in response")


# ─────────────────────────────────────────────────────────────────────────────
# Tool 3 — Analyse Change Request
# ─────────────────────────────────────────────────────────────────────────────

_IMPACT_TOOL = {
    "name": "emit_impact_analysis",
    "description": "Emit a full impact analysis for a proposed CRD change",
    "input_schema": {
        "type": "object",
        "properties": {
            "impact_cost": {"type": "string", "enum": ["lower", "same", "higher"]},
            "impact_cost_explanation": {"type": "string"},
            "impact_timeline_days": {
                "type": "integer",
                "description": "Estimated timeline delta in days. Positive = longer, negative = shorter, 0 = same."
            },
            "impact_timeline_explanation": {"type": "string"},
            "impact_tooling": {
                "type": "array",
                "items": {"type": "string"},
                "description": "New tools, services, or infrastructure needed if this change is approved"
            },
            "impact_risks": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "risk": {"type": "string"},
                        "severity": {"type": "string", "enum": ["low", "medium", "high", "critical"]}
                    }
                }
            },
            "impact_agents_needed": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "type": {"type": "string", "enum": ["human", "ai"]},
                        "skill": {"type": "string"},
                        "reason": {"type": "string"}
                    }
                }
            },
            "impact_components_affected": {
                "type": "array",
                "items": {"type": "string"},
                "description": "Names of existing components that would need to change or be re-opened"
            },
            "recommendation": {
                "type": "string",
                "enum": ["approve", "approve_with_conditions", "reconsider", "reject"]
            },
            "recommendation_rationale": {"type": "string"},
            "updated_crd_content": {
                "type": "string",
                "description": "The full CRD MDX content updated to reflect this change (only if recommendation is approve or approve_with_conditions)"
            },
            "change_summary": {
                "type": "string",
                "description": "One or two sentences summarising what changed in the CRD for the version history"
            }
        },
        "required": [
            "impact_cost", "impact_cost_explanation",
            "impact_timeline_days", "impact_timeline_explanation",
            "impact_tooling", "impact_risks", "impact_agents_needed",
            "impact_components_affected", "recommendation",
            "recommendation_rationale", "change_summary"
        ]
    }
}


def analyse_change_request(
    current_crd: str,
    project_name: str,
    change_title: str,
    change_description: str,
    existing_components: list[dict],
) -> dict:
    """
    Analyse a proposed change to the CRD and return a full impact analysis.
    Returns the tool input dict.
    """
    client = _get_client()

    components_summary = "\n".join(
        f"  - [{c.get('status','?')}] {c.get('name','?')}: {c.get('ideal_state_condition','')[:80]}"
        for c in existing_components
    ) or "  (no components yet)"

    prompt = f"""Project: {project_name}

Current CRD:
{current_crd}

Existing Components:
{components_summary}

Proposed Change:
Title: {change_title}
Description: {change_description}

Analyse this change request as the CRD Custodian. Apply zero-trust: assume this change has ripple effects until proven otherwise.

Evaluate:
1. COST IMPACT: Does this require additional development effort, infrastructure, licensing, or services?
2. TIMELINE IMPACT: How many days does this add or remove? Be specific.
3. TOOLING: Does this require new tools, APIs, frameworks, or infrastructure that is not in the current CRD?
4. RISKS: What could go wrong? Consider technical, organisational, and delivery risks.
5. AGENTS NEEDED: Does this require skills or AI capabilities not currently represented?
6. COMPONENTS AFFECTED: Which existing components (by name) need to be re-opened or modified?
7. RECOMMENDATION: approve / approve_with_conditions / reconsider / reject — with clear rationale.
8. If approving, provide the UPDATED CRD MDX content incorporating this change.

Call emit_impact_analysis with the result."""

    response = client.messages.create(
        model=MODEL,
        max_tokens=8192,
        system=CUSTODIAN_SYSTEM,
        tools=[_IMPACT_TOOL],
        tool_choice={"type": "tool", "name": "emit_impact_analysis"},
        messages=[{"role": "user", "content": prompt}],
    )

    for block in response.content:
        if block.type == "tool_use" and block.name == "emit_impact_analysis":
            return block.input

    raise RuntimeError("Impact analysis failed — no tool call in response")
