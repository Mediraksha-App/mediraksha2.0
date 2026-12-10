# Health Hub content pipeline: progress

Generated 2026-12-10T08:09:34.288Z (regenerate with `npm run healthhub:pipeline -- report`). Ledger: `backend/content-pipeline/ARTICLE_GENERATION_STATUS.json`.

## Summary
- Articles in the Health Hub inventory: **515**
- **Awaiting clinical approval** (every automated stage passed, saved as a pending revision, NOT public): **307**
- In progress / interrupted (will resume): 0
- Manual review queue (automation could not finish safely): 0
- Failed (errors, can be retried): 0
- Not started: 199
- Published or approved by a human through the pipeline: 9

AI model used: session / Claude (working session). Requests made: 4119; tokens in/out: 26888/7803.

## Status counts
| Status | Articles |
|---|---|
| awaiting_clinical_approval | 307 |
| published | 9 |

## Awaiting clinical approval, by category
| Category | Articles |
|---|---|
| blood | 4 |
| cancer | 27 |
| cardiovascular | 22 |
| digestive | 32 |
| endocrine | 11 |
| ent | 9 |
| eye | 6 |
| infectious | 64 |
| kidney-urinary | 5 |
| mental-health | 20 |
| musculoskeletal | 23 |
| neurological | 31 |
| reproductive | 16 |
| respiratory | 15 |
| skin | 22 |

## Manual review queue
None.

## Failed
None.

## How to continue
`npm run healthhub:pipeline -- resume` continues unfinished articles and starts the next ones. Completed stages are never repeated.
