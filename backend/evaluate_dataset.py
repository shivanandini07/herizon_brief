"""Repeatable evaluation script for the BriefReady Synthetic Requirements Dataset.

Usage:
  cd backend
  .\\.venv\\Scripts\\python.exe evaluate_dataset.py --limit 10
"""
import argparse
import asyncio
import json
from collections import Counter
from pathlib import Path

from app.agents.requirement_pipeline import run_requirement_analysis
from app.config import settings


def load_deduplicated_examples(dataset_path: Path) -> list[dict]:
    data = json.loads(dataset_path.read_text(encoding="utf-8"))
    seen = set()
    unique = []
    for ex in data.get("examples", []):
        key = ex.get("input_text", "").strip()
        if key and key not in seen:
            seen.add(key)
            unique.append(ex)
    return unique


async def evaluate(limit: int, dataset_path: Path) -> dict:
    examples = load_deduplicated_examples(dataset_path)
    domains = Counter(ex["domain"] for ex in examples)
    scenarios = Counter(ex["scenario_type"] for ex in examples)

    summary = {
        "total_unique_examples": len(examples),
        "domains": dict(domains),
        "scenario_types": dict(scenarios),
        "evaluated": 0,
        "ai_configured": bool(settings.openai_api_key),
        "results": [],
    }

    if not settings.openai_api_key:
        print("OPENAI_API_KEY not set — skipping live LLM evaluation. Dataset stats:")
        print(json.dumps(summary, indent=2))
        return summary

    # Pick stratified sample across scenario types
    sample = []
    by_type: dict[str, list[dict]] = {}
    for ex in examples:
        by_type.setdefault(ex["scenario_type"], []).append(ex)
    while len(sample) < limit and any(by_type.values()):
        for stype in list(by_type.keys()):
            if by_type[stype] and len(sample) < limit:
                sample.append(by_type[stype].pop(0))

    contradiction_hits = 0
    contradiction_total = 0
    evidence_valid_count = 0
    total_reqs = 0

    for ex in sample:
        out = await run_requirement_analysis(ex["input_text"], domain=ex["domain"])
        total_reqs += len(out.requirements)
        evidence_valid_count += sum(
            1 for r in out.requirements
            if r.classification == "Missing" or (r.evidence and r.evidence.lower() in ex["input_text"].lower())
        )
        if ex["scenario_type"] == "contradictory":
            contradiction_total += 1
            if len(out.contradictions) > 0:
                contradiction_hits += 1

        summary["results"].append({
            "id": ex["id"],
            "domain": ex["domain"],
            "scenario_type": ex["scenario_type"],
            "reqs_extracted": len(out.requirements),
            "questions_generated": len(out.clarification_questions),
            "contradictions_found": len(out.contradictions),
        })

    summary["evaluated"] = len(sample)
    summary["evidence_grounding_rate"] = round(evidence_valid_count / max(total_reqs, 1), 3)
    if contradiction_total:
        summary["contradiction_detection_rate"] = round(contradiction_hits / contradiction_total, 3)

    print(json.dumps(summary, indent=2))
    return summary


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=5)
    parser.add_argument("--dataset", type=Path, default=Path(__file__).resolve().parent.parent / "dataset.json")
    args = parser.parse_args()
    asyncio.run(evaluate(args.limit, args.dataset))
