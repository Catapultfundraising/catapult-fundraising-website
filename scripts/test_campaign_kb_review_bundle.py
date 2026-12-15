"""Fictional offline package tests, including the real publication bridge stop."""
import base64
import copy
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

import campaign_kb_review_bundle as bundle


def fixture():
    quote = "Review the donor's interests before planning an ask."
    raw = ("Fictional Client internal transcript.\n" + quote).encode("utf-8")
    source = {"id": "meeting-one", "kind": "granola", "revision": "v1", "basis": "full_transcript", "complete": True, "withdrawn": False, "sourceSha256": bundle.digest(raw), "bytesBase64": base64.b64encode(raw).decode("ascii")}
    current = {"schema": 1, "runId": "fictional-week-2", "asOf": "2026-12-11T12:00:00Z", "inventoryComplete": True, "sources": [source]}
    row = {"id": "AD-001", "section": "Preparation", "question": "How should we prepare for an ask?", "text": "Review the donor's interests before planning an ask.", "sourceId": source["id"], "sourceRevision": source["revision"], "sourceSha256": source["sourceSha256"], "supportStart": raw.decode().index(quote), "supportEnd": len(raw.decode()), "supportSha256": bundle.digest(quote.encode())}
    decision = {"candidateSha256": bundle.digest(bundle.canonical(row)), "authorship": "catapult", "reusable": True, "redactionsResolved": True, "revoked": False}
    cache = {"schema": 1, "candidates": [row], "decisions": [decision]}
    old = copy.deepcopy(current)
    old["runId"], old["asOf"] = "fictional-week-1", "2026-12-04T12:00:00Z"
    return current, old, cache


