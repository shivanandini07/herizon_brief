from datetime import datetime, timezone
from pathlib import Path
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse, Response
from sqlalchemy.orm import Session, selectinload

from ...agents.requirement_pipeline import (
    chat_with_project_assistant,
    extract_requirements_from_image,
    render_brief_markdown,
    run_requirement_analysis,
    test_ai_connection,
    transcribe_audio_english,
)
from ...config import settings
from ...database.session import check_db_health, get_db
from ...security import OwnerDep
from ...models.entities import (
    AuditLog,
    BriefVersion,
    ClarificationQuestion,
    ConversationMessage,
    Project,
    ProjectInput,
    RequirementItem,
)
from ...schemas.analysis import (
    AIStructuredBrief,
    AnalyzeRequest,
    AnswersSubmit,
    BriefUpdateRequest,
    ClarificationCreate,
    ConversationMessageCreate,
    RequirementUpdate,
)
from ...schemas.project import ProjectCreate, ProjectUpdate
from ...services.export_service import export_docx, export_json_payload, export_pdf
from ...services.project_service import (
    persist_analysis_output,
    serialize_project_detail,
    serialize_project_summary,
)

router = APIRouter(prefix="/api", tags=["briefready"])

ALLOWED_IMAGES = {"image/png", "image/jpeg", "image/webp"}
ALLOWED_AUDIO = {"audio/webm", "audio/mp4", "audio/ogg", "audio/wav", "audio/mpeg", "audio/x-m4a"}


def _save_upload_file(project_id: str | None, subfolder: str, data: bytes, ext: str) -> str:
    folder = Path(settings.upload_dir) / (project_id or "staging") / subfolder
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"{uuid.uuid4()}.{ext.lstrip('.')}"
    path.write_bytes(data)
    return str(path)


async def _run_ai(coro):
    _, api_key, _, _ = settings.resolve_ai_provider()
    if not api_key:
        coro.close()
        raise HTTPException(
            status_code=503,
            detail="AI connection failed. Check your backend AI provider API key configuration.",
        )
    try:
        return await coro
    except HTTPException:
        raise
    except Exception as exc:
        status_code = getattr(exc, "status_code", None)
        msg = str(exc).lower()
        if status_code == 401 or "invalid_api_key" in msg or "authentication" in msg:
            raise HTTPException(
                status_code=401,
                detail="AI connection failed. Check your backend AI provider API key configuration.",
            )
        if status_code == 429 or "rate" in msg or "quota" in msg:
            raise HTTPException(status_code=429, detail="AI rate or quota limit reached. Try again shortly.")
        raise HTTPException(status_code=502, detail=f"AI processing failed ({type(exc).__name__}).")


async def _read_upload(file: UploadFile, allowed_mimes: set[str]) -> tuple[bytes, str]:
    data = await file.read(settings.max_upload_bytes + 1)
    mime = (file.content_type or "").split(";")[0].strip().lower()
    if mime not in allowed_mimes:
        raise HTTPException(status_code=400, detail=f"Unsupported file type '{mime}'.")
    if len(data) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(data) > settings.max_upload_bytes:
        raise HTTPException(status_code=400, detail="File exceeds 10 MB limit.")
    return data, mime


def _get_project_or_404(db: Session, project_id: str, owner_hash: str) -> Project:
    project = (
        db.query(Project)
        .options(
            selectinload(Project.inputs),
            selectinload(Project.analyses),
            selectinload(Project.requirements),
            selectinload(Project.questions),
            selectinload(Project.brief_versions),
            selectinload(Project.history),
            selectinload(Project.conversations),
        )
        .filter(Project.id == project_id, Project.owner_hash == owner_hash)
        .first()
    )
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    return project


@router.get("/health")
def health():
    provider, api_key, model_name, _ = settings.resolve_ai_provider()
    return {
        "status": "ok",
        "ai_configured": bool(api_key),
        "provider": provider,
        "model": model_name,
        "database_backend": settings.database_backend_label(),
    }


