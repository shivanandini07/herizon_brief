from datetime import datetime, timezone
from sqlalchemy.orm import Session

from ..agents.requirement_pipeline import (
    render_brief_markdown,
    run_requirement_analysis,
    verify_analysis_evidence,
)
from ..models.entities import (
    AnalysisRecord,
    AuditLog,
    BriefVersion,
    ClarificationQuestion,
    Project,
    ProjectInput,
    RequirementItem,
)
from ..schemas.analysis import AIAnalysisOutput, AIStructuredBrief


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def serialize_project_summary(p: Project) -> dict:
    reqs = p.requirements
    return {
        "id": p.id,
        "title": p.title,
        "domain": p.domain,
        "status": p.status,
        "created_at": p.created_at,
        "updated_at": p.updated_at,
        "confirmed_count": sum(1 for r in reqs if r.classification == "Confirmed"),
        "unclear_count": sum(1 for r in reqs if r.classification == "Unclear"),
        "missing_count": sum(1 for r in reqs if r.classification == "Missing"),
        "open_questions_count": sum(1 for q in p.questions if q.status == "unanswered"),
        "brief_version_count": len(p.brief_versions),
    }


def serialize_project_detail(p: Project) -> dict:
    latest_analysis = p.analyses[-1] if p.analyses else None
    latest_brief = p.brief_versions[-1] if p.brief_versions else None
    return {
        "id": p.id,
        "title": p.title,
        "domain": p.domain,
        "status": p.status,
        "created_at": p.created_at,
        "updated_at": p.updated_at,
        "inputs": [
            {
                "id": inp.id,
                "input_type": inp.input_type,
                "raw_text": inp.raw_text,
                "file_name": inp.file_name,
                "mime_type": inp.mime_type,
                "file_size": inp.file_size,
                "has_file": bool(inp.storage_path),
                "extracted_text": inp.extracted_text,
                "created_at": inp.created_at,
            }
            for inp in p.inputs
        ],
        "analysis": {
            "id": latest_analysis.id,
            "source_text": latest_analysis.source_text,
            "project_summary": latest_analysis.project_summary,
            "detected_objectives": latest_analysis.detected_objectives,
            "ambiguities": latest_analysis.ambiguities,
            "contradictions": latest_analysis.contradictions,
            "assumptions": latest_analysis.assumptions,
            "out_of_scope": latest_analysis.out_of_scope,
            "stages_completed": latest_analysis.stages_completed,
            "created_at": latest_analysis.created_at,
        }
        if latest_analysis
        else None,
        "requirements": [
            {
                "id": r.id,
                "req_code": r.req_code,
                "classification": r.classification,
                "description": r.description,
                "evidence": r.evidence,
                "explanation": r.explanation,
                "source_type": r.source_type,
                "confidence": r.confidence,
                "resolution_status": r.resolution_status,
                "notes": r.notes,
                "created_at": r.created_at,
                "updated_at": r.updated_at,
            }
            for r in p.requirements
        ],
        "clarification_questions": [
            {
                "id": q.id,
                "q_code": q.q_code,
                "question_text": q.question_text,
                "reason": q.reason,
                "related_requirement_id": q.related_requirement_id,
                "category": q.category,
                "priority": q.priority,
                "answer_type": q.answer_type,
                "choices": q.choices,
                "status": q.status,
                "answer_text": q.answer_text,
                "skip_reason": q.skip_reason,
                "answered_at": q.answered_at,
            }
            for q in p.questions
        ],
        "brief": {
            "id": latest_brief.id,
            "version_number": latest_brief.version_number,
            "brief_data": latest_brief.brief_data,
            "markdown_content": latest_brief.markdown_content,
            "change_summary": latest_brief.change_summary,
            "created_at": latest_brief.created_at,
        }
        if latest_brief
        else None,
        "brief_versions": [
            {
                "id": v.id,
                "version_number": v.version_number,
                "brief_data": v.brief_data,
                "markdown_content": v.markdown_content,
                "change_summary": v.change_summary,
                "created_at": v.created_at,
            }
            for v in p.brief_versions
        ],
        "history": [
            {
                "id": h.id,
                "action": h.action,
                "actor": h.actor,
                "details": h.details,
                "created_at": h.created_at,
            }
            for h in p.history
        ],
        "conversations": [
            {
                "id": m.id,
                "conversation_id": m.conversation_id,
                "role": m.role,
                "content": m.content,
                "created_at": m.created_at,
            }
            for m in p.conversations
        ],
    }


