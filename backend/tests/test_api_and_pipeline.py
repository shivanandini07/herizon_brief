import os
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.agents import requirement_pipeline
from app.api.routes import projects as routes
from app.database import session as db_session
from app.database.session import Base, get_db
from app import main as app_main
from app.main import app
from app.schemas.analysis import (
    AIAnalysisOutput,
    AIAmbiguity,
    AIClarificationQuestion,
    AIRequirement,
    AIStructuredBrief,
)


def _mock_output(refined: bool = False) -> AIAnalysisOutput:
    reqs = [
        AIRequirement(
            classification="Confirmed",
            description="E-commerce website with product browsing",
            evidence="e-commerce website",
            explanation="Explicitly requested by the client.",
        ),
        AIRequirement(
            classification="Confirmed",
            description="Mobile support required",
            evidence="use it on mobile",
            explanation="Explicitly stated.",
        ),
        AIRequirement(
            classification="Confirmed",
            description="Invented ungrounded claim",
            evidence="blockchain smart contracts",
            explanation="Should be downgraded by verify_analysis_evidence.",
        ),
        AIRequirement(
            classification="Unclear",
            description="Modern design expectation",
            evidence="modern",
            explanation="No visual references or measurable design criteria.",
            what_needs_clarification="Reference sites or brand guidelines",
        ),
        AIRequirement(
            classification="Missing",
            description="Payment gateway and supported methods" if not refined else "Stripe payment gateway",
            evidence=None if not refined else "Stripe",
            explanation="Client stated they do not know what payment options to use.",
        ),
    ]
    if refined:
        reqs[4].classification = "Confirmed"

    return AIAnalysisOutput(
        project_title="Retail E-Commerce Store",
        project_summary="An e-commerce website with mobile browsing.",
        detected_objectives=["Enable customers to browse products on desktop and mobile"],
        requirements=reqs,
        ambiguities=[AIAmbiguity(term="modern", reason="Subjective visual term without references.")],
        contradictions=[],
        clarification_questions=[
            AIClarificationQuestion(
                question_text="Which payment methods (e.g., Stripe, PayPal, UPI) do your customers need?",
                reason="Client explicitly stated they are unsure about payment options.",
                related_requirement_desc="Payment gateway and supported methods",
                category="Integrations",
                priority="high",
                answer_type="choice",
                choices=["Stripe", "PayPal", "Razorpay", "Undecided"],
            )
        ],
        assumptions=["Product catalog will be provided by the client"],
        out_of_scope=["Native iOS/Android app unless requested"],
        project_brief=AIStructuredBrief(
            project_title="Retail E-Commerce Store",
            project_overview="An e-commerce website supporting product browsing on mobile and desktop.",
            problem_statement="Client needs an online storefront within one month.",
            project_objectives=["Allow customers to browse products on mobile"],
            target_audience="To be confirmed",
            confirmed_requirements=["E-commerce website with product browsing", "Mobile support"],
            unclear_requirements=["Modern design expectation"],
            missing_information=["Payment options"] if not refined else [],
            timeline="Within one month",
            budget="To be confirmed",
            project_readiness_summary="Needs payment gateway decision before build." if not refined else "Ready for build.",
        ),
    )


def test_health_and_db(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    db_res = client.get("/api/health/db")
    assert db_res.status_code == 200
    assert db_res.json()["connected"] is True


def test_end_to_end_project_analyze_clarify_chat_brief_and_export(client, monkeypatch):
    async def fake_analyze(source_text, domain="Web Development", quotable_source=None, previous_context=None):
        refined = "Stripe" in source_text
        out = _mock_output(refined=refined)
        return requirement_pipeline.verify_analysis_evidence(out, quotable_source or source_text)

    async def fake_chat(**kwargs):
        return f"Bob here: based on {kwargs['project_title']}, payment options are still to be confirmed."

    monkeypatch.setattr(routes, "run_requirement_analysis", fake_analyze)
    monkeypatch.setattr(routes, "chat_with_project_assistant", fake_chat)
    monkeypatch.setattr(routes.settings, "openai_api_key", "test-key")

    sample_request = (
        "I need a modern e-commerce website for my business. Customers should be able to "
        "browse products and use it on mobile. I want it ready within one month. "
        "I don't know what payment options to use."
    )

    # 1. Analyze creates project and verifies evidence
    res = client.post("/api/analyze", json={"text": sample_request, "domain": "E-commerce"})
    assert res.status_code == 200
    data = res.json()
    pid = data["id"]
    assert data["title"] == "Retail E-Commerce Store"

    # Ungrounded Confirmed item ("blockchain smart contracts") must be downgraded to Unclear
    statuses = [r["classification"] for r in data["requirements"]]
    assert statuses.count("Confirmed") == 2
    assert statuses.count("Unclear") == 2
    assert statuses.count("Missing") == 1

    # 2. Persistent AI conversation
    chat_res = client.post(
        f"/api/projects/{pid}/conversations",
        json={"message": "What is still missing?"},
    )
    assert chat_res.status_code == 200
    msgs = chat_res.json()
    assert len(msgs) == 2
    assert msgs[0]["role"] == "user"
    assert msgs[1]["role"] == "assistant"
    conv_id = msgs[0]["conversation_id"]

    # Retrieve conversation history
    hist_msgs = client.get(f"/api/projects/{pid}/conversations").json()
    assert len(hist_msgs) == 2
    assert hist_msgs[0]["conversation_id"] == conv_id

    # 3. Submit client clarification answer and trigger re-analysis
    q_id = data["clarification_questions"][0]["id"]
    ans_res = client.post(
        f"/api/projects/{pid}/answers",
        json={
            "answers": [{"question_id": q_id, "status": "answered", "answer_text": "Use Stripe for cards."}],
            "reanalyze": True,
        },
    )
    assert ans_res.status_code == 200
    assert len(ans_res.json()["brief_versions"]) == 2

    # 4. Manual brief edit & exports
    put_res = client.put(
        f"/api/projects/{pid}/brief",
        json={"markdown_content": "# Retail E-Commerce Store\n\nUpdated manual brief.", "change_summary": "Manual polish"},
    )
    assert put_res.status_code == 200
    assert len(put_res.json()["brief_versions"]) == 3

    for fmt, expected_ct in [
        ("pdf", "application/pdf"),
        ("docx", "application/vnd.openxmlformats-officedocument"),
        ("md", "text/markdown"),
        ("json", "application/json"),
    ]:
        exp = client.get(f"/api/projects/{pid}/export?format={fmt}")
        assert exp.status_code == 200
        assert expected_ct in exp.headers["content-type"]
        assert len(exp.content) > 20

    # 5. Delete project
    assert client.delete(f"/api/projects/{pid}").status_code == 200
    assert client.get(f"/api/projects/{pid}").status_code == 404
