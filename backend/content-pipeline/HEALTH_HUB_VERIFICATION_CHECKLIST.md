# What you need to do: testing, verification and next steps

## 1. Re-run the automated checks (about 1 minute)
```
cd backend
npm test                                   # 80 tests, includes 32 pipeline tests (needs the local Postgres from .env)
cd ../frontend
npx tsc -p tsconfig.app.json --noEmit      # type check (silent = pass)
```

## 2. Look at the generated articles in the real app (about 15 minutes)
1. Start backend and frontend as usual. Sign in as an admin (ADMIN_USER_IDS).
2. Open the Health Hub admin list. These 9 articles have a **pending revision** titled "AI content pipeline: expanded article ...":
   cataract, osteoarthritis, botulism, common-cold, hypothyroidism, psoriasis, pcos, gerd, congenital-disorders (list with scores: `backend/content-pipeline/CLINICAL_REVIEW_QUEUE.csv`).
3. For each: open the revision, read it against the live text, check the new sections (Understanding, Living with, FAQ), the `###` subheadings, the references, and the "related" suggestions (they are saved as *pending*; approve or reject them).
4. Confirm the **public page still shows the old text** until you approve and publish (e.g. `/healthhub/cataract`: still 9 short sections).
5. Only after a clinician has read it: use the existing Submit for review, Approve and Publish buttons. Set the reviewer to the clinician's name and mark it "medically reviewed" if a doctor did the review (the existing Approve button records the approving admin as an *editorial* reviewer).

## 3. Decisions that are yours
- **Clinical sign-off.** Nothing here is clinically approved. AI screening is not a substitute. Pay special attention to: childhood cancer / coronary artery disease wording (curability and heart-attack guidance), botulism vaccine statement (single source), and every "sources disagree" statement.
- **`HEALTHHUB_AUTO_PUBLISH=on` in `backend/.env`.** The older auto-drafter publishes unreviewed drafts. All ~200 live articles are `unreviewed`. Consider setting it to `off`.
- **AI provider.** The pipeline default is the "session" provider (answers written by Claude in a working session; no API key). For unattended runs set `HEALTHHUB_PIPELINE_PROVIDER=gemini` (existing key, free-tier quota) or `anthropic` (needs `ANTHROPIC_API_KEY`, currently empty).
- **Legal review.** Tick the checklist in `CONTENT_COMPLIANCE_REPORT.md` (source terms, DPDP Act, advertising / telemedicine rules, AI provider data terms).

## 4. Continue the content run
```
cd backend
npm run healthhub:pipeline -- queue        # shows AI requests waiting for an answer
npm run healthhub:pipeline -- resume       # advances every unfinished article one step; run again after answers are written
npm run healthhub:pipeline -- report       # refresh progress / quality / compliance reports
npm run healthhub:pipeline -- retry-failed --manual   # re-queue the manual-review articles
npm run healthhub:pipeline -- update       # re-run articles whose source pages changed
```
Pending now: congenital-disorders is done; trichomoniasis and childhood-cancer need editorial answers, coronary-artery-disease needs a medical review answer, and 5 new research requests (glaucoma, depression, epilepsy, hay-fever, asthma) are queued.

## 5. Known limits found while testing
- 5 junk-like WHO "topics" (e.g. human-rights-and-health) have only one readable source and sit in the manual queue by design; consider archiving them in the admin.
- The SEO "related article" candidate list is capped at 70 names (same category first), so some good suggestions are not offered. Raise `limit` in `save.js: relatedCandidates`.
- Patient-information pages are the only evidence available to the pipeline; guideline-level facts (screening intervals, thresholds, drug choice) are not covered and are not added.
- Source-overlap rule: a rewrite is required if any 8 consecutive words match a source (very strict; it caused several rewrite rounds). Relax in `agents/compliance.js` only with legal advice.
