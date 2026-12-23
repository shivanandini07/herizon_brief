# BriefReady architecture
Flow: React -> FastAPI (/api) -> services -> Pydantic AI agent (OpenAI) -> SQLite
Inputs (text, image, audio) become text; the user reviews it; then analysis.
Rules: confirmed/unclear items must quote evidence that is found in the input (checked in code);
missing items have no evidence; contradictions are shown, never resolved.
Storage: one analyses table (source, result, answers, brief versions).
Design: ivory page, forest actions, deep-forest text; gold for highlights only (not small text).
Type: Quicksand (headings, matches logo), Nunito Sans (body).
Signature: the client's own words highlighted and linked to each requirement.
Dataset: 10,000 rows, only 815 unique inputs. Deduplicate before any evaluation.
