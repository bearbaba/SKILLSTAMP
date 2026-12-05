# SKILLSTAMP V2 — Skill Passport & Credit Transfer

## What changes

V1 creates a challenge-scoped credential from a PASS on supplied evidence. V2 adds a separate SkillPassport contract which recognizes existing credentials against a new immutable qualification framework, without modifying the original ChallengeBoard or CredentialRegistry.

- The program owner defines mandatory skills, bounded integer credits and a specific issuer-wallet allowlist.
- A holder requests recognition for one skill using a credential from the pinned V1 registry.
- The passport reads the original Board attempt, rubric and fixture, verifies holder, issuer, version, verdict, registry binding and SHA-256 digests, then requests independent GenLayer agreement on MATCHED, PARTIAL or UNPROVEN.
- Only MATCHED produces credits. One credential or exact evidence digest can fill at most one skill per holder per program. The same evidence cannot be repeatedly assessed for the same skill to fish for a favorable outcome.
- The program owner issues a qualification only when every mandatory skill has current valid credit. A qualification is a historical receipt plus a live validity check, not an irrevocable assertion. Source revocation invalidates it; replacement of an invalidated credit is available before issuance.
- Program frameworks are immutable; a changed framework is a new program. Credits are intentionally reusable across different programs, not a token or a globally consumed asset.

## Reviewable implementation

| Component | Path |
| --- | --- |
| Passport contract | contracts/skill_passport.py |
| Offline actual-contract tests | tests/test_skill_passport.py |
| Workspace | passport.html, src/passport.js, src/passport.css |
| Read-only API | api/passport.js |
| Build integration | vite.config.js |

V1 on Studionet 61999 remains bound to ChallengeBoard `0xD0CD74bfD7BaEE48Bdc57304F062e8f17A1566A6` and CredentialRegistry `0x2cb21FaE6d3c712f00004806e9e583a89910ce1c`. These addresses are pinned in V2 code. The existing V1 documentation contains historical signed evidence; it is not V2 evidence.

## Verification and deployment gates

Run `python -m unittest discover -s tests -v`, `python -m py_compile contracts/*.py`, `npm test`, and `npm run build`. Offline tests use a deterministic GenLayer shim, not a real consensus engine.

1. Confirm the PR checks, then compile the exact V2 source with the current GenLayer Studio environment. Deploy SkillPassport on Studionet; confirm source, schema and the two pinned bindings in a finalized read.
2. Verify the deployment address and configure SKILLSTAMP_PASSPORT_ADDRESS server-side in Vercel. The new /passport.html page is read-only/unconfigured until the address is set and its bindings are readable. Binding checks alone do not prove source authenticity: the operator must verify deployed source separately before setting this variable.
3. Use a program-owner wallet, a holder wallet and two separate issuer wallets. The two existing documented V1 credentials have identical evidence digests and the same issuer; **they cannot demonstrate two independently credited skills**. Create distinct V1 source challenges and evidence, obtain PASS and issue credentials with the correct wallets. Use synthetic, non-sensitive evidence.
4. Create a new program with both issuer wallets allowed and two mandatory skills (e.g. deterministic event indexing, authenticated API integration). Record program ID and hash. Submit the holder's first recognition and verify the persisted receipt, credit total and ineligible state. Use a second distinct source to test PARTIAL or UNPROVEN; verify no credit. A different qualifying source must be used to fill the missing skill. Issue the qualification with the program owner only after both skills have valid credits.
5. Record expected rollback for a wrong holder, untrusted issuer, duplicate credential/evidence, unchanged assessment replay, unauthorized award and incomplete award. Check stored state after each rollback. Revoke a credited source with its actual issuer; read the qualification again and verify INVALIDATED plus preserved historical award. Use a separate disposable demonstration for this irreversible action.
6. Save actual transaction links, deployment address, finalized readbacks, exact source SHA, CI results and a signed-wallet demo. Distinguish FINALIZED/SUCCESS from state verification. Do not manufacture IDs or infer results from mock tests.

## Evidence boundaries

This is testnet code under development. No V2 deployment or live consensus outcome is claimed by this document. The issuer allowlist is a program policy, not verified real-world organization identity. Exact hash deduplication is not semantic plagiarism detection; paraphrased evidence can evade exact-hash equality. AI is evaluating supplied text rather than authenticating real-world authorship or execution. Program and record data are public. Reads fail closed on missing, invalid or unavailable source records; an INVALIDATED display can therefore require retrying an unavailable read, not necessarily imply revocation. No expiry or recovery after an already issued invalidated qualification is implemented. No accredited educational certification is claimed.

## Portal milestone gate

Confirm SKILLSTAMP is eligible in Linked Project, identify the approved submission commit, and verify that no milestone is pending. Compare that baseline to the actual release commit; do not use the branch creation point as a substitute for the approved baseline. Submit only after the deployment and signed evidence above exist.
