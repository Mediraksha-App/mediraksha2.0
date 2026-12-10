# Health Hub pipeline checkpoint

## Update 2026-12-10 (later): source licensing clean-up and re-sourcing

The user approved removing sources whose terms forbid automated use or reuse, and asked for every affected article to be re-sourced and re-run.

### Removed sources
- **Hosts taken off `AUTHORITATIVE_HOSTS`** in `pipeline/config.js`: `mayoclinic.org`, `clevelandclinic.org`, `hopkinsmedicine.org`.
- **`source-candidates.json`:** every `medlineplus.gov/ency/` entry (A.D.A.M.) was removed, along with every Cleveland Clinic, Mayo and Hopkins entry.
- **Database (`health_condition_references`):** 10 `/ency/` rows and 14 Cleveland Clinic/Mayo rows were deleted. Backups are in the session scratchpad (`ency_backup/`, `cc_backup/`).
- **Never use:** StatPearls, or anything CC BY-NC-ND or CC BY-NC-SA.

### Result for the 26 encyclopedia articles, 13 Cleveland Clinic/Mayo articles, 10 former manual-review articles and 6 stuck articles
- **51 tracked articles:** all 51 are `awaiting_clinical_approval`. They are pending revisions: not published and not clinically approved.
- **hives, scars and acanthosis-nigricans (previously blocked) are also done.** After a licence and robots check, they got these extra sources:
  - **Wikipedia (CC BY-SA 4.0, commercial reuse allowed):** Hives, Scar and Acanthosis nigricans pages.
  - **Primary Care Dermatology Society:** the acanthosis nigricans clinical guidance page.
  - Rejected for restrictive terms or robots rules: healthdirect, Better Health Channel, AAD, ACAAI, Healthify and RCH. BAD was left out because its terms forbid commercial use without permission and bad.org.uk blocks all crawlers. Rejected for not being independent of the NHS: HSE and nidirect.
- **New pipeline rule, `REVIEWED_EXTRA_HOSTS` in `config.js` (currently `en.wikipedia.org`):**
  - These hosts are not authoritative.
  - A page from one is used only when it is listed explicitly in `source-candidates.json` (`sources.js candidateSources`), and it is never auto-discovered.
  - It still lowers the QA source_reliability score, and compliance warns about it.
  - Wikipedia-only treatment, safety and seek-care claims were excluded at the research and review stages.
- **`pcds.org.uk` is on `AUTHORITATIVE_HOSTS`:** a UK clinical professional body, like heart.org and diabetes.org.
  - acanthosis-nigricans first failed QA source_reliability (33) while PCDS counted as non-authoritative.
  - After the reclassification, only its QA stage was re-run; the article text was unchanged.
- **Whole-ledger report:** 515 total, 307 awaiting, 0 manual, 0 failed, 0 in progress, 199 not started.
- **Checks:** backend tests pass 91/91, including new tests; frontend `tsc --noEmit` is clean.

### New sources added (all checked to fetch as plain HTML)
- **Most of the re-sourced articles:** NIH institutes (NINDS, NICHD, NIDCR, NHLBI, NEI, NIAMS, NIDDK), GARD, NCI (cancer.gov), CDC and WHO pages.
- **Clinician guidance**, used for patient-level facts only:
  - NICE CG84 (dehydration in under-fives)
  - NICE NG182 (insect bites)
  - the WSES 2020 guideline (acute cholecystitis, CC BY 4.0)
- **QA gate:** ten articles from older runs reused research made only from a MedlinePlus health-topic page plus NHS. That scores below the QA `research_quality` minimum of 60, because MedlinePlus topic pages are mostly links. Each got a detailed third source and fresh research: dehydration, chiari-malformation, granulomatosis-with-polyangiitis-gpa, insect-bites-and-stings, trigeminal-neuralgia, childhood-cancer, learning-disabilities and vaginitis.

### Pipeline fix
- `agents/compliance.js` `buildReferences`: Postgres returns DATE columns as JS Dates, and `String(date).slice(0,10)` produced "Wed Dec 09", which made the save fail.
  - It now formats the local day as `YYYY-MM-DD`; there is a test in `test/pipeline.test.js`.
  - The `eye-injuries` references artifact was corrected by hand and saved.
  - Some older local artifacts (chikungunya, dengue, influenza, japanese-encephalitis, leishmaniasis, lymphatic-filariasis, malaria, rabies) still hold strings like "Fri Dec 04" in `references.json`. Check what the DB stored for them.

