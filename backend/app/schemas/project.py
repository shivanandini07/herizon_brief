from pydantic import BaseModel, Field


class ProjectCreate(BaseModel):
    title: str = Field(default="Untitled Project", min_length=1, max_length=200)
    domain: str = Field(default="Web Development", min_length=1, max_length=100)
    initial_text: str = Field(default="", max_length=40000)


class ProjectUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    domain: str | None = Field(default=None, min_length=1, max_length=100)
    status: str | None = None


class ProjectInputOut(BaseModel):
    id: str
    input_type: str
    raw_text: str
    file_name: str | None = None
    mime_type: str | None = None
    file_size: int | None = None
    storage_path: str | None = None
    extracted_text: str
    created_at: str


class ProjectSummaryOut(BaseModel):
    id: str
    title: str
    domain: str
    status: str
    created_at: str
    updated_at: str
    confirmed_count: int = 0
    unclear_count: int = 0
    missing_count: int = 0
    open_questions_count: int = 0
    brief_version_count: int = 0