@router.get("/health/ai")
async def health_ai():
    return await test_ai_connection()


@router.get("/health/db")
def health_db():
    return check_db_health()


@router.post("/projects")
def create_project(body: ProjectCreate, db: Session = Depends(get_db), owner: str = OwnerDep):
    project = Project(owner_hash=owner, title=body.title.strip(), domain=body.domain.strip(), status="draft")
    db.add(project)
    db.flush()
    if body.initial_text.strip():
        db.add(
            ProjectInput(
                project_id=project.id,
                input_type="text",
                raw_text=body.initial_text.strip(),
                extracted_text=body.initial_text.strip(),
            )
        )
    db.add(AuditLog(project_id=project.id, action="project_created", actor="user", details={"domain": project.domain}))
    db.commit()
    db.refresh(project)
    return serialize_project_detail(project)


@router.get("/projects")
def list_projects(
    search: str = Query(default=""),
    domain: str = Query(default=""),
    sort: str = Query(default="recent"),
    db: Session = Depends(get_db), owner: str = OwnerDep,
):
    query = db.query(Project).filter(Project.owner_hash == owner).options(
        selectinload(Project.requirements),
        selectinload(Project.questions),
        selectinload(Project.brief_versions),
    )
    if domain and domain.lower() != "all":
        query = query.filter(Project.domain == domain)
    if sort == "title":
        query = query.order_by(Project.title.asc())
    elif sort == "oldest":
        query = query.order_by(Project.created_at.asc())
    else:
        query = query.order_by(Project.updated_at.desc())

    projects = query.all()
    if search.strip():
        q = search.strip().lower()
        projects = [p for p in projects if q in p.title.lower() or q in p.domain.lower()]
    return [serialize_project_summary(p) for p in projects]


@router.get("/projects/{project_id}")
def get_project(project_id: str, db: Session = Depends(get_db), owner: str = OwnerDep):
    return serialize_project_detail(_get_project_or_404(db, project_id, owner))


@router.patch("/projects/{project_id}")
def update_project(project_id: str, body: ProjectUpdate, db: Session = Depends(get_db), owner: str = OwnerDep):
    project = _get_project_or_404(db, project_id, owner)
    if body.title is not None:
        project.title = body.title.strip()
    if body.domain is not None:
        project.domain = body.domain.strip()
    if body.status is not None:
        project.status = body.status
    db.add(AuditLog(project_id=project.id, action="project_updated", actor="user", details=body.model_dump(exclude_none=True)))
    db.commit()
    db.refresh(project)
    return serialize_project_detail(project)


@router.delete("/projects/{project_id}")
def delete_project(project_id: str, db: Session = Depends(get_db), owner: str = OwnerDep):
    project = _get_project_or_404(db, project_id, owner)
    db.delete(project)
    db.commit()
    return {"deleted": project_id}


@router.post("/analyze")
async def analyze_request(body: AnalyzeRequest, db: Session = Depends(get_db), owner: str = OwnerDep):
    if body.project_id:
        project = _get_project_or_404(db, body.project_id, owner)
    else:
        project = Project(owner_hash=owner, title=body.title.strip() or "Untitled Project", domain=body.domain.strip(), status="draft")
        db.add(project)
        db.flush()

    db.add(
        ProjectInput(
            project_id=project.id,
            input_type=body.source_type,
            raw_text=body.text.strip(),
            extracted_text=body.text.strip(),
        )
    )
    db.commit()
    db.refresh(project)

    output = await _run_ai(run_requirement_analysis(body.text.strip(), domain=project.domain))
    persist_analysis_output(db, project, body.text.strip(), output, source_type=body.source_type)
    return serialize_project_detail(project)


