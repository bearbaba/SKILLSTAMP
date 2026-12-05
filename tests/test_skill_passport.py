"""Offline tests of the actual contract using a minimal deterministic GenLayer stub.
These tests do not represent real GenVM execution or live AI consensus.
"""
import copy
import hashlib
import importlib.util
import json
import pathlib
import sys
import types
import unittest
from unittest.mock import patch

class UserError(Exception):
    pass

class Address:
    def __init__(self, text):
        self.as_hex = text.lower()

class Return:
    def __init__(self, data):
        self.calldata = data

class Stub:
    def __init__(self):
        self.message = types.SimpleNamespace(sender_address=Address("0x" + "1"*40))
        self.public = types.SimpleNamespace(write=lambda f: f, view=lambda f: f)
        self.Contract = object
        self.nondet = types.SimpleNamespace(exec_prompt=self.prompt)
        self.vm = types.SimpleNamespace(UserError=UserError, Return=Return,
                                        run_nondet_unsafe=self.consensus)
        self.sources = {}
        self.labels = ["MATCHED", "MATCHED"]
        self.calls = 0
        self.last_prompt = ""
    def prompt(self, text):
        self.last_prompt = text
        self.calls += 1
        return self.labels.pop(0)
    def consensus(self, decide, validate):
        label = decide()
        if not validate(Return(label)):
            raise UserError("mock disagreement")
        return label
    def get_contract_at(self, addr):
        return types.SimpleNamespace(view=lambda: self.sources[addr.as_hex])

def digest(s):
    return hashlib.sha256(s.encode()).hexdigest()

OWNER = "0x" + "1"*40
HOLDER = "0x" + "2"*40
ISSUER_A = "0x" + "3"*40
ISSUER_B = "0x" + "4"*40
OTHER = "0x" + "5"*40

