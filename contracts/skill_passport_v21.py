# { "Depends": "py-genlayer:1jb45aa8ynh2a9c9xn3b7qqh8sm5q93hwfp7jqmwsfhh8jpz09h6" }
"""Policy-scoped, atomic recognition of existing AI-assessed credentials."""
from genlayer import *
import hashlib
import json
import re

BOARD = "0xD0CD74bfD7BaEE48Bdc57304F062e8f17A1566A6"
REGISTRY = "0x2cb21FaE6d3c712f00004806e9e583a89910ce1c"
POLICY = "EXACT_SOURCE_RECOGNITION_V21"

def require(ok, why):
    if not ok:
        raise gl.vm.UserError(why)

def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"))

def digest(value):
    return hashlib.sha256(value.encode("utf-8")).hexdigest()

def wallet(value):
    require(type(value) is str and re.fullmatch(r"0x[a-fA-F0-9]{40}", value) is not None, "invalid wallet")
    return Address(value).as_hex.lower()

def positive(value):
    return type(value) is int and 0 < value <= 99999999

def parse(raw, limit):
    require(type(raw) is str and 0 < len(raw) <= limit, "invalid JSON input length")
    try:
        return json.loads(raw)
    except Exception:
        raise gl.vm.UserError("invalid JSON")