class ReviewBundleTests(unittest.TestCase):
    def run_build(self, current=None, old=None, cache=None):
        a, b, c = fixture()
        return bundle.build(current or a, old or b, cache or c, ["Fictional Client"], {"snapshot": "a" * 64})

    def reasons(self, files):
        return json.loads(files["private/provenance.json"])["holds"][0]["reasons"]

    def test_clean_projection_is_separate_from_exact_private_evidence(self):
        files = self.run_build()
        clean = json.loads(files["review/passages.json"])
        private = json.loads(files["private/provenance.json"])
        self.assertEqual(len(clean), 1)
        self.assertEqual(set(clean[0]), {"id", "section", "question", "text"})
        self.assertNotIn("sourceId", files["review/passages.json"].decode())
        self.assertEqual(private["evidence"][0]["exactSupport"], fixture()[2]["candidates"][0]["text"])
        approval = json.loads(files["approval-request.json"])
        self.assertEqual(approval["state"], "PUBLICATION_HELD")
        self.assertIs(approval["approved"], False)
        self.assertIs(approval["redactionsResolved"], False)
        self.assertIs(approval["currentRemoteObservationVerified"], False)

    def test_same_size_revision_hash_change_holds_cached_evidence(self):
        current, old, cache = fixture()
        raw = base64.b64decode(current["sources"][0]["bytesBase64"]).replace(b"interests", b"interview")
        current["sources"][0].update(sourceSha256=bundle.digest(raw), bytesBase64=base64.b64encode(raw).decode())
        files = self.run_build(current, old, cache)
        self.assertIn("stale_source_binding", self.reasons(files))
        self.assertEqual(json.loads(files["private/provenance.json"])["sourceChanges"]["meeting-one"]["state"], "changed")
        self.assertEqual(json.loads(files["review/passages.json"]), [])

    def test_revision_only_change_also_invalidates_cache(self):
        current, old, cache = fixture()
        current["sources"][0]["revision"] = "v2"
        self.assertIn("stale_source_binding", self.reasons(self.run_build(current, old, cache)))

    def test_removal_and_withdrawal_never_reuse_old_passage(self):
        current, old, cache = fixture()
        current["sources"] = []
        files = self.run_build(current, old, cache)
        self.assertIn("source_not_in_current_snapshot", self.reasons(files))
        self.assertEqual(json.loads(files["private/provenance.json"])["sourceChanges"]["meeting-one"]["state"], "removed")
        current = fixture()[0]
        current["sources"][0]["withdrawn"] = True
        self.assertIn("source_withdrawn", self.reasons(self.run_build(current, old, cache)))

    def test_incomplete_inventory_does_not_claim_removal_or_review_ready(self):
        current, old, cache = fixture()
        current["inventoryComplete"], current["sources"] = False, []
        files = self.run_build(current, old, cache)
        self.assertIn("inventory_incomplete", self.reasons(files))
        self.assertEqual(json.loads(files["private/provenance.json"])["sourceChanges"]["meeting-one"]["state"], "unobserved")

    def test_prior_withdrawal_does_not_silently_restore_candidate(self):
        current, old, cache = fixture()
        old["sources"][0]["withdrawn"] = True
        self.assertIn("source_previously_withdrawn", self.reasons(self.run_build(current, old, cache)))

    def test_granola_summary_and_incomplete_transcript_are_not_primary_evidence(self):
        for key, value, reason in [("basis", "summary", "unsupported_evidence_basis"), ("complete", False, "source_incomplete")]:
            current, old, cache = fixture()
            current["sources"][0][key] = value
            self.assertIn(reason, self.reasons(self.run_build(current, old, cache)))

    def test_hash_bound_review_rechecked_for_changed_candidate(self):
        current, old, cache = fixture()
        cache["candidates"][0]["text"] += " Always solicit immediately."
        self.assertIn("missing_hash_bound_eligibility_review", self.reasons(self.run_build(current, old, cache)))

    def test_authorship_scope_redaction_and_revocation_holds(self):
        for key, value, reason in [("authorship", "third_party", "authorship_not_catapult"), ("reusable", False, "client_only_or_unresolved_scope"), ("redactionsResolved", False, "redactions_unresolved"), ("revoked", True, "candidate_revoked")]:
            current, old, cache = fixture()
            cache["decisions"][0][key] = value
            self.assertIn(reason, self.reasons(self.run_build(current, old, cache)))

    def test_exact_support_offsets_hash_and_privacy_checks(self):
        for replacement, reason in [("Fictional Client recommends an ask.", "known_identity_in_projection"), ("Ask for $500.", "unsafe_review_projection"), ("Email private@example.invalid.", "unsafe_review_projection")]:
            current, old, cache = fixture()
            cache["candidates"][0]["text"] = replacement
            cache["decisions"][0]["candidateSha256"] = bundle.digest(bundle.canonical(cache["candidates"][0]))
            self.assertIn(reason, self.reasons(self.run_build(current, old, cache)))
        current, old, cache = fixture()
        cache["candidates"][0]["supportStart"] += 1
        cache["decisions"][0]["candidateSha256"] = bundle.digest(bundle.canonical(cache["candidates"][0]))
        self.assertIn("support_mismatch", self.reasons(self.run_build(current, old, cache)))

    def test_strict_scalar_duplicate_identity_time_and_byte_validation(self):
        for edit in [lambda c: c.update(inventoryComplete="true"), lambda c: c["sources"].append(copy.deepcopy(c["sources"][0])), lambda c: c.update(asOf="2026-02-30T00:00:00Z"), lambda c: c["sources"][0].update(sourceSha256="0" * 64)]:
            current, old, cache = fixture()
            edit(current)
            with self.assertRaises(bundle.InputError):
                self.run_build(current, old, cache)
        current, old, cache = fixture()
        cache["candidates"][0]["supportStart"] = True
        with self.assertRaises(bundle.InputError):
            self.run_build(current, old, cache)
        current, old, cache = fixture()
        cache["candidates"][0]["publicationApproved"] = True
        with self.assertRaises(bundle.InputError):
            self.run_build(current, old, cache)

    def test_cli_package_hashes_no_clobber_and_duplicate_json(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            current, old, cache = fixture()
            for name, value in [("current.json", current), ("old.json", old), ("cache.json", cache)]:
                (root / name).write_bytes(bundle.canonical(value))
            (root / "names.txt").write_text("Fictional Client\n")
            command = [sys.executable, str(Path(bundle.__file__)), "--snapshot", str(root / "current.json"), "--previous", str(root / "old.json"), "--candidates", str(root / "cache.json"), "--blocklist", str(root / "names.txt"), "--out", str(root / "package")]
            result = subprocess.run(command, capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(json.loads(result.stdout)["state"], "PUBLICATION_HELD")
            manifest = json.loads((root / "package/manifest.json").read_bytes())
            for name, expected in manifest["files"].items():
                raw = (root / "package" / name).read_bytes()
                self.assertEqual(bundle.digest(raw), expected["sha256"])
                self.assertEqual(len(raw), expected["bytes"])
            before = (root / "package/manifest.json").read_bytes()
            self.assertEqual(subprocess.run(command, capture_output=True).returncode, 2)
            self.assertEqual((root / "package/manifest.json").read_bytes(), before)
            (root / "duplicate.json").write_text('{"schema":1,"schema":2}')
            with self.assertRaises(bundle.InputError):
                bundle.load_json(root / "duplicate.json", 100)

    def test_existing_publication_bridge_rejects_the_package(self):
        # Explicit named copy supplied by the operator, never searched/discovered.
        owner = os.environ.get("CAT_PUBLICATION_GATE_REFERENCE")
        self.assertTrue(owner, "Set CAT_PUBLICATION_GATE_REFERENCE to the unchanged named bridge copy")
        spec = importlib.util.spec_from_file_location("existing_publication_gate", owner)
        gate = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(gate)
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            review = root / "review.json"
            review.write_bytes(self.run_build()["approval-request.json"])
            cli = root / "fictional-cli.js"
            cli.write_text('throw Error("must not execute");')
            args = type("Args", (), {"review": review, "gate_cli": cli})
            with self.assertRaisesRegex(RuntimeError, "Explicit resolved publication review and gate required"):
                gate.preflight(args)


if __name__ == "__main__":
    unittest.main(verbosity=2)