def persist_analysis_output(
    db: Session,
    project: Project,
    source_text: str,
    output: AIAnalysisOutput,
    source_type: str = "text",
    change_summary: str = "Initial AI requirements analysis",
    preserve_answered_questions: bool = False,
) -> AnalysisRecord:
    """Persist AIAnalysisOutput into normalized tables for a project."""
    stages = [
        "Input received",
        "Input normalised",
        "Text extracted",
        "Requirements identified",
        "Evidence examined",
        "Requirements classified",
        "Ambiguities detected",
        "Contradictions checked",
        "Clarification questions generated",
        "Structured brief prepared",
    ]

    if output.project_title and project.title in ("Untitled Project", ""):
        project.title = output.project_title[:200]

    analysis = AnalysisRecord(
        project_id=project.id,
        source_text=source_text,
        project_summary=output.project_summary,
        detected_objectives=output.detected_objectives,
        ambiguities=[a.model_dump() for a in output.ambiguities],
        contradictions=[c.model_dump() for c in output.contradictions],
        assumptions=output.assumptions,
        out_of_scope=output.out_of_scope,
        stages_completed=stages,
    )
    db.add(analysis)
    db.flush()

    # Replace active requirements with fresh verified analysis
    for old_req in list(project.requirements):
        db.delete(old_req)
    db.flush()

    desc_to_req_id: dict[str, str] = {}
    for idx, req in enumerate(output.requirements, start=1):
        item = RequirementItem(
            project_id=project.id,
            analysis_id=analysis.id,
            req_code=f"REQ-{idx:03d}",
            classification=req.classification,
            description=req.description,
            evidence=req.evidence,
            explanation=req.explanation,
            source_type=req.source_type or source_type,
            confidence=req.confidence,
            resolution_status="resolved" if req.classification == "Confirmed" else "open",
        )
        db.add(item)
        db.flush()
        desc_to_req_id[req.description.lower()] = item.id

    # Preserve answered/skipped questions if refining, replace unanswered ones
    existing_answered = []
    if preserve_answered_questions:
        for old_q in list(project.questions):
            if old_q.status in ("answered", "undecided", "skipped"):
                existing_answered.append(old_q.question_text.strip().lower())
            else:
                db.delete(old_q)
    else:
        for old_q in list(project.questions):
            db.delete(old_q)
    db.flush()

    q_offset = len(existing_answered)
    for idx, q in enumerate(output.clarification_questions, start=1):
        if q.question_text.strip().lower() in existing_answered:
            continue
        rel_id = desc_to_req_id.get(q.related_requirement_desc.lower())
        cq = ClarificationQuestion(
            project_id=project.id,
            analysis_id=analysis.id,
            q_code=f"Q-{q_offset + idx:03d}",
            question_text=q.question_text,
            reason=q.reason,
            related_requirement_id=rel_id,
            category=q.category,
            priority=q.priority,
            answer_type=q.answer_type,
            choices=q.choices,
            status="unanswered",
        )
        db.add(cq)

    next_version = (project.brief_versions[-1].version_number + 1) if project.brief_versions else 1
    brief_md = render_brief_markdown(output.project_brief)
    bv = BriefVersion(
        project_id=project.id,
        version_number=next_version,
        brief_data=output.project_brief.model_dump(),
        markdown_content=brief_md,
        change_summary=change_summary,
    )
    db.add(bv)

    has_open = any(r.classification != "Confirmed" for r in output.requirements)
    project.status = "clarifying" if has_open else "ready"
    project.updated_at = _now()

    db.add(
        AuditLog(
            project_id=project.id,
            action="analysis_completed",
            actor="ai",
            details={
                "analysis_id": analysis.id,
                "brief_version": next_version,
                "confirmed": sum(1 for r in output.requirements if r.classification == "Confirmed"),
                "unclear": sum(1 for r in output.requirements if r.classification == "Unclear"),
                "missing": sum(1 for r in output.requirements if r.classification == "Missing"),
            },
        )
    )
    db.commit()
    db.refresh(project)
    return analysis
