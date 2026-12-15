"""Fictional-only composition of restricted local exporters and actual TS gate.

Supply the reviewed operator-source directory explicitly. Never discovers or
loads a real private archive. No SDK imports, provider calls or remote writes.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import time

parser = argparse.ArgumentParser()
parser.add_argument("--operator-dir", type=Path, required=True)
args = parser.parse_args()
root = Path.cwd()
gate = root / "scripts/export-approved-knowledge.cjs"
passed = 0


def digest(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def save(path, value):
    path.write_text(json.dumps(value))


def review(path, candidate, kind, inputs):
    versions = sorted({hashlib.sha256(p.read_bytes()).hexdigest() for p in inputs if p.exists()})
    save(path, {"kind": "launch-publication-review-v1", "artifactKind": kind,
                "policy": "launch-reuse-v1", "audience": "launch-clients",
                "candidateHash": digest(candidate), "sourceVersions": versions,
                "approved": True, "redactionsResolved": True, "revoked": False,
                "expiresAt": int(time.time() * 1000) + 600000})


def run(script, source, approval, out):
    return subprocess.run(["python3", str(args.operator_dir / script),
                           "--source-dir", str(source), "--review", str(approval),
                           "--gate-cli", str(gate), "--out", str(out)],
                          capture_output=True, text=True, check=False)


def ok(name):
    global passed
    passed += 1
    print(f"ok {passed} - {name}", flush=True)


with tempfile.TemporaryDirectory(prefix="launch-operator-proof-") as temporary:
    base = Path(temporary)
    topic = base / "topics"
    topic.mkdir()
    raw = {"topic": "Volunteer practice", "approved": True,
           "guidance": {"title": "Volunteer practice", "summary": "Prepare a listening question.",
                        "key_points": ["Rehearse together."], "common_questions": [{"q": "How?", "a": "Practice."}],
                        "contains_specific_names_or_amounts": False}, "trace": {"private": "FICTIONAL PRIVATE TRACE"}}
    candidate = [{"topic": raw["topic"], "title": raw["guidance"]["title"], "summary": raw["guidance"]["summary"],
                  "points": raw["guidance"]["key_points"], "qa": raw["guidance"]["common_questions"]}]
    input_path = topic / "guidance.jsonl"
    input_path.write_text(json.dumps(raw) + "\n")
    approval, out = base / "review.json", base / "published.json"
    review(approval, candidate, "guidance", [input_path])
    result = run("campaign_kb_export.py", topic, approval, out)
    assert result.returncode == 0, result.stderr
    assert json.loads(out.read_text()) == candidate
    assert "PRIVATE" not in out.read_text()
    ok("actual topic exporter -> shared Node/TS gate -> exact safe projection")
    old = out.read_bytes()
    raw["approved"] = False
    input_path.write_text(json.dumps(raw) + "\n")
    review(approval, candidate, "guidance", [input_path])
    assert run("campaign_kb_export.py", topic, approval, out).returncode != 0
    assert out.read_bytes() == old
    ok("unapproved staged topic cannot publish even with matching candidate/source review")
    raw["approved"] = True
    input_path.write_text(json.dumps(raw) + "\n")
    assert run("campaign_kb_export.py", topic, approval, out).returncode != 0
    assert out.read_bytes() == old
    ok("source-only byte change invalidates existing review and preserves old output")

    website = base / "website"
    website.mkdir()
    blocklist = base / "blocklist.txt"
    blocklist.write_text("")
    page = {"url": "https://www.catapultfr.com/training", "title": "Volunteer practice",
            "text": "Prepare a listening question and rehearse a clear next step together."}
    pages_path = website / "pages.json"
    save(pages_path, [page])
    batch = [{"url": page["url"], "text": page["text"]}]
    cache_path = website / "redactions-0.json"
    cache = {"digest": hashlib.sha256(json.dumps(batch, sort_keys=True).encode()).hexdigest(),
             "result": {"pages": [{"url": page["url"], "redactions": []}]}}
    save(cache_path, cache)
    candidate = [{"id": hashlib.sha256((page["url"] + "#0").encode()).hexdigest()[:16],
                  "url": page["url"], "title": page["title"], "text": page["text"]}]
    review(approval, candidate, "website", [pages_path, cache_path, blocklist])
    result = run("campaign_website_export.py", website, approval, out)
    assert result.returncode == 0, result.stderr
    assert json.loads(out.read_text()) == candidate
    old = out.read_bytes()
    ok("actual website exporter -> cached redactions -> shared gate, no SDK/AI call")
    cache["result"]["pages"][0]["redactions"] = ["unresolved nonexistent span"]
    save(cache_path, cache)
    review(approval, candidate, "website", [pages_path, cache_path, blocklist])
    assert run("campaign_website_export.py", website, approval, out).returncode != 0
    assert out.read_bytes() == old
    ok("unresolved redaction refuses publication despite claimed resolved approval")
    cache["result"]["pages"] = []
    save(cache_path, cache)
    review(approval, candidate, "website", [pages_path, cache_path, blocklist])
    assert run("campaign_website_export.py", website, approval, out).returncode != 0
    assert out.read_bytes() == old
    ok("missing cached page coverage refuses publication")
    cache_path.unlink()
    assert run("campaign_website_export.py", website, approval, out).returncode != 0
    assert out.read_bytes() == old
    ok("missing redaction cache never invokes provider or replaces artifact")
print(f"# {passed} actual local exporter/shared-gate regressions passed; all source material fictional.")