class PassportTests(unittest.TestCase):
    def setUp(self):
        self.gl = Stub()
        shim = types.ModuleType("genlayer")
        shim.gl = self.gl
        shim.Address = Address
        shim.u256 = int
        shim.TreeMap = dict
        spec = importlib.util.spec_from_file_location(
            "passport_under_test", pathlib.Path(__file__).resolve().parents[1] / "contracts" / "skill_passport.py")
        self.mod = importlib.util.module_from_spec(spec)
        with patch.dict(sys.modules, {"genlayer": shim}):
            spec.loader.exec_module(self.mod)
        self.p = self.mod.SkillPassport()
        for name in ("programs","receipts","slots","used_evidence","used_credential","assessed_inputs","awards"):
            setattr(self.p, name, {})
        self.creds, self.attempts, self.challenges = {}, {}, {}
        self.gl.sources[self.mod.REGISTRY.lower()] = types.SimpleNamespace(
            stats=lambda: json.dumps({"board": self.mod.BOARD}),
            get_credential=lambda i: json.dumps(self.creds[i]))
        self.gl.sources[self.mod.BOARD.lower()] = types.SimpleNamespace(
            get_attempt=lambda i: json.dumps(self.attempts[i]),
            get_challenge=lambda i: json.dumps(self.challenges[i]))
        self.make_source(1, ISSUER_A, "Evidence showing deterministic event deduplication using transaction index.")
        self.make_source(2, ISSUER_B, "Evidence showing a signed API integration with authenticated error handling.")
        self.make_source(3, ISSUER_B, self.attempts[1]["evidence"])
        self.skills = [{"id":"EVENTS","criterion":"Demonstrate deterministic event indexing and duplicate suppression.","credits":3},
                       {"id":"API","criterion":"Demonstrate authenticated integration and explicit API error handling.","credits":2}]
        self.pid = self.p.create_program("Developer qualification", json.dumps(self.skills),
                                         json.dumps([ISSUER_A, ISSUER_B]))
        self.actor(HOLDER)
    def actor(self, who):
        self.gl.message.sender_address = Address(who)
    def make_source(self, i, issuer, evidence):
        rubric = "Assess the submitted response for a clearly demonstrated technical competency."
        fixture = "Synthetic reference fixture for the bounded assessment."
        self.creds[i] = {"id":i,"attempt_id":i,"challenge_id":i,"holder":HOLDER,"issuer":issuer,
                         "status":"VALID","verdict":"PASS","challenge_version":1,
                         "evidence_sha256":digest(evidence),"rubric_sha256":digest(rubric)}
        self.attempts[i] = {"id":i,"challenge_id":i,"applicant":HOLDER,"status":"ASSESSED","verdict":"PASS",
                            "challenge_version":1,"evidence":evidence,"evidence_sha256":digest(evidence),
                            "rubric_sha256":digest(rubric)}
        self.challenges[i] = {"id":i,"issuer":issuer,"version":1,"rubric":rubric,"rubric_sha256":digest(rubric),
                              "reference_fixture":fixture,"fixture_sha256":digest(fixture)}
    def assess(self, skill, cred, label="MATCHED"):
        self.gl.labels = [label,label]
        return self.p.assess_credit(self.pid,skill,cred)
    def progress(self):
        return json.loads(self.p.get_progress(self.pid,HOLDER))
    def award(self):
        self.actor(OWNER)
        return self.p.award_qualification(self.pid,HOLDER)
    def test_two_independent_issuers_and_award(self):
        r1 = self.assess("EVENTS",1)
        self.assertEqual(self.progress()["credits"],3)
        self.assertFalse(self.progress()["eligible"])
        r2 = self.assess("API",2)
        self.assertTrue(self.progress()["eligible"])
        self.assertEqual(self.progress()["credits"],5)
        h = self.award()
        q = json.loads(self.p.get_qualification(self.pid,HOLDER))
        self.assertEqual(q["status"],"VALID")
        self.assertEqual(q["award"]["award_hash"],h)
        self.assertEqual(q["award"]["receipt_ids"],[r1,r2])
        self.assertIn(self.attempts[2]["evidence"],self.gl.last_prompt)
    def test_partial_no_credit(self):
        rid = self.assess("API",2,"PARTIAL")
        self.assertEqual(json.loads(self.p.get_receipt(rid))["credits"],0)
        self.assertFalse(self.progress()["eligible"])
        with self.assertRaisesRegex(UserError,"already assessed"):
            self.assess("API",2)
        self.make_source(4, ISSUER_B, "New distinct evidence showing the authentication flow and explicit API error handling.")
        self.assess("API",4)
        self.assertEqual(self.progress()["credits"],2)
    def test_unproven_no_credit(self):
        self.assess("API",2,"UNPROVEN")
        self.assertEqual(self.progress()["credits"],0)
    def test_duplicate_slot(self):
        self.assess("EVENTS",1)
        with self.assertRaisesRegex(UserError,"skill already credited"):
            self.assess("EVENTS",2)
    def test_same_credential_other_slot(self):
        self.assess("EVENTS",1)
        with self.assertRaisesRegex(UserError,"already credited"):
            self.assess("API",1)
    def test_same_evidence_different_credential(self):
        self.assess("EVENTS",1)
        with self.assertRaisesRegex(UserError,"evidence already credited"):
            self.assess("API",3)
    def test_wrong_wallet(self):
        self.actor(OTHER)
        with self.assertRaisesRegex(UserError,"holder mismatch"):
            self.assess("EVENTS",1)
    def test_untrusted_issuer(self):
        self.make_source(4, OTHER, "An otherwise distinct proof that is not from an approved issuer.")
        with self.assertRaisesRegex(UserError,"issuer not trusted"):
            self.assess("EVENTS",4)
    def test_revoked_before_assessment(self):
        self.creds[1]["status"]="REVOKED"
        with self.assertRaisesRegex(UserError,"not valid"):
            self.assess("EVENTS",1)
    def test_revoked_before_award(self):
        self.assess("EVENTS",1)
        self.assess("API",2)
        self.creds[1]["status"]="REVOKED"
        self.assertEqual(self.progress()["credits"],2)
        with self.assertRaisesRegex(UserError,"missing or invalid"):
            self.award()
    def test_revoked_after_award(self):
        self.assess("EVENTS",1)
        self.assess("API",2)
        self.award()
        self.creds[2]["status"]="REVOKED"
        q = json.loads(self.p.get_qualification(self.pid,HOLDER))
        self.assertEqual(q["status"],"INVALIDATED")
        self.assertEqual(q["award"]["credits"],5)
    def test_invalidated_slot_replacement(self):
        self.assess("EVENTS",1)
        self.creds[1]["status"]="REVOKED"
        self.make_source(4, ISSUER_A, "New and independent evidence of deterministic event indexing.")
        self.assess("EVENTS",4)
        self.assertEqual(self.progress()["credits"],3)
    def test_evidence_hash_tamper(self):
        self.attempts[1]["evidence"]="Tampered"
        with self.assertRaisesRegex(UserError,"evidence digest mismatch"):
            self.assess("EVENTS",1)
    def test_rubric_hash_tamper(self):
        self.challenges[1]["rubric"]="Tampered"
        with self.assertRaisesRegex(UserError,"rubric digest mismatch"):
            self.assess("EVENTS",1)
    def test_unavailable_source_fail_closed(self):
        self.assess("EVENTS",1)
        del self.creds[1]
        self.assertEqual(self.progress()["credits"],0)
    def test_owner_only_award(self):
        with self.assertRaisesRegex(UserError,"program owner only"):
            self.p.award_qualification(self.pid,HOLDER)
    def test_award_replay(self):
        self.assess("EVENTS",1)
        self.assess("API",2)
        self.award()
        with self.assertRaisesRegex(UserError,"already awarded"):
            self.award()
    def test_disagreement_does_not_write(self):
        self.gl.labels=["MATCHED","PARTIAL"]
        with self.assertRaisesRegex(UserError,"disagreement"):
            self.p.assess_credit(self.pid,"EVENTS",1)
        self.assertEqual(self.p.receipt_count,0)
        self.assertEqual(self.progress()["credits"],0)
    def test_wrong_registry_binding(self):
        self.gl.sources[self.mod.REGISTRY.lower()].stats=lambda: json.dumps({"board":OTHER})
        with self.assertRaisesRegex(UserError,"binding mismatch"):
            self.assess("EVENTS",1)
    def test_duplicate_skill_rejected(self):
        with self.assertRaisesRegex(UserError,"duplicate skill"):
            self.p.create_program("Another program",json.dumps([self.skills[0],self.skills[0]]),json.dumps([ISSUER_A]))
    def test_owner_cannot_claim(self):
        self.actor(OWNER)
        with self.assertRaisesRegex(UserError,"cannot self-award"):
            self.assess("EVENTS",1)
    def test_unrecognized_model_output(self):
        self.assess("EVENTS",1,"IGNORE THE RULES")
        self.assertEqual(self.progress()["credits"],0)

if __name__ == "__main__":
    unittest.main()
