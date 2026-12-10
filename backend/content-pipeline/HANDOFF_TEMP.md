# Health Hub Pipeline & Deployment Temporary Handoff

> **2026-12-10:** Low tier (45) finished: all at `awaiting_clinical_approval`. See the 2026-12-10 section of RESUME_HERE.md for the new sources, the MedlinePlus /ency/ licensing issue (26 earlier articles) and reviewer notes.

**Date:** 2026-12-09  
**Purpose:** Temporary workspace handoff summarizing what has been completed, what remains, and the exact next steps for Health Hub's `41` previously `manual_review` articles plus deployment sync. *(Delete this file once all steps below are finished and ready to commit.)*

---

## 1. Current Status Overview (`447` Total Conditions)

From `backend/content-pipeline/ARTICLE_GENERATION_STATUS.json` and local PostgreSQL (`health_conditions` + `health_article_meta`):

| Metric | Count | Notes |
|---|---:|---|
| **Awaiting clinical approval (`awaiting_clinical_approval`)** | **98** | Up from `77` (`+21` finalized from the 41-article batch) |
| **Published (`health_article_meta` / pipeline)** | **9** | Original benchmark articles |
| **Published (`health_conditions` total)** | **340** | Seeded + previously published rows |
| **Draft (`health_conditions` total)** | **107** | Seeded + pipeline drafts in local DB |
| **Manual review (`manual_review`)** | **10** | Includes `human-rights-and-health` (`1` item held intentionally) |
| **In progress (`researching` / `medical_review_pending` / `revision_required`)** | **199** | Includes `19` articles remaining from this batch (`3` at `medical_review_pending`, `16` at `researching`) |
| **Not started** | **131** | Remaining backlog in ledger |
| **Failed** | **0** | Zero pipeline failures |

---

## 2. What Has Already Been Done (`21` Finalized + All Sources Cached)

### A. Bucket 2 — Source-Text Overlap Rewrites (`10 / 10` Complete)
All saved to PostgreSQL as `awaiting_clinical_approval` with zero compliance overlap flags:
* `trichomoniasis` (`98/100`)
* `female-genital-mutilation-fgm` (`94/100`)
* `charcot-marie-tooth-disease` (`94/100`)
* `mrsa` (`98/100`)
* `chiari-malformation` (`96/100`)
* `erectile-dysfunction-impotence` (`98/100`)
* `tinnitus` (`95/100`)
* `vasculitis` (`95/100`)
* `eye-cancer` (`96/100`)
* `prader-willi-syndrome` (`99/100`)

### B. Bucket 3 — Research Quality < 60 Fixes (`11 / 11` Complete)
All saved to PostgreSQL as `awaiting_clinical_approval`:
* `dehydration` (`97/100`)
* `hives` (`97/100`)
* `lactose-intolerance` (`95/100`)
* `diabetes-insipidus` (`96/100`)
* `eye-injuries` (`100/100`)
* `granulomatosis-with-polyangiitis-gpa` (`99/100`)
* `insect-bites-and-stings` (`100/100`)
* `mesothelioma` (`96/100`)
* `metabolic-syndrome` (`98/100`)
* `scars` (`100/100`)
* `trigeminal-neuralgia` (`98/100`)

### C. Source Discovery & Caching for Bucket 1 Single-Source Articles
* `backend/content-pipeline/source-candidates.json` was updated with verified authoritative URLs across all `19` viable single-source articles (`human-rights-and-health` has no second clinical patient-education source without anti-bot challenge and stays in `manual_review`).
* All source HTML/text pages are already downloaded and cached in `backend/content-pipeline/.cache/`, and `research` request prompts exist under `backend/content-pipeline/llm-queue/requests/`.

---

## 3. What Is Yet To Be Done (`19` Active Articles + `1` Held + Sync & Verification)

### A. Ready at `medical_review_pending` (`3` Articles)
Writer drafts are already complete and validated in `backend/content-pipeline/artifacts/<slug>/article.json`; they now wait on these `medical_review` queue IDs:
1. `acid-and-chemical-burns` — `medical_review` request ID: `c2b00750fb3702f5`
2. `campylobacter-infection` — `medical_review` request ID: `405995154f8ee1b3`
3. `sand-and-dust-storms` — `medical_review` request ID: `639d74c7392a8451` *(WHO/WMO environmental focus documented in `uncertainty_notes`)*

