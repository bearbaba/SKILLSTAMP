# SKILLSTAMP

**Evidence-scoped, wallet-bound skill credentials on GenLayer.**

SKILLSTAMP links a clearly defined challenge to evidence signed by an applicant wallet. A GenLayer Intelligent Contract assesses that evidence against an immutable rubric using independent validators; a separate registry records credentials only for a qualifying `PASS` assessment.

## V2 milestone — From individual assessments to a portable qualification

A passed challenge is a useful credential, but it does not by itself answer whether a learner satisfies an entire qualification framework. **SKILLSTAMP V2 solves that recognition problem without repeating the original AI assessment.** A program owner seals which source challenges count toward each competency; a holder combines existing credentials, and the new contract verifies their provenance and validity before issuing one atomic, publicly verifiable qualification.

| Capability | V1 | V2 addition |
| --- | --- | --- |
| AI assessment | PASS / FAIL / REVIEW for one challenge | Reuses finalized assessment results |
| Recognition policy | Individual issuer rubric | Immutable multi-skill framework with explicit source mappings |
| Award | One wallet-bound credential per attempt | Atomic qualification covering all mandatory competencies |
| Evidence integrity | Attempt and credential digests | Cross-contract source snapshots, rubric, fixture and evidence digests |
| Duplicate prevention | One credential per attempt | Rejects duplicate credentials/evidence across skills and repeat awards |
| Verification | Credential validity | Rechecks every underlying credential; revocation-aware qualification |

```mermaid
flowchart LR
 A["V1 ChallengeBoard<br/>AI consensus PASS"] --> B["V1 CredentialRegistry<br/>Holder-bound credential"]
 B --> C["V2 Skill Passport<br/>Frozen recognition policy"]
 P["Program owner<br/>Seals accepted challenges"] --> C
 C --> D["Read-only eligibility preview"]
 D --> E["Atomic qualification claim"]
 E --> F["Public verifier<br/>Rechecks current source validity"]
```

### Live proof at a glance

**V2 narrated development walkthrough:** [Watch the SKILLSTAMP V2 demo on YouTube](https://youtu.be/JTFo_Sgc3qw) — development rationale, architecture and live qualification verification. [Open the public verifier](https://skillstamp-omega.vercel.app/#passport).


| Item | Verified result |
| --- | --- |
| [New deployed contract](https://studio.genlayer.com/?import-contract=0x235E8a7EEF84D204E58c3617c49530EF9fa9d88C) | SkillPassportV21, Studionet 61999 |
| [Program creation](https://explorer-studio.genlayer.com/tx/0x60372b5e6a10df5e7f806718dcba8e88fa54c547986f7e4c0d16367206cff0fa) | FINALIZED / MAJORITY_AGREE |
| [Qualification claim](https://explorer-studio.genlayer.com/tx/0xa9868f8ed1d52a2ca08428dfaf2979568b2140e581b7177bbfb818f35822bc25) | FINALIZED / MAJORITY_AGREE |
| Qualification | **VALID — 5/5 credits**, two distinct source challenges and evidence digests |
| [Independent CI](https://github.com/bearbaba/SKILLSTAMP/actions/runs/47497112972) | Deployed source, finalized award, recomputed hashes, rejected invalid combinations |

Program #1: deterministic event indexing (3 credits) + authenticated API integration (2 credits). Credential IDs `[1,3]`. The original V1 contracts remain unchanged. No external AI inference is repeated during recognition; the program explicitly trusts specific previously assessed rubrics.

**Review:** [V2 implementation](contracts/skill_passport_v21.py) · [31 contract tests](tests/test_skill_passport_v21.py) · [Technical evidence and reproduction](docs/SKILL_PASSPORT_V21.md) · [Merged PR #2](https://github.com/bearbaba/SKILLSTAMP/pull/2) · [Exact implementation diff against pre-V2 main](https://github.com/bearbaba/SKILLSTAMP/compare/57faf6bdb9b3485bbbae39c06537a5a89aa0061c...3a9cd79e43214a296806322ddd3cf8c21b8576ee).

The comparison baseline is the repository's pre-V2 main commit, not a separately confirmed Portal-approved commit. The live example uses synthetic evidence and one issuer; revocation paths are tested offline. The unified application presents one evidence-to-qualification lifecycle. After verified credential issuance, the studio offers inspection of the exact credential. A finalized credential lookup can transfer the holder into the Skill Passport query, and recognized competencies link back to their source credential records. Recognition verification is read-only; signed program creation and claims are available through the deployed contract. It is a testnet protocol prototype, not accredited certification.

## V1 system architecture

- **ChallengeBoard** — challenge records, issuer and applicant roles, version-bound rubrics, reference fixtures, signed evidence digests, and `PASS` / `FAIL` / `REVIEW` consensus assessment.
- **CredentialRegistry** — cross-contract authorization, one credential per eligible attempt, digest-linked credential records, and issuer-controlled revocation with preserved history.
- **Web application** — a responsive interface for the challenge and credential lifecycle, wallet connectivity, transaction status, and public record inspection.
- **Read API** — strict contract-method allowlist and finalized chain-state reads.
- **Verification code** — local deterministic checks, source schema validation, and CI.

## Technical boundaries

The deployment target is GenLayer Studionet (**61999**). Three deployed Intelligent Contracts underpin the public web app at [skillstamp-omega.vercel.app](https://skillstamp-omega.vercel.app/):

- **ChallengeBoard:** [`0xD0CD74bfD7BaEE48Bdc57304F062e8f17A1566A6`](https://explorer-studio.genlayer.com/address/0xD0CD74bfD7BaEE48Bdc57304F062e8f17A1566A6)
- **CredentialRegistry:** [`0x2cb21FaE6d3c712f00004806e9e583a89910ce1c`](https://explorer-studio.genlayer.com/address/0x2cb21FaE6d3c712f00004806e9e583a89910ce1c)

The complete signed on-chain workflow (challenge creation, evidence submission, AI assessment and credential issuance), an expected duplicate-issuance rollback, transaction links, and independent `LATEST_FINAL` state readbacks are recorded in [the technical on-chain evidence](docs/ONCHAIN_EVIDENCE.md). The verification logic distinguishes finalized successful execution from exact persisted-state verification. The web application disables signing if deployment addresses are not configured.

An on-chain `PASS` attests to a verdict on supplied evidence under a particular rubric; it would not independently establish real-world identity, authorship, code execution, or professional certification.

## Source

- [ChallengeBoard](contracts/challenge_board.py)
- [CredentialRegistry](contracts/credential_registry.py)
- [Web application](src/main.js)
- [Verification logic](lib/verification.js)
