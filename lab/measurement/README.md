# Foundations / Учимся измерять

Four illustrated walkthroughs with switchable examples. Study progress counts reviewed examples, without a numerical exam. Exploration is separate. The micrometer uses a relative sleeve. The dimension follows ISO 129-1 conventions and the enlarged deviation plot uses the nominal zero line. The interval rule is a teaching assumption.

See original guidance:
- [NPL GPG80: Dimensional measurement](https://www.npl.co.uk/resources/gpgs/dimensional-metrology-guide)
- [JCGM 106:2012: role of measurement uncertainty in conformity assessment](https://www.bipm.org/en/doi/10.59161/JCGM106-2012)

Tests:
- `node_modules/.bin/vitest run lab/measurement/model.test.ts` (exact outputs, units, instrument range/resolution, repeat bias, strict disjoint/equality edge cases, numeric parser).
- `node lab/measurement/check.mjs BASE_URL CHROME_EXECUTABLE`: Russian walkthroughs, navigation, mobile layout and instrument scale checks.