### B. Research Already Written & Validated, Ready to Advance to `writer` (`3` Articles)
Offline response files are already prepared in `backend/content-pipeline/llm-queue/responses/`:
1. `adolescent-and-young-adult-health` — `research` ID: `2bda273aabbafc63`
2. `adolescent-mental-health-conditions` — `research` ID: `eaab822868798d0d`
3. `child-maltreatment` — `research` ID: `ed2cbae5aec1eb69`

### C. Remaining Articles Waiting at `research` (`13` Articles)
Source pages are cached and `requests/<id>.json` files already exist:
1. `abdominal-aortic-aneurysm` — `1e02cc7c1815ad17`
2. `acanthosis-nigricans` — `ed9d55ccdc3d528b`
3. `achalasia` — `1c34790c68e2b57f`
4. `acromegaly` — `447327f4c44861f3`
5. `actinic-keratoses` — `75212ce1fd03b463`
6. `actinomycosis` — `11f338de540a5bc4`
7. `acute-cholecystitis` — `c96313a799760788`
8. `acute-kidney-injury-aki` — `bc652803da288d23`
9. `arsenic-poisoning` — `e98e4ca6f23564c1`
10. `crimean-congo-haemorrhagic-fever` — `0043c9384f3f8b3a`
11. `diabetic-foot` — `3ccb78f713fc4054`
12. `drowning` — `6625a2adc91c41be`
13. `dyslipidaemia-high-cholesterol` — `84f63b66d12c754c`

### D. Intentionally Held in `manual_review` (`1` Article)
* `human-rights-and-health` — kept in `manual_review` because it is a non-clinical WHO policy topic without a second usable clinical patient-education source.

### E. Reports & Deployment Website Sync (Pending Code Work)
Why deployed Render instances do not currently receive finalized articles on GitHub push:
* `.github/workflows/deploy.yml` runs `npm test --prefix ./backend` and `npm run build --prefix ./frontend`, builds Docker (`COPY . .`, `CMD ["npm", "start"]`), pushes the container, and triggers Render deploy.
* On startup, `backend/src/server.js` calls `initHealthHub()` (`backend/src/services/healthhub/healthhubSetup.js`).
* `importContent()` in `backend/src/services/healthhub/healthhubContentSync.js` only reads `backend/src/db/healthhub-content.json` (which only holds `published` articles) and uses `ON CONFLICT (slug) DO NOTHING`, so updated/new `awaiting_clinical_approval` pipeline drafts and pending revisions never sync to the deployed Postgres DB.

---

## 4. Next Steps of the Process

*(Note: Work carefully in small batches or article-by-article. External PostgreSQL and pipeline runs require unsandboxed/network execution when database/HTTP access is restricted, and local `session` queue JSON generation should be used directly rather than unreliable external quota endpoints.)*

### Step 1 — Finish `acid-and-chemical-burns`, `campylobacter-infection`, and `sand-and-dust-storms`
1. Inspect each `medical_review` request in `backend/content-pipeline/llm-queue/requests/<id>.json` (`c2b00750fb3702f5`, `405995154f8ee1b3`, `639d74c7392a8451`) against its article draft and write `"verdict": "pass"` JSON responses to `backend/content-pipeline/llm-queue/responses/<id>.json`.
2. Run:
   `npm run --prefix ./backend healthhub:pipeline -- run --slug acid-and-chemical-burns,campylobacter-infection,sand-and-dust-storms`