class SkillPassportV21(gl.Contract):
    board: Address
    registry: Address
    program_count: u256
    award_count: u256
    programs: TreeMap[u256, str]
    awards: TreeMap[str, str]

    def __init__(self):
        self.board = Address(BOARD)
        self.registry = Address(REGISTRY)
        self.program_count = u256(0)
        self.award_count = u256(0)

    def _actor(self):
        return gl.message.sender_address.as_hex.lower()

    def _program(self, pid):
        require(positive(pid) and pid <= int(self.program_count), "unknown program")
        return json.loads(self.programs[u256(pid)])

    def _key(self, pid, holder):
        return str(pid) + ":" + holder

    def _clients(self):
        board = gl.get_contract_at(self.board)
        reg = gl.get_contract_at(self.registry)
        binding = json.loads(reg.view().stats())
        require(wallet(binding["board"]) == self.board.as_hex.lower(), "registry binding mismatch")
        return board, reg

    def _snapshot(self, board, cid):
        require(positive(cid), "invalid challenge id")
        ch = json.loads(board.view().get_challenge(cid))
        require(ch["id"] == cid and positive(ch["version"]), "challenge identity mismatch")
        require(ch["rubric_sha256"] == digest(ch["rubric"]), "rubric digest mismatch")
        require(ch["fixture_sha256"] == digest(ch["reference_fixture"]), "fixture digest mismatch")
        return {"challenge_id": cid, "version": ch["version"], "issuer": wallet(ch["issuer"]),
                "title": ch["title"], "rubric_sha256": ch["rubric_sha256"],
                "fixture_sha256": ch["fixture_sha256"]}

    @gl.public.write
    def create_program(self, title: str, framework_json: str) -> int:
        require(type(title) is str and 8 <= len(title.strip()) <= 100, "invalid title")
        skills = parse(framework_json, 6000)
        require(type(skills) is list and 1 <= len(skills) <= 6, "require 1-6 skills")
        board, reg = self._clients()
        ids, challenge_ids, rubric_owners = set(), set(), {}
        frozen = []
        for skill in skills:
            require(type(skill) is dict and set(skill.keys()) == {"id","criterion","credits","source_challenge_ids"},
                    "invalid skill schema")
            sid, criterion, credits, sources = (skill["id"], skill["criterion"], skill["credits"],
                                                 skill["source_challenge_ids"])
            require(type(sid) is str and re.fullmatch(r"[A-Z][A-Z0-9_]{1,31}", sid) is not None,
                    "invalid skill id")
            require(sid not in ids, "duplicate skill")
            require(type(criterion) is str and 10 <= len(criterion.strip()) <= 500, "invalid criterion")
            require(type(credits) is int and 1 <= credits <= 100, "invalid credits")
            require(type(sources) is list and 1 <= len(sources) <= 3, "require 1-3 source challenges")
            snapshots = []
            for cid in sources:
                require(positive(cid), "invalid challenge id")
                require(cid not in challenge_ids, "source challenge already mapped")
                challenge_ids.add(cid)
                snap = self._snapshot(board, cid)
                rh = snap["rubric_sha256"]
                require(rh not in rubric_owners or rubric_owners[rh] == sid, "same rubric mapped to different skills")
                rubric_owners[rh] = sid
                snapshots.append(snap)
            ids.add(sid)
            frozen.append({"id": sid, "criterion": criterion.strip(), "credits": credits,
                           "sources": sorted(snapshots, key=lambda x: x["challenge_id"])})
        i = int(self.program_count) + 1
        p = {"id": i, "owner": self._actor(), "title": title.strip(), "skills": frozen,
             "policy": POLICY, "board": self.board.as_hex.lower(), "registry": self.registry.as_hex.lower()}
        p["program_hash"] = digest(canonical(p))
        self.programs[u256(i)] = canonical(p)
        self.program_count = u256(i)
        return i

    def _evaluate(self, p, holder, credential_ids):
        require(type(credential_ids) is list and len(credential_ids) == len(p["skills"]),
                "one credential per skill required")
        require(all(positive(cid) for cid in credential_ids), "invalid credential id")
        require(len(set(credential_ids)) == len(credential_ids), "duplicate credential")
        board, reg = self._clients()
        seen_evidence = set()
        entries = []
        for skill, cid in zip(p["skills"], credential_ids):
            c = json.loads(reg.view().get_credential(cid))
            require(c["id"] == cid and c["holder"] == holder, "credential identity mismatch")
            require(c["issuer"] != holder and c["verdict"] == "PASS", "credential not eligible")
            source = next((s for s in skill["sources"] if s["challenge_id"] == c["challenge_id"]), None)
            require(source is not None, "source challenge not recognized for skill")
            require(source == self._snapshot(board, c["challenge_id"]), "source snapshot changed")
            require(c["issuer"] == source["issuer"] and c["challenge_version"] == source["version"]
                    and c["rubric_sha256"] == source["rubric_sha256"], "credential policy mismatch")
            a = json.loads(board.view().get_attempt(c["attempt_id"]))
            require(a["id"] == c["attempt_id"] and a["challenge_id"] == c["challenge_id"]
                    and a["applicant"] == holder, "attempt identity mismatch")
            require(a["status"] == "ASSESSED" and a["verdict"] == "PASS", "attempt not passed")
            require(a["challenge_version"] == source["version"] and a["rubric_sha256"] == source["rubric_sha256"],
                    "attempt policy mismatch")
            eh = c["evidence_sha256"]
            require(eh == a["evidence_sha256"] == digest(a["evidence"]), "evidence digest mismatch")
            require(eh not in seen_evidence, "duplicate evidence")
            seen_evidence.add(eh)
            require(c["status"] in ("VALID", "REVOKED"), "unknown credential status")
            valid = c["status"] == "VALID"
            entries.append({"skill_id": skill["id"], "credential_id": cid, "issuer": source["issuer"],
                            "challenge_id": source["challenge_id"], "attempt_id": c["attempt_id"],
                            "rubric_sha256": source["rubric_sha256"], "fixture_sha256": source["fixture_sha256"],
                            "evidence_sha256": eh, "status": "RECOGNIZED" if valid else "REVOKED",
                            "credits": skill["credits"] if valid else 0})
        return {"program_id": p["id"], "program_hash": p["program_hash"], "holder": holder,
                "skills": entries, "credits": sum(x["credits"] for x in entries),
                "required_credits": sum(x["credits"] for x in p["skills"]),
                "eligible": holder != p["owner"] and all(x["status"] == "RECOGNIZED" for x in entries)}

    @gl.public.view
    def preview_qualification(self, program_id: int, holder: str, credential_ids_json: str) -> str:
        return canonical(self._evaluate(self._program(program_id), wallet(holder), parse(credential_ids_json, 200)))

    @gl.public.write
    def claim_qualification(self, program_id: int, credential_ids_json: str) -> str:
        p = self._program(program_id)
        holder = self._actor()
        require(holder != p["owner"], "program owner cannot self-award")
        key = self._key(program_id, holder)
        require(self.awards.get(key, "") == "", "qualification already awarded")
        ids = parse(credential_ids_json, 200)
        preview = self._evaluate(p, holder, ids)
        require(preview["eligible"], "required credentials not valid")
        award = {"program_id": program_id, "program_hash": p["program_hash"], "holder": holder,
                 "program_owner": p["owner"], "credential_ids": ids, "credits": preview["credits"],
                 "skills": preview["skills"], "policy": p["policy"]}
        award["award_hash"] = digest(canonical(award))
        self.awards[key] = canonical(award)
        self.award_count += u256(1)
        return award["award_hash"]

    @gl.public.view
    def get_qualification(self, program_id: int, holder: str) -> str:
        p = self._program(program_id)
        holder = wallet(holder)
        raw = self.awards.get(self._key(program_id, holder), "")
        if not raw:
            return canonical({"status": "NOT_AWARDED"})
        award = json.loads(raw)
        current = self._evaluate(p, holder, award["credential_ids"])
        valid = current["eligible"] and current["skills"] == award["skills"]
        return canonical({"status": "VALID" if valid else "INVALIDATED", "award": award, "current": current})

    @gl.public.view
    def get_program(self, program_id: int) -> str:
        return canonical(self._program(program_id))

    @gl.public.view
    def stats(self) -> str:
        return canonical({"version": "2.1", "policy": POLICY,
                          "board": self.board.as_hex, "registry": self.registry.as_hex,
                          "programs": int(self.program_count), "awards": int(self.award_count)})
