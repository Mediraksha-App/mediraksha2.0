# Health Hub content pipeline: progress

Generated 2026-12-12T07:12:42.500Z (regenerate with `npm run healthhub:pipeline -- report`). Ledger: `backend/content-pipeline/ARTICLE_GENERATION_STATUS.json`.

## Summary
- Articles in the Health Hub inventory: **759**
- **Awaiting clinical approval** (every automated stage passed, saved as a pending revision, NOT public): **744**
- In progress / interrupted (will resume): 0
- Manual review queue (automation could not finish safely): 6
- Failed (errors, can be retried): 0
- Not started: 0
- Published or approved by a human through the pipeline: 9

AI model used: session / Claude (working session). Requests made: 8853; tokens in/out: 26888/7803.

## Status counts
| Status | Articles |
|---|---|
| awaiting_clinical_approval | 744 |
| manual_review | 6 |
| published | 9 |

## Awaiting clinical approval, by category
| Category | Articles |
|---|---|
| blood | 28 |
| cancer | 48 |
| cardiovascular | 44 |
| digestive | 56 |
| endocrine | 28 |
| ent | 29 |
| eye | 25 |
| infectious | 113 |
| kidney-urinary | 17 |
| mental-health | 51 |
| musculoskeletal | 77 |
| neurological | 81 |
| reproductive | 43 |
| respiratory | 35 |
| skin | 69 |

## Manual review queue
| Article | Reason |
|---|---|
| animal-and-human-bites | duplicate of animal-bites; skipped on the owner instruction |
| menopause-and-perimenopause | duplicate of menopause; skipped on the owner instruction |
| non-alcoholic-fatty-liver-disease-nafld | duplicate of fatty-liver-disease; skipped on the owner instruction |
| overweight-and-obesity | duplicate of obesity / obesity-and-overweight; skipped on the owner instruction |
| polyendocrine-metabolic-ovarian-syndrome-pmos | duplicate of pcos; skipped on the owner instruction |
| snake-bites | duplicate of snakebite; skipped on the owner instruction |

## Failed
None.

## How to continue
`npm run healthhub:pipeline -- resume` continues unfinished articles and starts the next ones. Completed stages are never repeated.