### Notes for the clinical reviewer
- **Same-organisation sources:** household-air-pollution (both WHO); childhood-cancer (WHO, MedlinePlus, NCI).
- **Definitions:**
  - learning-disabilities explains the UK meaning (NHS: lifelong effect on learning) and the US meaning (specific difficulties such as dyslexia) separately.
  - actinomycosis lists "Madura foot" as an alias. GARD gives it, but the name usually refers to mycetoma.
- **Single-source or older points:**
  - dehydration: some child advice comes only from the 2009 NICE under-fives guideline.
  - prader-willi-syndrome and chiari-malformation lean on older NHS pages.
- **Scope of advice:**
  - acute-cholecystitis: the WSES guideline (early surgery versus drainage) is stated as "advice varies".
  - insect-bites-and-stings: includes scorpion stings from the CDC NIOSH outdoor-workers page.
  - actinic-keratoses: diagnosis is given only as dermatologist referral; the biopsy text is about confirming skin cancer.
- **Pipeline behaviour:** SEO related-article candidates change as articles save (the list is capped at 70 by name), so SEO requests regenerate. A previous SEO answer was reused only when every related slug was still a candidate; the SEO validator still ran.
- **No commit or push.**

## Update 2026-12-10: Low tier (45 articles) complete

- All 45 Low-tier slugs are `awaiting_clinical_approval` (pending revisions; not published, not clinically approved). Whole-ledger counts after the run: 449 total, 291 awaiting, 10 manual, 6 in progress, 133 not started, 0 failed. Backend tests 89/89; frontend `tsc --noEmit` clean.
- **Rule from the user:** when an article has only one readable authoritative source, find a legitimate second official page yourself, add it to `source-candidates.json` and run `retry-failed --manual --slug <slug>`. Do not leave it in `manual_review` for a person.
- **Second sources added on 2026-12-10, for a human to check:**
  - health-care-waste: CDC regulated medical waste
  - hiv-drug-resistance: two CDC pages
  - household-air-pollution: a second WHO page, so both sources are from the same organisation
  - natural-toxins-in-food-poisoning: CDC harmful algal blooms (the Cleveland Clinic mycotoxins page was later removed)
  - fragility-fractures: NIAMS and NHS osteoporosis pages
  - trachoma: an NEI page (the Cleveland Clinic page was later removed)
  - Also added: CDC pages for rift-valley-fever, typhus, mycetoma, echinococcosis, radon, wildfire smoke, neurocysticercosis, soil-transmitted worms and lymphatic-filariasis; NICHD for preterm-birth; NHS for animal-bites
- **Licensing:** do not use `medlineplus.gov/ency/` pages. The A.D.A.M./Ebix terms prohibit AI processing and derivative works. Trachoma was moved off one. **(Resolved later on 2026-12-10, see the update above.)** 26 earlier-tier articles cited `/ency/` pages: abdominal-aortic-aneurysm, acanthosis-nigricans, achalasia, acid-and-chemical-burns, acromegaly, actinic-keratoses, actinomycosis, acute-cholecystitis, acute-kidney-injury-aki, campylobacter-infection, dehydration, diabetes-insipidus, drowning, dyslipidaemia-high-cholesterol, erectile-dysfunction-impotence, eye-cancer, hives, lactose-intolerance, leprosy, leptospirosis, metabolic-syndrome, mrsa, reflux-in-babies, scars, snakebite, tinnitus.
- **Notes for the clinical reviewer:**
  - Health-care-waste and household-air-pollution have only general "see a doctor" advice in when-to-seek-care, because their sources give none.
  - These lines were added at the editorial stage, after medical review:
    - rift-valley-fever: a pregnancy advice line
    - soil-transmitted-worm-infections: an eggs-versus-larvae uncertainty line
- **Incident:** a mis-quoted slug list once ran `retry-failed --manual` unrestricted. It was stopped and the ledger restored. The per-stage attempt counts on 10 restored manual-review articles are approximate. Always pass a non-empty, quoted `--slug`.
- The stale leprosy writer-revise request `5a178ac30cb3d34f` (Medium tier) is intentionally unanswered.
- No commit or push.

Updated 2026-12-09. `HEALTH_HUB_PROGRESS.md` is generated from `ARTICLE_GENERATION_STATUS.json`; refresh it with `npm run healthhub:pipeline -- report`.

## Current inventory status

