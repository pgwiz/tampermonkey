# TPAD 2026 — updated XLS, extractor v2.1, extension
Read-only only: GET crawl, never submit/save/approve/reject/delete. No credentials/IDs in delivered files (TSC redacted in XLS copy).
## Files
- TPAD_2026_SUMMARY_Ikoli_Term3_UPDATED.xlsx — 4 template sheets fixed + VALIDATION sheet.
- tpad.user.js — Tampermonkey v2 (also pushed to pgwiz/tampermonkey file `tpad`).
- tpad-extension.zip — MV3 extension wrapper (same core).
- tpad-core.js — shared parsers/crawl/export.
## Where old script went wrong
Manual one-page capture, no crawl/pagination/term; no school/attendance sheets; Sheet1 offset (no SN/school); learner/classroom swapped; observation raw sum not scaled; lesson observation/attendance counts conflated/duplicated; appraiser/Likert blank; fragile regex/fixed cells; TSC-only storage collisions; global CSS pollution; clipboard only, no XLSX; no validation.
## Mapping
Standards F-J by header names -> Total formula /100. Observation D-H header-mapped (learner/classroom fixed) -> total /25, appraiser captured. Attendance to-teach/taught/recovered -> % formulas. Roster diffs + name-variant token matching -> VALIDATION flags (Lucia observation-only, Eunice unmatched, Ruth/Wekati/Emmily variants, stale counts, 100% attendance).
## Use
Install userscript or extension, log in to HOI yourself, Scan portal, review issues, Download XLSX/TSV. Likert /5 = lesson observation Total /25 divided by 5 (TSC lesson observation form). Gender is portal value; if blank, confirm manually (e.g. Wekati Simon = M confirmed by Andrés 2026-12-16) before official submission.

## v2.1 lesson observations
List Teacher/Observer are authoritative; View pages parsed for 25 indicator scores (Observer's Score /1), A-E sums (4/5/5/6/5) + total /25, date, class, subject, topic, lesson topic, learners, observer summary/recommendation. Teacher Details panel name recorded separately; mismatch (panel showing observer) flagged in VALIDATION, never used as teacher name. Pending/Observe entries flagged and never opened. No TSC/ID numbers captured. Export adds OBSERVATION DETAIL sheet (one row per indicator).
