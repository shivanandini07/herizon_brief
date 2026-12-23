# BriefReady — Clarity Before Development

BriefReady is an AI-powered requirements clarification and project briefing platform built with **React 19 + Vite + Tailwind CSS + Motion + GSAP + Three.js** on the frontend and **FastAPI + Pydantic AI + OpenAI + SQLAlchemy** on the backend.

## Features
- **Multimodal Input**: Unstructured text, multiple reference images (vision extraction), and English voice recording (Whisper transcription).
- **Evidence-Grounded Classification**: Separates requirements into `Confirmed`, `Unclear`, and `Missing` with exact quote verification (`verify_analysis_evidence`).
- **Ambiguity & Contradiction Detection**: Flags subjective phrases and surfaces conflicting constraints side-by-side without silent assumptions.
- **Intelligent Clarification Engine**: Generates targeted client questions, supports `answered` / `undecided` / `skipped` states, and dynamically refines the brief.
- **22-Section Editable Brief & Exports**: Inline editing, version history, and branded **PDF**, **DOCX**, **Markdown**, and **JSON** exports.
- **Persistent Project History**: Search, sort, resume, and audit projects stored in SQLite (or PostgreSQL/Supabase via `DATABASE_URL`).

## Setup & Startup

### 1. Backend (FastAPI + Pydantic AI)
```powershell
cd backend
copy .env.example .env
# Edit backend/.env and add your OPENAI_API_KEY (and optional DATABASE_URL for Supabase/PostgreSQL)
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (React + Vite)
```powershell
cd frontend
copy .env.example .env
# Ensure VITE_API_URL=http://localhost:8000 is set in frontend/.env
npm run dev
```

### 3. Tests & Dataset Evaluation
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest tests/test_api_and_pipeline.py -v
.\.venv\Scripts\python.exe evaluate_dataset.py --limit 10
```

### 4. Production Build
```powershell
cd frontend
npm run build
```
