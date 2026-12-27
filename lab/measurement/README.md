# Foundations / Учимся измерять

Four original teaching simulations mounted by `lab/measurement/index.ts` through the common `LessonContext`. No external assets or WebGL required. Each exercise has a guided case followed by unseen independent cases; hints, wrong attempts, measured steps and numeric submissions enter the journal. A case completes only after the independently entered fields and, where applicable, the decision match the defined model. A complete laboratory requires every case. Exploration uses the separate common snapshot and has no effect on credit.

| Lesson ID | Model | Guided / independent |
|---|---|---|
| measureUnits | Read a model dimension, compute asymmetric limits and signed deviation in µm; inclusive boundary | 1 / 2 |
| readInstrument | Select both range and resolution, reference check, read last exposed half-millimetre mark and thimble graduation from a relative 0–25 mm sleeve; add the marked base size, compute indication | 1 / 1 |
| repeatMeasure | Reference check, five independently recorded synthetic readings, mean, spread, signed indication error and corrected mean | 1 / 1 |
| conformity | Given measured value and expanded uncertainty, compare closed interval against tolerance using a stated three-outcome rule | 2 / 3 |

All lengths are in integer micrometres internally. The samples are hypothetical, not verified physical instruments, actual uncertainty estimates or inspection records. Conformity rule: entire interval contained in inclusive tolerance demonstrates conformity; strictly disjoint intervals demonstrate nonconformity; overlap or external touching remains unresolved. This is an explicit classroom example rather than a universal legal/metrological decision rule. Instrument resolution alone never establishes uncertainty. For 0–25 mm the simulated zero check is made with closed measuring faces. For the illustrative 25–50 mm micrometer, the marked lower reference size is 25 mm and the reference check uses a 25 mm standard; its relative sleeve reads 7.5 mm and the thimble 13 × 0.01 mm, for 32.63 mm. Actual micrometers can have other marking conventions; consult the range marking, instructions and reference measure before reading. Reference correction presumes a constant error and an exact reference in the synthetic model.

See original guidance:
- [NPL GPG80: Dimensional measurement](https://www.npl.co.uk/resources/gpgs/dimensional-metrology-guide)
- [JCGM 106:2012: role of measurement uncertainty in conformity assessment](https://www.bipm.org/en/doi/10.59161/JCGM106-2012)

Tests:
- `node_modules/.bin/vitest run lab/measurement/model.test.ts` (exact outputs, units, instrument range/resolution, repeat bias, strict disjoint/equality edge cases, numeric parser).
- `node lab/measurement/check.mjs BASE_URL CHROME_EXECUTABLE`: integrated live-browser paths in RU/EN/HE at 1366/390/320px; wrong plan & calculation, all cases, reload, completion and overflow. This script requires actual Chrome and the integrated catalog.

Text source: `phrases.tsv` (RU/EN/HE, tab separated), compiled to `text.ts` plus the two supplemental locale dictionaries. All Russian keys match the existing localization transform; existing shared translations preserved on collisions.