- The pipeline inventory contains 317 articles: 107 newer topics plus the existing catalog.
- Current all-inventory counts: 77 `awaiting_clinical_approval`, 50 `manual_review`, 177 `researching`, 3 `revision_required`, 9 `published`, 1 `not_started`, and 0 `failed`.
- No articles are currently `medical_review_pending`, `editorial_review_pending`, or `seo_pending`.
- The 77 `awaiting_clinical_approval` articles are drafts, not clinically approved and not public. A qualified clinician must review and approve each article through the human workflow before publication.
- The 9 pilot articles already marked `published` were not medically reviewed; do not treat their status as clinical approval.
- `backend/src/db/healthhub-clinical-review-drafts.json` is a versioned snapshot of 53 completed article drafts, citations, and automated review results. It is archival only, deliberately separate from `healthhub-content.json`; setup does not import it or publish articles.
- No commit or push was made.

## Completed scope: 22 articles formerly pending medical review

The scoped pipeline run is complete. It used the exact 22 slugs and did not publish or mark articles clinically approved.

### Awaiting clinical approval — 14

- aspergillosis
- bile-duct-cancer-cholangiocarcinoma
- blisters
- bursitis
- carpal-tunnel-syndrome
- hodgkin-lymphoma
- impetigo
- jaundice
- muscular-dystrophy
- myositis
- pubic-lice
- pulmonary-embolism
- toxoplasmosis
- yellow-fever

### Manual review — 8

- dehydration — research quality 54 (minimum 60) after three rewrite cycles
- diabetes-insipidus — research quality 55 (minimum 60) after three rewrite cycles
- eye-injuries — research quality 54 (minimum 60) after three rewrite cycles
- female-genital-mutilation-fgm — source overlap remains after three rewrite cycles
- granulomatosis-with-polyangiitis-gpa — research quality 59 (minimum 60) after three rewrite cycles
- mesothelioma — research quality 55 (minimum 60) after three rewrite cycles
- metabolic-syndrome — research quality 57 (minimum 60) after three rewrite cycles
- scars — research quality 58 (minimum 60) after three rewrite cycles

Do not bypass these evidence, safety, similarity, or quality gates. Manual-review records need new evidence or human intervention before they can progress.

## Completed scope: 22 articles formerly marked `revision_required`

The scoped run and follow-up reviews are complete. No articles were published or marked clinically approved.

### Awaiting clinical approval — 10

- ectopic-pregnancy
- encephalitis
- marfan-syndrome
- peripheral-arterial-disease-pad
- polymyalgia-rheumatica
- rett-syndrome
- scleroderma
- spina-bifida
- stomach-cancer
- turner-syndrome

### Manual review — 9

- chiari-malformation — source overlap remained after three rewrite cycles
- erectile-dysfunction-impotence — source overlap remained after three rewrite cycles
- hives — research quality 58 (minimum 60) after three rewrite cycles
- learning-disabilities — medical review still found unsupported generalization after three attempts
- moles — UK-specific treatment context needs human review for the India audience
- mrsa — source overlap remained after three rewrite cycles
- prader-willi-syndrome — source overlap remained after three rewrite cycles
- tinnitus — source overlap remained after three rewrite cycles
- vasculitis — source overlap remained after three rewrite cycles

### Revision required — 3

- bone-cancer — research quality 57 (minimum 60)
- mental-health — research quality 53 (minimum 60)
- sprains-and-strains — research quality 57 (minimum 60)

Do not repeatedly reword or edit scores to clear research-quality failures. Add independently verified evidence to the research records before retrying these three. Keep manual-review articles stopped for human intervention or new evidence.

## Manual-review content corrections: 9 articles

On 2026-12-09, saved targeted content corrections for the following manual-review articles:

- Medical-review feedback addressed: `childhood-cancer`, `learning-disabilities`, `lyme-disease`, `moles`.
- Structural/safety wording corrected: `athletes-foot`, `dislocated-shoulder`, `soft-tissue-sarcoma`, `vaginal-cancer`, `vaginitis`.

All nine `article.json` drafts pass the writer's structural and source-ID validation. The five structural-blocker drafts were recovered from saved writer responses, corrected, and saved with their first-draft artifacts. These changes do not constitute a complete pipeline pass: medical review and the remaining editorial, SEO, compliance, QA and save stages have not been rerun. All nine therefore remain `manual_review`; none is clinically approved or published. Resume only these slugs for re-review, and move them to `awaiting_clinical_approval` only after every pipeline stage passes.

## Deferred articles: 177 marked `researching`

The saved checkpoint indicates 175 are from the existing 210-article set and 2 are new topics. This is a ledger status, not proof that research is running now. Continue this work later using only the slugs that still have status exactly `researching`.

1. Change to `backend` and refresh the report:

   ```powershell
   Set-Location backend
   npm run healthhub:pipeline -- report
   ```