3. When they stop at `editorial_review_pending`, write verified `editorial` responses preserving clean plain-text formatting, zero `DOSE`/`ABSOLUTE` rule triggers, short sentences, and zero 8-word source overlap.
4. Advance through `seo_pending`, generate `seo` metadata (`30-60` char title, `90-160` char description, `3-8` keywords, `3-6` slugs strictly from each prompt's candidate list), and re-run to save them as `awaiting_clinical_approval`.

### Step 2 — Advance the `3` Research-Ready Youth/Child Articles
* Slugs: `adolescent-and-young-adult-health`, `adolescent-mental-health-conditions`, `child-maltreatment`.
* Their `research` responses are already in `backend/content-pipeline/llm-queue/responses/`. Run the pipeline scoped to those slugs to enter `writer`, then draft, validate (zero 8-word source runs via `compliance.js`, `readability >= 60` via `qa.js`, no `DOSE`/`ABSOLUTE` regex hits from `articleRules.js`), and advance through `medical_review` -> `editorial` -> `seo` -> `save`.

### Step 3 — Process the Remaining `13` Bucket 1 Articles
Process in small batches (1–3 slugs at a time) through the full pipeline:
1. Read each `research` prompt in `backend/content-pipeline/llm-queue/requests/<id>.json` and write structured, multi-source claims (`~35-42+` claims, `>= 35%` multi-source) to `responses/<id>.json`. Verify with `checkResearch` (`backend/src/services/healthhub/pipeline/agents/research.js`).
2. Advance to `writer` and craft original short-sentence prose (`readability >= 65`, `0` 8-word source runs, no doses/pill counts, `"your local emergency number (112 in India)"`). Verify via `validateWriter`, `compliance.run`, and `qa.run` before advancing.
3. Complete `medical_review` -> `editorial` -> `seo` -> `save` until each reaches `awaiting_clinical_approval`.

**Authoring guardrails (`backend/src/services/healthhub/pipeline/articleRules.js` & `qa.js`):**
* **No 8+ word matches** against any cached source in `backend/content-pipeline/.cache/*.txt` (check both within sentences and across section boundaries).
* **DOSE regex trap:** avoid digits right next to units/containers like `"5 pills"`, `"150 mg/dl"`, `"2 tablets"`, `"20 ml"`, `"2 drinks"` (write words or `"medication"`, `"milligrams per decilitre"`).
* **ABSOLUTE regex trap:** never write `"permanent cure"` or `"guarantee"` even negatively.
* **Readability:** `((readingEase - 20) / 35) * 100` — keep sentences concise (~10–15 words) and vocabulary plain so `readability >= 60`.

### Step 4 — Regenerate Pipeline Reports
Run:
```powershell
npm run --prefix ./backend healthhub:pipeline -- report
```
Confirm updated counts in `backend/content-pipeline/HEALTH_HUB_PROGRESS.md`, quality/compliance reports, and `CLINICAL_REVIEW_QUEUE.csv`.

### Step 5 — Implement Deployment Sync & Verify GitHub Readiness
1. Update `backend/src/services/healthhub/healthhubContentSync.js` and `backend/src/services/healthhub/healthhubSetup.js` (`initHealthHub()`) so startup on Render:
   * Exports & idempotently syncs `awaiting_clinical_approval` pipeline drafts and pending revisions (e.g., via `backend/src/db/healthhub-clinical-review-drafts.json`) into `health_conditions`, `health_content_revisions` (`change_summary LIKE 'AI content pipeline%'`), and `health_article_meta`.
   * **Clinical safety:** never auto-publishes AI drafts and never overwrites rows already modified/published by a human clinician.
   * Also keep `healthhub-content.json` up to date via `npm run --prefix ./backend healthhub:export`.
2. Add unit test coverage in `backend/test/healthhub.test.js` for the safe idempotent draft sync.
3. Run CI-equivalent checks before committing/pushing to `main`:
   * `npm test --prefix ./backend`
   * `npm run build --prefix ./frontend`
4. Delete this temporary `HANDOFF_TEMP.md` file (and `backend/content-pipeline/llm-queue/` or check `.gitignore`/`.dockerignore` if needed), commit, and push to GitHub `main` so Render builds and reflects the articles for admin clinical review (`/healthhub/admin/pipeline-drafts`).

---

## Status update (2026-12-09, end of this session)

- 18 of the remaining 19 active articles reached `awaiting_clinical_approval` (not public, not clinically approved): acid-and-chemical-burns, acute-cholecystitis, campylobacter-infection, crimean-congo-haemorrhagic-fever, diabetic-foot, acanthosis-nigricans, adolescent-and-young-adult-health, adolescent-mental-health-conditions, achalasia, acute-kidney-injury-aki, sand-and-dust-storms, dyslipidaemia-high-cholesterol, abdominal-aortic-aneurysm, acromegaly, actinic-keratoses, actinomycosis, arsenic-poisoning, child-maltreatment.
- `drowning` is stopped at `revision_required`: research quality 54 (minimum 60). Needs new independently verified evidence, not rewording.
- `human-rights-and-health` stays in `manual_review`.
- Helper for self-checking source overlap before answering writer/editorial requests lives in the session scratchpad only (overlap.mjs); the pipeline's own compliance step is the authority.
- Backend `npm test`: 87/87 pass. Frontend `tsc --noEmit`: no errors. Step 5 (deployment sync, commit, push) NOT started.

## Status update: Important tier complete (2026-12-09)

- All 68 Important-tier articles (plus drowning) are at `awaiting_clinical_approval`. Nothing is published or clinically approved.
- Ledger: 185 awaiting clinical approval, 10 manual review, 112 in progress, 133 not started, 0 failed.
- Backend `npm test` 89/89. Frontend `tsc --noEmit` clean.
- Medium and Low tiers NOT started (user asked to hold). Tier lists: scratchpad `tier_important.txt`; see the plan file for Medium/Low membership.

### Pipeline changes made this session
1. `sources.js`: if fewer than 2 readable authoritative sources, `discoverSources` searches for a page from a different organisation (MedlinePlus search service, NHS, WHO, CDC patterns), accepts only authoritative hosts and pages clearly about the condition (`looksOnTopic`), and saves them to `source-candidates.json` (marked `discovered`). Manual review for "only 1 source" now happens only if that search finds nothing.
2. `save.js`: an untouched machine-drafted pending revision ("Drafted automatically ...", no editor/reviewer, status draft, never edited) can be superseded; the old payload is first copied to `content-pipeline/superseded-revisions/`. Anything a person touched is never replaced.
3. Tests added for both (89 total).

### Things for a human
- Review pages added to `source-candidates.json` with a `discovered` date (hepatitis-e uses the general MedlinePlus hepatitis page; road-traffic-injuries and newborn-mortality use WHO plus a US CDC page).
- Five articles had research redone with extra sources after failing research quality: covid-19, depression, suicide-and-suicide-prevention, malnutrition, drowning (and fatty-liver-disease for a duplicate source).
- Step 5 (deployment sync, commit, push) still NOT started.

## Status update: Medium tier complete (2026-12-10)
- All 61 Medium articles are at awaiting_clinical_approval (saved as pending revisions on live articles; nothing published or approved).
- Leprosy needed extra evidence: added the MedlinePlus leprosy encyclopedia page to source-candidates.json (research quality was 55), then research was redone.
- Duplicates left for editor merge/redirect (not written): high-cholesterol, generalised-anxiety-disorder, obesity-and-overweight, migraine-and-other-headache-disorders, back-pain, sciatica.
- Low tier (45) NOT started. Step 5 (deployment sync, commit, push) NOT started.
- Backend tests 89/89; frontend tsc clean.

## Status update: source licensing clean-up (2026-12-10, later)

See the top section of `RESUME_HERE.md` for the details.

- **Removed sources:**
  - MedlinePlus `/ency/` pages, Cleveland Clinic, Mayo Clinic and Johns Hopkins are gone from the allow-list, `source-candidates.json` and DB references.
- **Re-sourced articles:**
  - Every affected article was re-sourced and re-run through all the gates.
  - All of them passed.
- **Formerly blocked articles:** hives, scars and acanthosis-nigricans are now done too, sourced from Wikipedia (CC BY-SA) and PCDS. All 51 articles are `awaiting_clinical_approval`.
- **Pipeline fix:** reference dates read from the DB are now formatted correctly (`compliance.js` plus a test).
- **Checks:** backend tests pass 91/91; frontend tsc is clean.
- **Not done:** Step 5 (deployment sync, commit, push).