@router.post("/analyze/image")
async def analyze_image(
    file: UploadFile,
    project_id: str | None = Query(default=None),
    db: Session = Depends(get_db), owner: str = OwnerDep,
):
    if project_id:
        _get_project_or_404(db, project_id, owner)  # check ownership before anything is written to disk
    data, mime = await _read_upload(file, ALLOWED_IMAGES)
    ext = mime.split("/")[-1]
    stored = _save_upload_file(project_id, "images", data, ext)
    extracted = await _run_ai(extract_requirements_from_image(data, mime))
    input_id = None
    if project_id:
        project = _get_project_or_404(db, project_id, owner)
        inp = ProjectInput(
            project_id=project.id,
            input_type="image",
            file_name=file.filename,
            mime_type=mime,
            file_size=len(data),
            storage_path=stored,
            extracted_text=extracted,
        )
        db.add(inp)
        db.commit()
        db.refresh(inp)
        input_id = inp.id
    return {
        "input_id": input_id,
        "text": extracted,
        "file_name": file.filename,
        "mime_type": mime,
        "file_size": len(data),
    }


@router.post("/analyze/audio")
async def analyze_audio(
    file: UploadFile,
    project_id: str | None = Query(default=None),
    db: Session = Depends(get_db), owner: str = OwnerDep,
):
    if project_id:
        _get_project_or_404(db, project_id, owner)  # check ownership before anything is written to disk
    data, mime = await _read_upload(file, ALLOWED_AUDIO)
    ext = "mp3" if mime == "audio/mpeg" else mime.split("/")[-1]
    stored = _save_upload_file(project_id, "audio", data, ext)
    transcript = await _run_ai(transcribe_audio_english(data, mime, file.filename or f"recording.{ext}"))
    input_id = None
    if project_id:
        project = _get_project_or_404(db, project_id, owner)
        inp = ProjectInput(
            project_id=project.id,
            input_type="audio",
            file_name=file.filename or f"VoiceNote.{ext}",
            mime_type=mime,
            file_size=len(data),
            storage_path=stored,
            extracted_text=transcript,
        )
        db.add(inp)
        db.commit()
        db.refresh(inp)
        input_id = inp.id
    return {
        "input_id": input_id,
        "text": transcript,
        "file_name": file.filename,
        "mime_type": mime,
        "file_size": len(data),
    }


@router.get("/projects/{project_id}/files/{input_id}/download")
def download_project_file(project_id: str, input_id: str, db: Session = Depends(get_db), owner: str = OwnerDep):
    project = _get_project_or_404(db, project_id, owner)
    inp = db.get(ProjectInput, input_id)
    if not inp or inp.project_id != project.id or not inp.storage_path:
        raise HTTPException(status_code=404, detail="Stored file not found.")
    path = Path(inp.storage_path)
    if not path.exists():
        raise HTTPException(status_code=404, detail="File no longer exists on disk.")

    slug = "".join(c if c.isalnum() or c in "-_" else "_" for c in project.title).strip("_") or "Project"
    ext = path.suffix.lstrip(".") or "webm"
    label = "VoiceNote" if inp.input_type == "audio" else "Image"
    filename = f"BriefReady_{slug}_{label}_{inp.id[:6]}.{ext}"
    return FileResponse(path=path, media_type=inp.mime_type or "application/octet-stream", filename=filename)


@router.get("/projects/{project_id}/files/{input_id}/transcript")
def download_transcript(project_id: str, input_id: str, db: Session = Depends(get_db), owner: str = OwnerDep):
    project = _get_project_or_404(db, project_id, owner)
    inp = db.get(ProjectInput, input_id)
    if not inp or inp.project_id != project.id:
        raise HTTPException(status_code=404, detail="Transcript not found.")
    slug = "".join(c if c.isalnum() or c in "-_" else "_" for c in project.title).strip("_") or "Project"
    return Response(
        content=(inp.extracted_text or "").encode("utf-8"),
        media_type="text/plain; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="BriefReady_{slug}_Transcript_{inp.id[:6]}.txt"'},
    )


@router.get("/projects/{project_id}/analysis")
def get_analysis(project_id: str, db: Session = Depends(get_db), owner: str = OwnerDep):
    detail = serialize_project_detail(_get_project_or_404(db, project_id, owner))
    return {
        "analysis": detail["analysis"],
        "requirements": detail["requirements"],
        "clarification_questions": detail["clarification_questions"],
    }