2. Read the current ledger and form a slug list from entries whose status is exactly `researching`:

   ```powershell
   $ledger = Get-Content .\content-pipeline\ARTICLE_GENERATION_STATUS.json -Raw | ConvertFrom-Json
   $slugs = @($ledger.articles.PSObject.Properties | Where-Object { $_.Value.status -eq 'researching' } | ForEach-Object { $_.Name })
   Write-Output "Researching slugs selected: $($slugs.Count)"
   ```

3. Check `npm run healthhub:pipeline -- queue`. Inspect each unanswered request's `label` and article slug; answer only requests belonging to the selected researching slugs.

4. Resume only those explicit slugs, with concurrency 1:

   ```powershell
   npm run healthhub:pipeline -- run --concurrency 1 --slug ($slugs -join ',')
   ```

   Do not omit `--slug`; do not use an unrestricted `run`/`resume`. Do not use `--new-only` for this deferred set because most are existing articles. Repeat the slug-limited command after answering relevant queue requests until the selected articles stop advancing.

5. Regenerate the report and review the remaining statuses. Keep articles in `manual_review` for human intervention. Do not publish or mark articles clinically approved.

6. After pipeline work is complete, run the backend tests (`npm test` from `backend`) and the applicable frontend type-check, then update this checkpoint and the verification checklist.

## Preserve pipeline state

The draft snapshot and this checkpoint must be included in a commit if they are to persist remotely. To resume from a fresh clone, also preserve `ARTICLE_GENERATION_STATUS.json`, `artifacts/`, and the relevant `llm-queue/requests/` and `llm-queue/responses/` state; source-code changes alone do not preserve pipeline progress.

## Publish drafts only after clinical approval

The drafts are not ready for automatic publication. A qualified clinician must review the medical content and record approval in the existing admin workflow. Only then should an authorized human use the existing approve/publish actions. Never import the draft snapshot as published content.

## Public display of pipeline revisions (2026-12-10, owner decision)
For published articles with a pending "AI content pipeline" revision (199), the public detail page now shows the
revision instead of the older live text, with a "Yet to be reviewed" banner (`getPublicPipelineRevision` in
healthhubService.js). The DB is unchanged and nothing is approved; translations are hidden for these articles.
Turn off with env `HEALTHHUB_SHOW_UNREVIEWED_REVISIONS=false`. Listing cards/search still use the live short description.
Also covers the 1 source-monitor draft (Anaemia), so all 200 pending revisions are shown.

## 2026-12-10: 107 new pipeline topics published unreviewed (owner decision)
`publishUnreviewedPipelineDraft` (healthhubAdminService.js) published all 107 finished pipeline drafts: all non-review
publish checks passed, review_status stays 'unreviewed' (no reviewer/date), audit 'status:draft->published(unreviewed)'
plus a version snapshot. Ledger/meta still say awaiting_clinical_approval; clinician approval is still required.
Closed 113 stale 'source_changed' tasks (pipeline re-read or dropped the source after the change); 82 remain open.
Note: .env has HEALTHHUB_DRAFT=on and HEALTHHUB_AUTO_PUBLISH=on, so the scheduler keeps auto-publishing quick
single-pass catalog drafts (not the pipeline), which grows the "never through the pipeline" group.

Anaemia fix (2026-12-10): the server's source-monitor auto-drafter overwrote the pipeline revision's sections 54s after the pipeline saved it (2026-12-09 17:14). Restored the pipeline revision from health_content_versions id 695; overwritten text kept in superseded-revisions/anaemia-2026-12-09-monitor-overwrite.json. All 307 public pages now match artifacts/<slug>/article.json.

## 2026-12-10: Health Hub data copied to production (Aiven)
Production DB is Aiven PostgreSQL 17 (Render backend uses it via DB_URL); local dev DB is localhost PG 18. Local
backend/.env has PROD_DB_URL for Aiven (never commit). Backup taken first:
c:\SASHU\Engg\mediraksha abhi\db-backups\aiven-before-healthhub-2026-12-10.dump (pg_dump custom format, 30 tables).
Created health_* schema from src/db/healthhub.sql, copied all 15 content tables in one transaction (IDs kept,
sequences reset); health_bookmarks / health_recently_viewed NOT copied (local test users). Verified: all row counts
equal and all 524 published articles render identically via getConditionBySlug on both DBs.
Any further local pipeline work must be copied again (articles changed after this point are not on Aiven).
The Health Hub code itself had never been deployed; deploy AFTER the data copy (startup seeding then adds nothing).
