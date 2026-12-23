from typing import Literal
from pydantic import BaseModel, Field


# --- Structured LLM Output Schemas ---

class AIRequirement(BaseModel):
    classification: Literal["Confirmed", "Unclear", "Missing"]
    description: str = Field(description="Clear, concise requirement or missing decision statement.")
    evidence: str | None = Field(
        default=None,
        description="Exact verbatim quote from the input supporting Confirmed or Unclear; null for Missing.",
    )
    explanation: str = Field(description="Why this item is Confirmed, Unclear, or Missing.")
    source_type: Literal["text", "image", "audio", "combined"] = "text"
    confidence: float = Field(default=0.9, ge=0.0, le=1.0)
    what_needs_clarification: str | None = Field(
        default=None,
        description="For Unclear or Missing items, what specific decision is needed.",
    )
    related_area: str = Field(default="Features and functionality")


class AIAmbiguity(BaseModel):
    term: str = Field(description="Exact vague or subjective phrase from the input.")
    reason: str = Field(description="Why the term is ambiguous without measurable criteria.")
    impact: str = Field(default="Scope and acceptance criteria remain subjective.")


class AIContradiction(BaseModel):
    statement_a: str = Field(description="First conflicting requirement or quote.")
    statement_b: str = Field(description="Second conflicting requirement or quote.")
    explanation: str = Field(description="Why these two statements conflict. Do not silently resolve them.")


class AIClarificationQuestion(BaseModel):
    question_text: str = Field(description="Specific, client-facing clarification question.")
    reason: str = Field(description="Why this question matters before development begins.")
    related_requirement_desc: str = Field(
        default="",
        description="Description of the unclear or missing requirement this question resolves.",
    )
    category: str = Field(default="Features and functionality")
    priority: Literal["high", "medium", "low"] = "medium"
    answer_type: Literal["text", "choice", "boolean"] = "text"
    choices: list[str] = Field(default_factory=list)


class AIStructuredBrief(BaseModel):
    project_title: str
    project_overview: str
    problem_statement: str
    project_objectives: list[str] = Field(default_factory=list)
    target_audience: str = "To be confirmed"
    confirmed_requirements: list[str] = Field(default_factory=list)
    unclear_requirements: list[str] = Field(default_factory=list)
    missing_information: list[str] = Field(default_factory=list)
    functional_requirements: list[str] = Field(default_factory=list)
    non_functional_requirements: list[str] = Field(default_factory=list)
    design_expectations: str = "To be confirmed"
    technical_expectations: str = "To be confirmed"
    integrations: str = "To be confirmed"
    constraints: str = "To be confirmed"
    dependencies: str = "To be confirmed"
    timeline: str = "To be confirmed"
    budget: str = "To be confirmed"
    assumptions_requiring_approval: list[str] = Field(default_factory=list)
    out_of_scope_items: list[str] = Field(default_factory=list)
    open_questions: list[str] = Field(default_factory=list)
    acceptance_criteria: list[str] = Field(default_factory=list)
    project_readiness_summary: str = ""


class AIAnalysisOutput(BaseModel):
    project_title: str
    project_summary: str
    detected_objectives: list[str] = Field(default_factory=list)
    requirements: list[AIRequirement] = Field(default_factory=list)
    ambiguities: list[AIAmbiguity] = Field(default_factory=list)
    contradictions: list[AIContradiction] = Field(default_factory=list)
    clarification_questions: list[AIClarificationQuestion] = Field(default_factory=list)
    assumptions: list[str] = Field(default_factory=list)
    out_of_scope: list[str] = Field(default_factory=list)
    project_brief: AIStructuredBrief


# --- API Request / Response Schemas ---

class AnalyzeRequest(BaseModel):
    project_id: str | None = None
    title: str = Field(default="Untitled Project", max_length=200)
    domain: str = Field(default="Web Development", max_length=100)
    text: str = Field(min_length=1, max_length=40000, pattern=r"\S")
    source_type: Literal["text", "image", "audio", "combined"] = "text"


class RequirementUpdate(BaseModel):
    classification: Literal["Confirmed", "Unclear", "Missing"] | None = None
    description: str | None = Field(default=None, min_length=1, max_length=2000)
    evidence: str | None = None
    explanation: str | None = None
    resolution_status: Literal["open", "resolved", "reopened"] | None = None
    notes: str | None = None


class ClarificationCreate(BaseModel):
    question_text: str = Field(min_length=3, max_length=1000)
    reason: str = ""
    related_requirement_id: str | None = None
    category: str = "Features and functionality"
    priority: Literal["high", "medium", "low"] = "medium"


class AnswerItem(BaseModel):
    question_id: str | None = None
    question_text: str = ""
    status: Literal["unanswered", "answered", "undecided", "skipped"] = "answered"
    answer_text: str = ""
    skip_reason: str = ""


class AnswersSubmit(BaseModel):
    answers: list[AnswerItem] = Field(max_length=100)
    reanalyze: bool = True


class BriefUpdateRequest(BaseModel):
    brief_data: AIStructuredBrief | None = None
    markdown_content: str | None = Field(default=None, max_length=150000)
    change_summary: str = Field(default="Manual brief edit", max_length=300)


class ConversationMessageCreate(BaseModel):
    message: str = Field(min_length=1, max_length=8000, pattern=r"\S")
    conversation_id: str | None = None