@router.patch("/projects/{project_id}/requirements/{req_id}")
def update_requirement(project_id: str, req_id: str, body: RequirementUpdate, db: Session = Depends(get_db), owner: str = OwnerDep):
    project = _get_project_or_404(db, project_id, owner)
    req = db.get(RequirementItem, req_id)
    if not req or req.project_id != project.id:
        raise HTTPException(status_code=404, detail="Requirement not found.")

    changes = body.model_dump(exclude_none=True)
    for k, v in changes.items():
        setattr(req, k, v)
    db.add(AuditLog(project_id=project.id, action="requirement_updated", actor="user", details={"req_code": req.req_code, **changes}))
    db.commit()
    db.refresh(project)
    return serialize_project_detail(project)


@router.delete("/projects/{project_id}/requirements/{req_id}")
def delete_requirement(project_id: str, req_id: str, db: Session = Depends(get_db), owner: str = OwnerDep):
    project = _get_project_or_404(db, project_id, owner)
    req = db.get(RequirementItem, req_id)
    if not req or req.project_id != project.id:
        raise HTTPException(status_code=404, detail="Requirement not found.")
    code = req.req_code
    db.delete(req)
    db.add(AuditLog(project_id=project.id, action="requirement_deleted", actor="user", details={"req_code": code}))
    db.commit()
    db.refresh(project)
    return serialize_project_detail(project)


@router.post("/projects/{project_id}/clarifications")
def add_clarification(project_id: str, body: ClarificationCreate, db: Session = Depends(get_db), owner: str = OwnerDep):
    project = _get_project_or_404(db, project_id, owner)
    next_num = len(project.questions) + 1
    q = ClarificationQuestion(
        project_id=project.id,
        q_code=f"Q-{next_num:03d}",
        question_text=body.question_text.strip(),
        reason=body.reason.strip(),
        related_requirement_id=body.related_requirement_id,
        category=body.category,
        priority=body.priority,
        status="unanswered",
    )
    db.add(q)
    db.add(AuditLog(project_id=project.id, action="clarification_added", actor="user", details={"q_code": q.q_code}))
    db.commit()
    db.refresh(project)
    return serialize_project_detail(project)


@router.post("/projects/{project_id}/answers")
async def submit_answers(project_id: str, body: AnswersSubmit, db: Session = Depends(get_db), owner: str = OwnerDep):
    project = _get_project_or_404(db, project_id, owner)
    now_iso = datetime.now(timezone.utc).isoformat()
    q_by_id = {q.id: q for q in project.questions}

    answered_pairs = []
    for item in body.answers:
        q = q_by_id.get(item.question_id) if item.question_id else None
        if q:
            q.status = item.status
            q.answer_text = item.answer_text.strip()
            q.skip_reason = item.skip_reason.strip()
            q.answered_at = now_iso if item.status != "unanswered" else None
            q_text = q.question_text
        else:
            q_text = item.question_text
        if item.status == "answered" and item.answer_text.strip():
            answered_pairs.append(f"Q: {q_text}\nClient Answer: {item.answer_text.strip()}")

    db.add(AuditLog(project_id=project.id, action="answers_saved", actor="user", details={"count": len(body.answers)}))
    db.commit()

    if body.reanalyze and answered_pairs:
        base_source = project.analyses[-1].source_text if project.analyses else "\n\n".join(i.extracted_text for i in project.inputs)
        combined = f"{base_source}\n\n--- Client Clarifications ---\n" + "\n\n".join(answered_pairs)
        quotable = "\n".join([base_source, *(a.answer_text for a in body.answers if a.answer_text.strip())])
        output = await _run_ai(
            run_requirement_analysis(
                combined,
                domain=project.domain,
                quotable_source=quotable,
                previous_context=project.analyses[-1].project_summary if project.analyses else None,
            )
        )
        persist_analysis_output(
            db,
            project,
            combined,
            output,
            source_type="combined",
            change_summary=f"Refined from {len(answered_pairs)} client clarification answer(s)",
            preserve_answered_questions=True,
        )

    db.refresh(project)
    return serialize_project_detail(project)


