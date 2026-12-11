/** Demo export completeness, selection validity and exact shared-model scoring. */
const assert = require("node:assert/strict");
global.window = {};
require("../web/questionnaire-data.js");
require("../web/band-model.js");
const demo = require("../web/assessment-demo-core.js"),
  scoring = require("../web/model-core.js");
const input = {
  firstName: " Ali ",
  caseId: "bppv",
  answers: { 259356: "dizziness", 259369: ["Seconds", "Minutes"] },
  data: window.NEBULA_DATA,
  model: window.NEBULA_BANDS,
  scoring,
  exportedAt: "2026-12-11T12:00:00.000Z",
};
for (const c of demo.cases) {
  const r = demo.build({ ...input, caseId: c.id });
  assert.equal(r.firstName, "Ali");
  assert.equal(r.case.id, c.id);
  assert.equal(r.questions.length, demo.questions(input.data).length);
  assert.equal(r.questions.filter((q) => q.answered).length, 2);
  assert.deepEqual(r.questions.find((q) => q.questionId === "259369").answers, [
    "Seconds",
    "Minutes",
  ]);
  assert.equal(r.results.length, 11);
  for (const row of r.results)
    assert.equal(
      row.points,
      scoring.score(input.model.rules, r.answers)[row.category].points,
    );
  assert(!demo.filename(r).includes("/"));
  assert(!r.questions.some((q) => q.questionId.startsWith("future-")));
}
assert.throws(() => demo.build({ ...input, caseId: "anxiety" }));
assert.throws(() => demo.build({ ...input, firstName: " " }));
assert.throws(() => demo.build({ ...input, answers: { 259356: "invented" } }));
assert.throws(() =>
  demo.build({ ...input, answers: { 259356: ["dizziness", "imbalance"] } }),
);
assert.throws(() =>
  demo.build({
    ...input,
    answers: { 259371: ["none of the above", "looking up"] },
  }),
);
const empty = demo.build({ ...input, answers: {} });
assert(empty.results.every((r) => r.points === 0));
assert(empty.questions.every((q) => q.answers.length === 0 && !q.answered));
const multi = demo.build({
  ...input,
  answers: { 259371: ["looking up", "rolling over"] },
});
assert.deepEqual(multi.answers["259371"], ["looking up", "rolling over"]);
const again = demo.build({ ...input, answers: { 259356: "imbalance" } });
assert(!again.answers["259369"]);
assert.deepEqual(input.answers["259369"], ["Seconds", "Minutes"]);
console.log(
  "PASS: both demo cases, full Q/A exports, checkbox validity, fresh attempts and exact model scores.",
);
