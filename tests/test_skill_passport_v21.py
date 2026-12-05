"""Actual V2.1 contract tests with an explicit deterministic GenLayer test double."""
import hashlib
import importlib.util
import json
import pathlib
import sys
import types
import unittest
from unittest.mock import patch

class UserError(Exception): pass
class Address:
    def __init__(self, text): self.as_hex = text.lower()
class Stub:
    def __init__(self):
        self.message = types.SimpleNamespace(sender_address=Address("0x"+"1"*40))
        self.public = types.SimpleNamespace(write=lambda f:f, view=lambda f:f)
        self.Contract = object
        self.vm = types.SimpleNamespace(UserError=UserError)
        self.sources = {}
    def get_contract_at(self, addr):
        return types.SimpleNamespace(view=lambda:self.sources[addr.as_hex])

OWNER="0x"+"1"*40
HOLDER="0x"+"2"*40
ISSUER="0x"+"3"*40
ISSUER2="0x"+"4"*40
OTHER="0x"+"5"*40
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def j(s): return json.dumps(s)

class PassportTests(unittest.TestCase):
    def setUp(self):
        self.gl=Stub()
        shim=types.ModuleType("genlayer")
        shim.gl=self.gl
        shim.Address=Address
        shim.u256=int
        shim.TreeMap=dict
        spec=importlib.util.spec_from_file_location("passport_v21_under_test",
            pathlib.Path(__file__).resolve().parents[1]/"contracts"/"skill_passport_v21.py")
        self.m=importlib.util.module_from_spec(spec)
        with patch.dict(sys.modules,{"genlayer":shim}): spec.loader.exec_module(self.m)
        self.p=self.m.SkillPassportV21()
        self.p.programs={}
        self.p.awards={}
        self.creds,self.attempts,self.challenges={},{},{}
        self.gl.sources[self.m.BOARD.lower()]=types.SimpleNamespace(
            get_attempt=lambda i:j(self.attempts[i]),get_challenge=lambda i:j(self.challenges[i]))
        self.gl.sources[self.m.REGISTRY.lower()]=types.SimpleNamespace(
            stats=lambda:j({"board":self.m.BOARD}),get_credential=lambda i:j(self.creds[i]))
        self.source(1,ISSUER,"Event indexing and duplicate suppression rubric.","Distinct event-indexing example.")
        self.source(3,ISSUER2,"Authenticated API integration and explicit HTTP error handling rubric.","Distinct API integration example.")
        self.source(2,ISSUER,"Event indexing and duplicate suppression rubric.","Distinct event-indexing example.")
        self.skills=[{"id":"EVENTS","criterion":"Deterministic event indexing","credits":3,"source_challenge_ids":[1,2]},
                     {"id":"API","criterion":"Authenticated API integration","credits":2,"source_challenge_ids":[3]}]
        self.pid=self.p.create_program("Developer qualification",j(self.skills))
        self.actor(HOLDER)
    def actor(self,w): self.gl.message.sender_address=Address(w)
    def source(self,i,issuer,rubric,evidence):
        fixture="Synthetic reference fixture for challenge "+str(i)
        self.challenges[i]={"id":i,"version":1,"issuer":issuer,"title":"Challenge "+str(i),"rubric":rubric,
                            "rubric_sha256":h(rubric),"reference_fixture":fixture,"fixture_sha256":h(fixture),"active":True}
        self.attempts[i]={"id":i,"challenge_id":i,"applicant":HOLDER,"status":"ASSESSED","verdict":"PASS",
                          "challenge_version":1,"rubric_sha256":h(rubric),"evidence":evidence,"evidence_sha256":h(evidence)}
        self.creds[i]={"id":i,"attempt_id":i,"challenge_id":i,"holder":HOLDER,"issuer":issuer,"verdict":"PASS",
                       "status":"VALID","challenge_version":1,"rubric_sha256":h(rubric),"evidence_sha256":h(evidence)}
    def preview(self,ids=(1,3),holder=HOLDER):
        return json.loads(self.p.preview_qualification(self.pid,holder,j(list(ids))))
    def claim(self,ids=(1,3)): return self.p.claim_qualification(self.pid,j(list(ids)))
    def qualification(self): return json.loads(self.p.get_qualification(self.pid,HOLDER))
    def deny(self,msg,fn):
        before=(self.p.program_count,self.p.award_count,dict(self.p.programs),dict(self.p.awards))
        with self.assertRaisesRegex(UserError,msg): fn()
        self.assertEqual(before,(self.p.program_count,self.p.award_count,self.p.programs,self.p.awards))
    def test_atomic_qualification(self):
        pre=self.preview()
        self.assertEqual((pre["credits"],pre["required_credits"],pre["eligible"]),(5,5,True))
        self.assertEqual(self.p.award_count,0)
        out=self.claim()
        q=self.qualification()
        self.assertEqual(q["status"],"VALID")
        self.assertEqual(q["award"]["award_hash"],out)
        self.assertEqual(q["award"]["credential_ids"],[1,3])
        self.assertEqual(q["award"]["skills"],pre["skills"])
        self.assertEqual(self.p.award_count,1)
        self.assertEqual(len({s["issuer"] for s in q["award"]["skills"]}),2)
    def test_replay(self):
        self.claim()
        self.deny("already awarded",self.claim)
    def test_missing_skill(self):
        self.deny("one credential per skill",lambda:self.claim((1,)))
    def test_extra_skill(self):
        self.deny("one credential per skill",lambda:self.claim((1,3,2)))
    def test_duplicate_credential(self):
        self.deny("duplicate credential",lambda:self.claim((1,1)))
    def test_wrong_source(self):
        self.deny("source challenge not recognized",lambda:self.claim((1,2)))
    def test_swapped_sources(self):
        self.deny("source challenge not recognized",lambda:self.claim((3,1)))
    def test_wrong_holder(self):
        self.actor(OTHER)
        self.deny("credential identity mismatch",self.claim)
    def test_owner_cannot_claim(self):
        self.actor(OWNER)
        self.deny("cannot self-award",self.claim)
    def test_self_issued(self):
        self.creds[1]["issuer"]=HOLDER
        self.deny("credential not eligible",self.claim)
    def test_evidence_tamper(self):
        self.attempts[3]["evidence"]="tampered"
        self.deny("evidence digest mismatch",self.claim)
    def test_rubric_tamper(self):
        self.challenges[3]["rubric"]="tampered"
        self.deny("rubric digest mismatch",self.claim)
    def test_fixture_tamper(self):
        self.challenges[3]["reference_fixture"]="tampered"
        self.deny("fixture digest mismatch",self.claim)
    def test_source_version_change(self):
        self.challenges[3]["version"]=2
        self.deny("source snapshot changed",self.claim)
    def test_attempt_version_mismatch(self):
        self.attempts[3]["challenge_version"]=2
        self.deny("attempt policy mismatch",self.claim)
    def test_issuer_mismatch(self):
        self.creds[3]["issuer"]=OTHER
        self.deny("credential policy mismatch",self.claim)
    def test_credential_not_passed(self):
        self.creds[3]["verdict"]="FAIL"
        self.deny("credential not eligible",self.claim)
    def test_attempt_not_passed(self):
        self.attempts[3]["verdict"]="REVIEW"
        self.deny("attempt not passed",self.claim)
    def test_duplicate_evidence_distinct_credential(self):
        self.attempts[3]["evidence"]=self.attempts[1]["evidence"]
        self.attempts[3]["evidence_sha256"]=self.creds[1]["evidence_sha256"]
        self.creds[3]["evidence_sha256"]=self.creds[1]["evidence_sha256"]
        self.deny("duplicate evidence",self.claim)
    def test_revocation_before_claim(self):
        self.creds[3]["status"]="REVOKED"
        self.assertEqual(self.preview()["credits"],3)
        self.assertFalse(self.preview()["eligible"])
        self.deny("required credentials not valid",self.claim)
    def test_revocation_after_claim(self):
        out=self.claim()
        self.creds[3]["status"]="REVOKED"
        q=self.qualification()
        self.assertEqual(q["status"],"INVALIDATED")
        self.assertEqual(q["award"]["award_hash"],out)
        self.assertEqual(q["award"]["credits"],5)
        self.assertEqual(q["current"]["credits"],3)
    def test_unavailable_source_is_not_fake_revocation(self):
        self.claim()
        del self.creds[3]
        with self.assertRaises(KeyError): self.qualification()
    def test_binding_mismatch(self):
        self.gl.sources[self.m.REGISTRY.lower()].stats=lambda:j({"board":OTHER})
        self.deny("registry binding mismatch",self.claim)
    def test_duplicate_source_mapping(self):
        s=[dict(self.skills[0]),dict(self.skills[1],source_challenge_ids=[1])]
        self.deny("source challenge already mapped",lambda:self.p.create_program("Other program",j(s)))
    def test_same_rubric_different_skills(self):
        s=[dict(self.skills[0],source_challenge_ids=[1]),dict(self.skills[1],source_challenge_ids=[2])]
        self.deny("same rubric mapped",lambda:self.p.create_program("Other program",j(s)))
    def test_invalid_ids_and_boolean(self):
        for ids in ([True,3],[0,3],[1,"3"],[1,-3]):
            self.deny("invalid credential id",lambda:self.claim(ids))
    def test_invalid_json(self):
        self.deny("invalid JSON",lambda:self.p.claim_qualification(self.pid,"{"))
    def test_not_awarded(self):
        self.assertEqual(self.qualification(),{"status":"NOT_AWARDED"})
    def test_program_hash_and_snapshot_frozen(self):
        p=json.loads(self.p.get_program(self.pid))
        ph=p.pop("program_hash")
        self.assertEqual(ph,h(self.m.canonical(p)))
        self.assertEqual(p["skills"][0]["sources"][0]["rubric_sha256"],self.challenges[1]["rubric_sha256"])
        self.challenges[1]["active"]=False
        self.assertTrue(self.preview()["eligible"]) # Closing intake does not revoke existing credentials.
    def test_alternative_source(self):
        self.assertTrue(self.preview((2,3))["eligible"])
    def test_unknown_program(self):
        self.deny("unknown program",lambda:self.p.claim_qualification(99,"[1,3]"))
    def test_no_ai_or_external_nondeterminism(self):
        # Shim deliberately has no nondet API; successful qualification uses deterministic reads only.
        self.assertTrue(self.preview()["eligible"])
        self.claim()

if __name__=="__main__": unittest.main()
