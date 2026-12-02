/** Compare workshop overrides on all current cases; results stay private. */
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const root = path.resolve(__dirname, "..");
global.window ||= {};
require("../web/questionnaire-data.js");
require("../web/band-model.js");
const model = window.NEBULA_BANDS,
  core = require("../web/model-core.js"),
  importer = require("../web/case-import.js");
const before = require("./check_notes_update.cjs")(
  model,
  window.NEBULA_DATA.questions,
);
const folder = path.resolve(
  process.argv[2] || path.join(root, "../data/lasse-compatible/current"),
);
const cases = fs
  .readdirSync(folder)
  .filter((f) => f.endsWith(".json"))
  .sort()
  .map((file) => ({
    file,
    ...importer.parse(
      JSON.parse(fs.readFileSync(path.join(folder, file))),
      window.NEBULA_DATA.questions,
      file,
    ),
  }));
function evaluate(rules) {
  const rows = Object.fromEntries(
    model.trainedCategories.map((c) => [
      c,
      {
        patients: 0,
        top1: 0,
        top3: 0,
        zeroOrBelow: 0,
        above50: 0,
        pointSum: 0,
        rankSum: 0,
      },
    ]),
  );
  const patientRows = [];
  for (const p of cases) {
    const scores = core.score(rules, p.answers);
    // Independent summation also checks that new and zero rules use the browser formula.
    for (const c of model.trainedCategories)
      assert.equal(
        scores[c].points,
        rules
          .filter((r) => r.category === c && core.matched(r, p.answers))
          .reduce((sum, r) => sum + r.weight, 0),
      );
    const ranked = Object.keys(scores).sort(
      (a, b) => scores[b].points - scores[a].points || a.localeCompare(b),
    );
    for (const c of p.recorded) {
      const row = rows[c];
      assert(row);
      row.patients++;
      row.top1 += Number(ranked[0] === c);
      row.top3 += Number(ranked.slice(0, 3).includes(c));
      row.zeroOrBelow += Number(scores[c].points <= 0);
      row.above50 += Number(scores[c].points > 50);
      row.pointSum += scores[c].points;
      row.rankSum += ranked.indexOf(c) + 1;
    }
    patientRows.push({
      file: p.file,
      recorded: p.recorded,
      sources: p.sources,
      scores: Object.fromEntries(
        Object.entries(scores).map(([c, v]) => [c, v.points]),
      ),
      ranking: ranked,
    });
  }
  for (const row of Object.values(rows)) {
    row.meanPoints = row.pointSum / row.patients;
    row.meanRank = row.rankSum / row.patients;
    delete row.pointSum;
    delete row.rankSum;
  }
  const labels = Object.values(rows).reduce((s, r) => s + r.patients, 0);
  return {
    byClass: rows,
    labels,
    top1: Object.values(rows).reduce((s, r) => s + r.top1, 0),
    top3: Object.values(rows).reduce((s, r) => s + r.top3, 0),
    zeroOrBelow: Object.values(rows).reduce((s, r) => s + r.zeroOrBelow, 0),
    macroTop3:
      Object.values(rows).reduce((s, r) => s + r.top3 / r.patients, 0) /
      model.trainedCategories.length,
    cases: patientRows,
  };
}
const report = {
  version: model.version,
  patients: cases.length,
  evaluation:
    "Same development patients; raw-point ranking with alphabetical tie order; no held-out validation; unrecorded labels are not confirmed negatives.",
  before: evaluate(before.rules),
  after: evaluate(model.rules),
};
const output = path.join(
  root,
  "private-results/december-notes-comparison.json",
);
fs.writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
console.log(
  JSON.stringify(
    {
      ...report,
      before: { ...report.before, cases: undefined },
      after: { ...report.after, cases: undefined },
    },
    null,
    2,
  ),
);
