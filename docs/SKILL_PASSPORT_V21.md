# SKILLSTAMP V2.1 — Sealed recognition policy

## Replacement and scope
This release candidate replaces the experimental SkillPassport V2 at
`0x1Aa8EAc8FcA7b2566Cd513A22Ae05a7950EdCe43`. The deployed experiment remains an immutable historical record and must not be used for new awards. No V1 contract or credential is redeployed, revoked or altered by this replacement.

The original V2 used a second free-form AI assessment; two independent consensus attempts on API credential #3 failed to reach agreement. V2.1 removes that second nondeterministic stage rather than weakening the acceptance criterion or repeatedly retrying.

V1 remains the intelligent assessment layer: the ChallengeBoard uses AI consensus to decide PASS/FAIL/REVIEW; its CredentialRegistry issues the holder-bound credential. V2.1 is a deterministic, policy-scoped recognition layer. The program owner explicitly maps source challenges to required skills, thereby accepting those specific existing rubrics. This is not automatic semantic equivalence or accreditation. The criterion text is a human-facing description, not an additional AI-evaluated requirement.

## Protocol
1. Program owner creates an immutable policy with skill IDs, credit values and acceptable source challenge IDs. The contract resolves each challenge from the pinned V1 Board and snapshots its issuer, version, rubric hash and fixture hash. A challenge cannot be mapped twice; identical rubric digests cannot count toward different skills.
2. Holder previews a complete ordered list of existing V1 credentials. The read validates source policy, holder, issuer, challenge/attempt identity, PASS status, versions, rubric and evidence digests and current revocation. Duplicate credential IDs or evidence digests are rejected.
3. Holder claims a qualification in **one atomic write**. The exact same checks run again; only a complete eligible set creates a single historical award. No partial credits are written, and replay is rejected.
4. Public verification rechecks every source. A revoked credential makes the award INVALIDATED while preserving its original hash and credit record. Source read errors propagate as unavailable, not as confirmed revocation. A closed challenge does not retroactively revoke credentials.
5. No new AI calls, external web calls, arbitrary caller-supplied contract addresses, mutable mapping, or administrator override. Credit use in separate programs is intentional; exact hash checking does not detect paraphrased plagiarism.

The program owner pre-authorizes awards under the sealed policy; no additional owner signature is required for each eligible holder. Every program is independent and the owner selects the recognition policy. The public policy and award are not proof of real-world education or issuer identity.

## Acceptance gates — no premature deployment
- Existing V1 source, constructor binding, live credential #1/#2/#3, and expected distinct/duplicate hashes verified by the CI schema/preflight step.
- Replacement contract schema compiled via the Studionet SDK.
- Offline tests of actual V2.1 logic with mock V1 contracts; not equivalent to live GenVM execution.
- V2.1 must be deployed and its exact source and finalized stats verified before signing program creation.
- Signed program creation, a successful read-only preview, a signed atomic claim, and independently verified persisted qualification are required before release.
- Wrong-source and duplicate-credential preview rejection; signed rollback only if needed for evidence.
- For revocation testing use a **separate disposable** credential; do not revoke the user's existing V1 evidence.
- Verify Portal eligibility and accepted baseline before submission; no Portal submission claimed.

## Prepared inputs for the live demo
These IDs reflect the operator's recorded V1 transactions. CI independently checks them before the demo. This program uses one issuer wallet and two distinct rubrics/evidence hashes; no multi-issuer live proof is claimed.

Owner: `0x4C7cb73aC8F8999af21cfc9fF4cF2333a9508Dcb`
Holder: `0xD6b8A3A5eB329410D9504784812b8569afA8C2aF`

`create_program(title, framework_json)`
Title: Blockchain Developer Qualification
Framework:
```json
[{"id":"EVENTS","criterion":"Deterministic event indexing and duplicate suppression","credits":3,"source_challenge_ids":[1,2]},{"id":"API","criterion":"Authenticated API integration and explicit HTTP error handling","credits":2,"source_challenge_ids":[3]}]
```
Challenge #2 is an alternative source for the EVENTS slot only, not a separate skill.

After the program is persisted, preview with the returned program ID, the holder address and credential_ids_json `[1,3]`. Expected: 5/5, eligible=true. For negative read-only checks, use `[1,2]` (wrong source) and `[1,1]` (duplicate credential). Only sign `claim_qualification(program_id,"[1,3]")` as holder if the preview passes. Verify `get_qualification(program_id,holder)`: VALID, award.credential_ids=[1,3], credits=5. The expected results above are not live V2.1 proof until observed.


## Live verification — 2026-12-05

- Network: Studionet 61999. [SkillPassportV21 deployment](https://studio.genlayer.com/?import-contract=0x235E8a7EEF84D204E58c3617c49530EF9fa9d88C).
- [Program creation](https://explorer-studio.genlayer.com/tx/0x60372b5e6a10df5e7f806718dcba8e88fa54c547986f7e4c0d16367206cff0fa): FINALIZED, SUCCESS, MAJORITY_AGREE; program #1.
- [Atomic claim](https://explorer-studio.genlayer.com/tx/0xa9868f8ed1d52a2ca08428dfaf2979568b2140e581b7177bbfb818f35822bc25): FINALIZED, SUCCESS, MAJORITY_AGREE; 3 agreeing validators, 2 idle.
- Finalized readback: qualification VALID, credits 5/5, eligible=true, credentials [1,3], EVENTS=3, API=2; program hash `1b14b56dece688445fa00b7a8bb0a7161c8b7357f69dc7028e39d114a2177248`; award hash `f0dbab79d734e9e3bed532abf7751e130d02e703bb655efc5e89a05df514edf5`.
- [Independent CI verification](https://github.com/bearbaba/SKILLSTAMP/actions/runs/47497112972): passed; exact deployed source, finalized program and award, recomputed hashes, source bindings, negative preview requests and unchanged persisted state. The negative read checks establish rejection, not independently decoded revert reasons.
- The signed transaction details above were supplied by the operator; the independent CI checks persisted state, not transaction fee accounting.
- Revocation and other adversarial cases are covered by offline tests; no live revocation or multi-issuer demonstration is claimed. The qualification uses synthetic evidence from a single issuer across two distinct source challenges. This milestone is the contract and verification layer, not a new production UI or accredited qualification.


**V2 narrated development walkthrough:** [Watch the SKILLSTAMP V2 demo on YouTube](https://youtu.be/JTFo_Sgc3qw) — development rationale, architecture and live qualification verification. [Open the public verifier](https://skillstamp-omega.vercel.app/passport.html).