@router.post("/projects/{project_id}/reanalyze")
async def reanalyze_project(project_id: str, db: Session = Depends(get_db), owner: str = OwnerDep):
    project = _get_project_or_404(db, project_id, owner)
    base_source = "\n\n".join(i.extracted_text for i in project.inputs if i.extracted_text.strip())
    if not base_source:
        raise HTTPException(status_code=400, detail="Project has no input text to analyze.")
    answered = [f"Q: {q.question_text}\nClient Answer: {q.answer_text}" for q in project.questions if q.status == "answered" and q.answer_text.strip()]
    full_source = base_source + ("\n\n--- Client Clarifications ---\n" + "\n\n".join(answered) if answered else "")
    output = await _run_ai(run_requirement_analysis(full_source, domain=project.domain))
    persist_analysis_output(db, project, full_source, output, source_type="combined", change_summary="Re-analyzed project requirements")
    return serialize_project_detail(project)


@router.get("/projects/{project_id}/brief")
def get_brief(project_id: str, db: Session = Depends(get_db), owner: str = OwnerDep):
    project = _get_project_or_404(db, project_id, owner)
    if not project.brief_versions:
        raise HTTPException(status_code=404, detail="No brief generated yet.")
    latest = project.brief_versions[-1]
    return {
        "id": latest.id,
        "version_number": latest.version_number,
        "brief_data": latest.brief_data,
        "markdown_content": latest.markdown_content,
        "change_summary": latest.change_summary,
        "created_at": latest.created_at,
    }


@router.put("/projects/{project_id}/brief")
def update_brief(project_id: str, body: BriefUpdateRequest, db: Session = Depends(get_db), owner: str = OwnerDep):
    project = _get_project_or_404(db, project_id, owner)
    latest = project.brief_versions[-1] if project.brief_versions else None
    next_ver = (latest.version_number + 1) if latest else 1

    brief_data = body.brief_data.model_dump() if body.brief_data else (latest.brief_data if latest else {})
    markdown = body.markdown_content if body.markdown_content is not None else (
        render_brief_markdown(AIStructuredBrief(**brief_data)) if brief_data else ""
    )
    if not markdown.strip():
        raise HTTPException(status_code=400, detail="Brief content cannot be empty.")

    bv = BriefVersion(
        project_id=project.id,
        version_number=next_ver,
        brief_data=brief_data,
        markdown_content=markdown,
        change_summary=body.change_summary,
    )
    db.add(bv)
    db.add(AuditLog(project_id=project.id, action="brief_updated", actor="user", details={"version": next_ver, "summary": body.change_summary}))
    db.commit()
    db.refresh(project)
    return serialize_project_detail(project)


@router.get("/projects/{project_id}/history")
def get_history(project_id: str, db: Session = Depends(get_db), owner: str = OwnerDep):
    project = _get_project_or_404(db, project_id, owner)
    return [
        {"id": h.id, "action": h.action, "actor": h.actor, "details": h.details, "created_at": h.created_at}
        for h in project.history
    ]


