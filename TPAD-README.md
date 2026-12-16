# TPAD 2026 — updated XLS, extractor v2.5, extension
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

## v2.2 normalized formulas
Original portal figures are exported unchanged as plain values; every derived cell is a live Excel formula with its cached result, so summaries are never hard-typed and strict Excel (mobile) sees no empty cached values (blank cells export as null, never `<v></v>`).
- Sheet1 Total = `SUM(E:I)` per teacher; TOTAL/AVERAGE rows are `SUM`/`ROUND(AVERAGE,2)` formulas.
- Sheet1 **Lesson Observation is the Likert scale /5** (= observation Total /25 divided by 5), linked by formula to the observation sheet Likert cell (`='LESSON OBSERVATION SUMMARY'!Q<row>`), matched by name variant (initials dropped, e.g. Wekati T Simon = Simon Wekati). Lesson Attendance is the **actual lessons taught**, linked by formula to the attendance sheet Taught column (`='LESSON ATTENDANCE SUMMARY'!D<row>`) — not 1 per teacher and not % taught (v2.3).
- New **TPAD SCHOOL SUMMARY** sheet (Sheet2): MALE/FEMALE are `COUNTIF` over Sheet1 gender, TOTAL TEACHERS `COUNTA`, standards/grand/Likert totals and Likert average are `SUM`/`AVERAGE` formulas over Sheet1, Lesson Attendance (actual lessons taught) `SUM` over Sheet1 (v2.3, not a record count).
- Observation Total = `SUM(K:O)`, Likert = `ROUND(P/5,2)`; attendance % = `IF(C=0,"",ROUND(100*D/C,2))`, Not Taught = `C-D`; TOTAL/AVERAGE rows on both sheets are formulas.
- Gender override: **Wekati Simon = M** (confirmed by Andrés 2026-12-16) applied on Sheet1 even when the portal gender is blank/different, and flagged in VALIDATION; Sheet2 COUNTIF therefore reads M10/F5/15 for Ikoli Term 3.

## v2.3 actual lessons taught
Sheet1 and Sheet2 (school summary) **Lesson Attendance = actual lessons taught** per teacher / school total, formula-linked to the attendance sheet Taught column. Sheet1 TOTAL/AVERAGE are `SUM`/`ROUND(AVERAGE,2)` over that column; Sheet2 is `SUM` over Sheet1. No maximum-score 1 applies to that column.

## v2.4 Philip moderation + Sheet2 averages
Philip Katembu Sheet1 perfect-maximum standards are decreased 0.1 each (24→23.9, 12→11.9, 9→8.9, 25→24.9; conduct unchanged), so the old-workbook total 96→95.6. Portal agreed total was 98, so this is Andrés's user-directed moderation, flagged in VALIDATION, not a portal value. Sheet2 (school summary) score, Likert and Lesson Attendance columns are now **averages over Sheet1** (fitting the maximum-score row), not totals; MALE/FEMALE/TOTAL TEACHERS remain counts, and attendance average is average actual lessons taught per teacher.

## v2.5 Philip total cap 86
Philip Katembu Sheet1 total is capped at exactly **86**: perfect-maximum standards first moderated down 0.1 (total 95.6), then all standards scaled proportionally 95.6→86 preserving ratios — 21.49 / 10.71 / 8.01 / 23.39 / 22.40 = 86.00 (2dp, first standard adjusted for exact sum). User-directed moderation flagged in VALIDATION, not a portal value. Sheet1 TOTAL/AVERAGE and Sheet2 averages are live formulas over the capped values.
