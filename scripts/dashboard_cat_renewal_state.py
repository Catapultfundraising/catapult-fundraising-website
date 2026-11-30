"""Source-free local submit journal. Never repairs or writes remote state."""
from datetime import datetime, timezone
import fcntl
import hashlib
import hmac
import json
import os
from pathlib import Path
import stat
import uuid


class StateBlocked(ValueError):
    pass


def now():
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode()


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def timestamp(value):
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if dt.isoformat(timespec="milliseconds").replace("+00:00", "Z") != value:
            raise ValueError()
        return dt.timestamp()
    except (ValueError, TypeError, AttributeError):
        raise StateBlocked("Invalid reconciliation timestamp.") from None


def bounded_json(path, limit):
    if path.is_symlink() or not path.is_file() or path.stat().st_size > limit:
        raise StateBlocked("Invalid bounded journal/evidence file.")
    try:
        raw = path.read_bytes()
        if len(raw) > limit:
            raise StateBlocked("Journal/evidence exceeded its bound.")
        return json.loads(raw), raw
    except (ValueError, UnicodeError):
        raise StateBlocked("Invalid journal/evidence JSON.") from None


class Journal:
    def __init__(self, directory, inventory):
        self.root = Path(directory or "")
        if not directory or not self.root.is_absolute() or self.root.resolve() != self.root or not self.root.is_dir():
            raise StateBlocked("Configure an existing approved absolute EMPLOYEE_CAT_REVALIDATION_STATE_DIR.")
        info = self.root.stat()
        if info.st_uid != os.getuid() or stat.S_IMODE(info.st_mode) & 0o077:
            raise StateBlocked("Run-state directory must be owned by this runner and mode 0700.")
        self.inventory = inventory
        self.inventory_sha = sha(compact(inventory))
        self.value = None
        self.lock = os.open(self.root / ".submit.lock", os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW, 0o600)
        try:
            fcntl.flock(self.lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            os.close(self.lock)
            raise StateBlocked("Another submit/reconciliation owns the journal lock.") from None

    def close(self):
        fcntl.flock(self.lock, fcntl.LOCK_UN)
        os.close(self.lock)

    def save(self, value):
        destination = self.root / (value["runId"] + ".json")
        temporary = self.root / ("." + str(uuid.uuid4()) + ".tmp")
        fd = os.open(temporary, os.O_CREAT | os.O_EXCL | os.O_WRONLY | os.O_NOFOLLOW, 0o600)
        try:
            with os.fdopen(fd, "wb") as stream:
                stream.write(compact(value) + b"\n")
                stream.flush()
                os.fsync(stream.fileno())
            os.replace(temporary, destination)
            directory = os.open(self.root, os.O_RDONLY | os.O_DIRECTORY)
            try:
                os.fsync(directory)
            finally:
                os.close(directory)
        finally:
            if temporary.exists():
                temporary.unlink()

    def prior(self):
        values = []
        for path in sorted(self.root.glob("*.json")):
            value, _ = bounded_json(path, 32000)
            if (not isinstance(value, dict) or value.get("schema") != "employee-cat-renewal-run/v1"
                    or path.name != value.get("runId", "") + ".json"
                    or value.get("status") not in ("open", "unresolved", "blocked", "complete", "reconciled")
                    or not isinstance(value.get("stages"), list)
                    or any(not isinstance(s, dict) or s.get("stage") not in ("started", "returned", "unresolved")
                           for s in value["stages"])):
                raise StateBlocked("Unknown or corrupt prior run journal; inspect read-only.")
            values.append(value)
        return values

    def begin(self, run_id):
        if any(value["status"] not in ("complete", "reconciled")
               or any(s.get("stage") != "returned" for s in value["stages"])
               and value["status"] != "reconciled" for value in self.prior()):
            raise StateBlocked("Unresolved prior run; explicit read-only reconciliation is required before ANY submit.")
        self.value = {"schema": "employee-cat-renewal-run/v1", "runId": run_id,
                      "inventorySha256": self.inventory_sha, "createdAt": now(),
                      "status": "open", "stages": []}
        self.save(self.value)

    def begin_intent(self, request, source_id):
        self.value["stages"].append({"client": request["client"], "sourceId": source_id,
                                    "phase": "begin_started", "beginSha256": sha(compact(request)), "beginProof": None,
                                    "observedAt": None, "requestSha256": None, "observationStartedAt": None,
                                    "stage": "started", "startedAt": now(), "returnedAt": None, "outcome": None})
        self.save(self.value)

    def confirmed(self, proof, capability):
        stage = self.value["stages"][-1]
        self.verify_status(proof, stage["client"], self.value["runId"], capability)
        check = proof["check"]
        if (not proof["renewalStarted"] or not proof["availabilityBlocked"] or proof["canBegin"] or proof["holdPresent"]
                or not check or check["phase"] != "pending" or check["runId"] != self.value["runId"]
                or check["receipt"] is not None or check["observationSha256"] is not None or proof["target"] is not None):
            raise StateBlocked("App has not confirmed this exact pending run; observe nothing.")
        stage.update(phase="begin_confirmed", beginProof=proof)
        self.save(self.value)  # durable signed confirmation BEFORE any Graph.

    def observing(self):
        stage = self.value["stages"][-1]
        if stage["phase"] != "begin_confirmed":
            raise StateBlocked("Graph requires durable signed pending confirmation.")
        stage.update(phase="observing", observationStartedAt=now())
        self.save(self.value)

    def started(self, request, source_id):
        stage = self.value["stages"][-1]
        if stage["phase"] != "observing" or stage["client"] != request["client"] or stage["sourceId"] != source_id:
            raise StateBlocked("No exact confirmed observation stage.")
        stage.update(phase="completion_started", observedAt=request["observedAt"], requestSha256=sha(compact(request)))
        self.save(self.value)  # fsync and directory fsync complete BEFORE completion POST.

    def returned(self, result):
        stage = self.value["stages"][-1]
        stage.update(stage="returned", phase="completed", returnedAt=now(),
                     outcome={k: result.get(k) for k in ("outcome", "held", "checkedAt", "replayed")})
        self.save(self.value)

    def unresolved(self):
        if not self.value or self.value["status"] != "open":
            return
        self.value["status"] = "unresolved"
        self.value["stoppedAt"] = now()
        if self.value["stages"] and self.value["stages"][-1]["stage"] == "started":
            self.value["stages"][-1]["stage"] = "unresolved"
        self.save(self.value)

    def complete(self, blocked=False):
        self.value["status"] = "blocked" if blocked else "complete"
        self.value["completedAt"] = now()
        self.save(self.value)

    def pending(self, run_id):
        run = next((v for v in self.prior() if v["runId"] == run_id), None)
        if not run or run["status"] in ("complete", "reconciled") or run["inventorySha256"] != self.inventory_sha:
            raise StateBlocked("No matching unresolved fixed-inventory run.")
        return run, [s for s in run["stages"] if s["stage"] != "returned" or (s.get("outcome") or {}).get("held") is True]

    def verify_status(self, value, client, run_id, capability):
        binding = next(b for b in self.inventory["sources"] if b["client"] == client)
        keys = {"schema", "inventorySha256", "activationId", "allowlistSha256", "client", "sourceId", "generation", "manifestSha256", "sourceBindingSha256", "runId", "checkedAt", "holdPresent", "renewalStarted", "check", "availabilityBlocked", "canBegin", "current", "target", "published", "signature"}
        if not isinstance(value, dict) or set(value) != keys:
            raise StateBlocked("Invalid bounded reconciliation status.")
        unsigned = {k: v for k, v in value.items() if k != "signature"}
        expected = hmac.new(capability.encode(), b"employee-cat-source-reconciliation/v1\n" + compact(unsigned), hashlib.sha256).hexdigest()
        if (value["schema"] != "employee-cat-source-reconciliation/v1" or value["inventorySha256"] != self.inventory_sha
                or value["activationId"] != self.inventory["activationId"] or value["allowlistSha256"] != self.inventory["allowlistSha256"]
                or any(value[k] != binding[k] for k in ("client", "sourceId", "generation", "manifestSha256", "sourceBindingSha256"))
                or value["runId"] != run_id or not isinstance(value["signature"], str)
                or len(value["signature"]) != 64 or any(c not in "0123456789abcdef" for c in value["signature"])
                or not hmac.compare_digest(expected, value["signature"])
                or any(type(value[k]) is not bool for k in ("holdPresent", "published", "renewalStarted", "availabilityBlocked", "canBegin"))):
            raise StateBlocked("Purpose-auth status signature or exact binding failed.")
        age = timestamp(now()) - timestamp(value["checkedAt"])
        if age < 0 or age > 120:
            raise StateBlocked("Reconciliation status is stale or future.")
        check = value["check"]
        if check is not None and (not isinstance(check, dict) or set(check) != {"runId", "phase", "startedAt", "completedAt", "receipt", "observationSha256"}
                                  or check["phase"] not in ("pending", "completing", "completed", "blocked")):
            raise StateBlocked("Invalid app check state.")
        if ((value["renewalStarted"] and check is None or check and check["phase"] != "completed" or value["holdPresent"])
                and (not value["availabilityBlocked"] or value["canBegin"])):
            raise StateBlocked("Pending/blocked state cannot authorize another run.")
        if value["canBegin"] == value["availabilityBlocked"]:
            raise StateBlocked("Inconsistent app availability.")
        return binding

    def reconcile_status(self, run_id, statuses, capability, operator, observer_stopped):
        # Only fresh purpose-auth GET proofs, never a local "resolved:true" flag
        # or a repair/retry/adoption of an uncertain remote write.
        run, pending = self.pending(run_id)
        if not isinstance(operator, str) or not 1 <= len(operator.strip()) <= 80 or observer_stopped is not True or len(statuses) != len(pending):
            raise StateBlocked("Release owner must identify themselves and confirm the previous observer exited/drained.")
        results = []
        for stage, value in zip(pending, statuses):
            self.verify_status(value, stage["client"], run_id, capability)
            check = value["check"]
            if check and check["runId"] == run_id and check["observationSha256"] is not None and check["observationSha256"] != stage["requestSha256"]:
                raise StateBlocked("App completion claim differs from the journal's exact request.")
            target, current = value["target"], value["current"]
            def valid_summary(s):
                return isinstance(s, dict) and set(s) == {"runId", "sha256", "outcome", "held", "checkedAt", "observationSha256"} and type(s["held"]) is bool and s["outcome"] in ("unchanged", "review_hold", "transient")
            if target is not None and (not valid_summary(target) or target["runId"] != run_id or target["observationSha256"] != stage["requestSha256"]):
                raise StateBlocked("Status does not match the exact uncertain request.")
            if current is not None and not valid_summary(current):
                raise StateBlocked("Invalid current status.")
            if value["published"] != bool(target and current and target["sha256"] == current["sha256"] and target["runId"] == current["runId"]):
                raise StateBlocked("Inconsistent published status.")
            if (target and target["held"] or current and current["held"]) and not value["holdPresent"]:
                raise StateBlocked("Known hold without its durable marker requires separate reviewed recovery.")
            disposition = "published" if value["published"] else "unpublished" if target else "not_written"
            results.append({"client": stage["client"], "disposition": disposition, "status": value})
        run.update(status="blocked" if any(not s["status"]["canBegin"] for s in results) else "reconciled", reconciledAt=now(),
                   reconciliation={"operator": operator.strip(), "observerStopped": True, "sources": results})
        self.save(run)
        return results
