# Health Hub content pipeline: investigation, design and plan

## What already existed (Phase 1 findings)
| Area | State |
|---|---|
| Frontend | Complete Health Hub (`frontend/src/service/healthhub/*`): list, category, A-Z, search, condition page, bookmarks, recently viewed, admin editor/queue/sources/discovery. Renders section text as paragraphs and `- ` bullets only. |
| Backend | `backend/src/services/healthhub/*`, routes, controller, idempotent schema `src/db/healthhub.sql` applied at server start. Tables for categories, sources, conditions, sections, aliases, references, related, bookmarks, versions, revisions, review tasks, translations, source catalog. |
| Publication workflow | draft -> pending_review -> approved -> published; live articles change only through a pending revision; approve/publish need the approver role. |
| Content | ~205 live articles (15 categories), average about 370 words, 10 section types, all `unreviewed`. Many were auto-drafted from NHS / MedlinePlus / WHO pages and auto-published (`HEALTHHUB_AUTO_PUBLISH=on` in `.env`). |
| Existing pipeline | `healthhubCatalogService` (topic discovery, ~1,200 topics not yet covered), `healthhubDraftService` (single AI pass with dose / hotline / copy checks), `healthhubMonitorService` (source change detection), `healthhubAutomation` (scheduler job). |
| Gaps | No research stage, no multi-source cross-check, no medical / editorial / SEO / compliance / QA stages, no scoring, no resumable per-article state, articles short, no FAQ / living-with / mechanism sections. |

## Decisions
1. **Extend, don't replace.** The pipeline lives in `backend/src/services/healthhub/pipeline/` and reuses the existing source fetcher, safety regexes, admin service and revision workflow.
2. **Storage.** Same tables. Three new section types (`understanding`, `living_with`, `faq`) via an idempotent constraint update in `healthhub.sql`; one new non-public table `health_article_meta` (SEO, reading time, quality report, claim-to-source map). The frontend gained `### ` subheading support (backward compatible).
3. **Never publish.** Output is saved as a pending revision (live articles) or draft. Status stays `unreviewed`. The existing approve / publish buttons are the only way to go live. Existing live text is never overwritten; a revision started by an editor is never replaced.
4. **AI provider.** Default is the `session` provider: no API key; requests are written to `content-pipeline/llm-queue/requests/` and answered by Claude in the working session (subagents), answers stored in `responses/`. Gemini / Anthropic API providers remain available through `HEALTHHUB_PIPELINE_PROVIDER=gemini|anthropic`. Requests are keyed by a hash, so a resumed run never asks twice.
5. **Source rules.** Facts come only from authoritative pages the article already cites or the catalog links to it (NHS, MedlinePlus, WHO, CDC, NIH, MoHFW...). At least two readable sources are required; fewer goes to the manual queue. Writers see only the extracted notes, never the page text.
6. **Stages** (per article, checkpointed): research -> draft -> medical review (<=3 revision attempts) -> editorial -> SEO -> compliance -> QA -> save. Compliance / QA failures trigger up to 3 full rewrite cycles, then the manual queue.

## Files
- `src/services/healthhub/pipeline/` : `config, state, llm, text, inventory, sources, articleRules, orchestrator, save, report, index, cli`, `agents/{research,writer,medicalReview,editorial,seo,compliance,qa}`
- `test/pipeline.test.js` (31 tests)
- Outputs in `backend/content-pipeline/` : `DISEASE_MASTER_INVENTORY.csv`, `PROPOSED_ADDITIONS.csv`, `ARTICLE_GENERATION_STATUS.json`, `HEALTH_HUB_PROGRESS.md`, `CONTENT_QUALITY_REPORT.md`, `CONTENT_COMPLIANCE_REPORT.md`, `CLINICAL_REVIEW_QUEUE.csv`, `MEDICAL_SOURCE_GUIDELINES.md`

## Commands
`npm run healthhub:pipeline -- inventory | pilot | run | resume | retry-failed [--manual] | update | queue | report`