@router.get("/projects/{project_id}/conversations")
def get_conversations(
    project_id: str,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db), owner: str = OwnerDep,
):
    exists = db.query(Project.id).filter(Project.id == project_id, Project.owner_hash == owner).first()
    if not exists:
        raise HTTPException(status_code=404, detail="Project not found.")
    rows = (
        db.query(ConversationMessage)
        .filter(ConversationMessage.project_id == project_id)
        .order_by(ConversationMessage.created_at.asc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return [
        {
            "id": m.id,
            "conversation_id": m.conversation_id,
            "role": m.role,
            "content": m.content,
            "created_at": m.created_at,
        }
        for m in rows
    ]


@router.get("/projects/{project_id}/conversations/summary")
def get_conversations_summary(project_id: str, db: Session = Depends(get_db), owner: str = OwnerDep):
    exists = db.query(Project.id).filter(Project.id == project_id, Project.owner_hash == owner).first()
    if not exists:
        raise HTTPException(status_code=404, detail="Project not found.")
    rows = (
        db.query(ConversationMessage)
        .filter(ConversationMessage.project_id == project_id)
        .order_by(ConversationMessage.created_at.asc())
        .all()
    )
    grouped: dict[str, dict] = {}
    for m in rows:
        g = grouped.get(m.conversation_id)
        if not g:
            grouped[m.conversation_id] = {
                "conversation_id": m.conversation_id,
                "title": m.content[:60] + ("..." if len(m.content) > 60 else ""),
                "preview": m.content[:100],
                "message_count": 1,
                "updated_at": m.created_at,
            }
        else:
            g["message_count"] += 1
            g["preview"] = m.content[:100]
            g["updated_at"] = m.created_at
    return list(grouped.values())


@router.post("/projects/{project_id}/conversations")
async def post_conversation_message(
    project_id: str, body: ConversationMessageCreate, db: Session = Depends(get_db), owner: str = OwnerDep
):
    project = _get_project_or_404(db, project_id, owner)
    conv_id = (body.conversation_id or (project.conversations[0].conversation_id if project.conversations else str(uuid.uuid4())))

    history_msgs = [
        {"role": m.role, "content": m.content}
        for m in project.conversations
        if m.conversation_id == conv_id
    ]
    req_lines = [
        f"- [{r.classification}] {r.description}" + (f' (Evidence: "{r.evidence}")' if r.evidence else "")
        for r in project.requirements
    ]
    summary = project.analyses[-1].project_summary if project.analyses else "No analysis run yet."

    reply = await _run_ai(
        chat_with_project_assistant(
            project_title=project.title,
            domain=project.domain,
            project_summary=summary,
            requirements_summary="\n".join(req_lines) or "None extracted yet.",
            history_messages=history_msgs,
            user_message=body.message.strip(),
        )
    )

    user_row = ConversationMessage(
        project_id=project.id,
        conversation_id=conv_id,
        role="user",
        content=body.message.strip(),
    )
    bot_row = ConversationMessage(
        project_id=project.id,
        conversation_id=conv_id,
        role="assistant",
        content=reply,
    )
    db.add(user_row)
    db.add(bot_row)
    db.add(AuditLog(project_id=project.id, action="conversation_turn", actor="user", details={"conversation_id": conv_id}))
    db.commit()
    db.refresh(project)
    return [
        {
            "id": m.id,
            "conversation_id": m.conversation_id,
            "role": m.role,
            "content": m.content,
            "created_at": m.created_at,
        }
        for m in project.conversations
    ]


@router.get("/projects/{project_id}/export")
def export_brief(
    project_id: str,
    format: str = Query(default="pdf", pattern="^(pdf|docx|md|json)$"),
    db: Session = Depends(get_db), owner: str = OwnerDep,
):
    project = _get_project_or_404(db, project_id, owner)
    if not project.brief_versions:
        raise HTTPException(status_code=404, detail="No brief available to export.")
    latest = project.brief_versions[-1]
    safe_slug = "".join(c if c.isalnum() or c in "-_" else "_" for c in project.title).strip("_") or "briefready_brief"

    if format == "pdf":
        data = export_pdf(project.title, project.domain, latest.markdown_content, latest.version_number)
        return Response(
            content=data,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="{safe_slug}_v{latest.version_number}.pdf"'},
        )
    if format == "docx":
        data = export_docx(project.title, project.domain, latest.markdown_content, latest.version_number)
        return Response(
            content=data,
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f'attachment; filename="{safe_slug}_v{latest.version_number}.docx"'},
        )
    if format == "md":
        return Response(
            content=latest.markdown_content.encode("utf-8"),
            media_type="text/markdown; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{safe_slug}_v{latest.version_number}.md"'},
        )
    data = export_json_payload(serialize_project_detail(project))
    return Response(
        content=data,
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="{safe_slug}_v{latest.version_number}.json"'},
    )
