# SkillPassport V2 — live testnet evidence, 2026-12-05

Studionet 61999, deployed Passport: [0x1Aa8EAc8FcA7b2566Cd513A22Ae05a7950EdCe43](https://studio.genlayer.com/?import-contract=0x1Aa8EAc8FcA7b2566Cd513A22Ae05a7950EdCe43).
Source/binding check: [CI 47493095255](https://github.com/bearbaba/SKILLSTAMP/actions/runs/47493095255), completed successfully.

The following signed transaction details were supplied by the operator from Studio/Explorer. The source check above is independent, but this table and subsequent readback are operator-reported until separately queried.

| Operation | Transaction | Observed result |
| --- | --- | --- |
| Create program #1 | [tx](https://explorer-studio.genlayer.com/tx/0xfb8b005390e0e01fdee3eb05aafaa5b85b9600be0872fbce35695d00b8a71d23) | FINALIZED, SUCCESS, MAJORITY_AGREE |
| Recognize EVENTS from V1 credential #1 | [tx](https://explorer-studio.genlayer.com/tx/0x10f0d040a82743e104746a8585c1883c2931f339c76c9fd1afd28a89a8a7d694) | FINALIZED, MATCHED, MAJORITY_AGREE |
| Try duplicate evidence from credential #2 for API | [tx](https://explorer-studio.genlayer.com/tx/0x45fa3f2dce1c25d5828c6ccf67c685a03c6a4837a7feaff20dd2281b8671cb17) | FINALIZED, agreed rollback: evidence already credited |
| Create API Challenge #3 | [tx](https://explorer-studio.genlayer.com/tx/0x15a42b94b092a49795b60bc01304f4da0424c90e780334ad3f0824aafae52f9a) | SUCCESS |
| Submit synthetic evidence #3 | [tx](https://explorer-studio.genlayer.com/tx/0x04f5d7585a846ec8606f7a34b1a77847377210f9ccb433c5463ca24a9dfd3248) | SUCCESS |
| Assess attempt #3 | [tx](https://explorer-studio.genlayer.com/tx/0x74aea0cd9e2f4621ef6527ef9e2e3c9a457ba0c6f3488c6831f2639434e3782f) | PASS, MAJORITY_AGREE |
| Issue credential #3 | [tx](https://explorer-studio.genlayer.com/tx/0x3e552088f7985432e0e0a80e4266abaed895c8c87053135487529c87f20351b7) | SUCCESS |
| Recognize API from credential #3 | [tx](https://explorer-studio.genlayer.com/tx/0x53957ce886b6efa82cb99973b1f860691da83c5dea46483c79756b1d07cf12d7) | FINALIZED leader SUCCESS/UNPROVEN, MAJORITY_DISAGREE, no accepted credit |
| One controlled retry following readback | [tx](https://explorer-studio.genlayer.com/tx/0xa0e8ab3a9289a64095154406cd1f1829e50841aa74b8189c1535449dcde95fa4) | Same leader verdict and MAJORITY_DISAGREE; stop retries |

After the first disagreement the operator read program #1: 3/5 credits, EVENTS MATCHED (receipt 1), API MISSING, eligible=false, program hash 6308f5584a16913122310b63b67b20774183b6dde57bfb58371ea96141295493. stats showed programs=1, receipts=1. Readback after the second disagreement remains to be independently verified.

V1 PASS is not V2 equivalence. The existing strict label equality validator can fail to reach consensus. It is not known why individual validators selected different labels; their actual labels are not exposed in the supplied receipts. No qualification or revocation demonstration is claimed. Program #1 allows a single issuer; multi-issuer recognition remains unproven live. The frontend must classify majority disagreement distinctly from leader execution and verify persisted state, regardless of transaction finality. Do not keep retrying until a favorable verdict appears.
