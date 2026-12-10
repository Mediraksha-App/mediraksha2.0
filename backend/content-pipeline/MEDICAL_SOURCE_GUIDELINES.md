# Medical source and content guidelines

**Source priority.** WHO, CDC, NIH / NIDDK / MedlinePlus, NHS, ICMR, MoHFW and its programme portals (NCDC, NCVBDC, Central TB Division, National Health Portal), then reputable institutions and peer-reviewed reviews. A reference outside the allow-list in `pipeline/config.js` is flagged.

**What the pipeline does.** Reads only pages already registered for the article (cited references, linked catalog topics). Extracts short claims in its own words, each tagged with page ids. Marks a claim stronger when two or more pages state it. Records conflicts and gaps instead of resolving them. Records each page's own "last reviewed" date when the text shows one, and the access date.

**Traceability.** `health_article_meta.claim_map` stores, per section, the source ids it relies on, plus the source list (URL, organisation, page date, access date), conflicts, gaps and uncertainty notes. Claim-level notes are in `artifacts/<slug>/research.json`.

**Content rules (enforced in code).** Original wording; no 8-word verbatim run and under 6% shared 6-word phrases with any source; no doses; no hotline numbers (use "your local emergency number (112 in India)"); no links, HTML or bold markers; no guarantees, self-diagnosis or personal treatment advice; an emergency paragraph in "when to seek care"; at least two cited sources; every section cited.

**Limits (be honest).** The pipeline cannot search the open web; it works from registered pages. Patient-information pages are not clinical guidelines, so recommendations that need guideline-level evidence (screening intervals, thresholds, drug choice) must be confirmed by a clinician. AI review is screening, not clinical approval. No image is used. Similarity checks are automated and are not legal certification.

**Updating.** `update` marks articles whose source pages changed (open monitor task) or whose last save is older than a year and re-runs them from research.
