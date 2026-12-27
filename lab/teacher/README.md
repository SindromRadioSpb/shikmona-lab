# Teacher and learner resources

These files are self-contained, offline HTML. The teacher guides contain verified answer keys and must be kept separate from learner worksheets. The static bundle does not provide access-control for a determined user; the worksheets and actual learner task views do not present answer keys in advance.

| Language | Teacher guide (includes solutions) | Learner worksheet (no solutions) |
|---|---|---|
| Русский | [guide.ru.html](guide.ru.html) | [worksheet.ru.html](worksheet.ru.html) |
| English | [guide.en.html](guide.en.html) | [worksheet.en.html](worksheet.en.html) |
| עברית | [guide.he.html](guide.he.html) | [worksheet.he.html](worksheet.he.html) |

Each guide contains 18 intended A4 print sections. Each worksheet contains one intended A4 page. For final acceptance use actual Chrome print-to-PDF with A4 and no extra browser headers/footers, inspect page breaks and clipping, and test in the final standalone Windows package. Mobile uses responsive flow, not fixed A4 width. Hebrew is RTL except for isolated mathematical/numeric expressions.

Rebuild from exact current exercise scenarios (including their language dictionaries):
```sh
python lab/teacher/build-guides.py
python lab/teacher/verify-guides.py
npx vitest run lab/teacher/teacher-keys.test.ts lab/measurement/model.test.ts lab/transfer/model.test.ts
```

The Python checker validates the current output, language/dir, internal links, absence of external resources, self-contained CSS and answer-key separation. The teacher-specific Vitest checks the original 18 guided models, the True Position original worked examples and 46 cumulative/final step cases against independently calculated expected values. The printable transfer appendix follows the numeric records in `lab/transfer/model.test.ts`; the assessment appendix independently computes the result from `lab/assessment/content.json`. An updated exercise requires rebuilding the guides and rerunning model tests. See [teacher rubric and methodical plan](../../docs/TEACHER-RUBRIC.md).

Physical print layout was not verified in the cloud shell, because its Chromium wrapper has no browser executable. HTML generation and source-model validation are not substitutes for actual rendered-print inspection.
