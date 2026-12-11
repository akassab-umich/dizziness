/** Comparison rows must account for matches, mismatches, missing and waived rules. */
const assert = require("node:assert/strict"),
  core = require("../web/model-core.js"),
  view = require("../web/score-explanation.js");
global.window = {};
require("../web/questionnaire-data.js");
require("../web/band-model.js");
const rules = window.NEBULA_BANDS.rules,
  questions = window.NEBULA_DATA.questions;
const answers = {
  259369: ["Seconds"],
  259371: ["looking up", "rolling over", "walking in the dark"],
};
let result = view.build(rules, answers, questions, "BPPV");
let duration = result.cards.find((c) => c.question.id === "259369");
assert(
  duration.rows.some(
    (r) => r.expected === "Seconds" && r.actual === "Seconds" && r.weight === 8,
  ),
);
assert(
  duration.rows.some(
    (r) =>
      r.expected === "Hours" &&
      r.actual === "" &&
      r.ruleWeight === -7 &&
      r.weight === 0,
  ),
);
let positions = result.cards.find((c) => c.question.id === "259371");
assert(
  positions.rows.some(
    (r) => r.actual === "walking in the dark" && r.weight === 0,
  ),
);
assert(
  positions.rows.some((r) => r.actual === "rolling over" && r.weight === 10),
);
assert(
  result.cards
    .find((c) => c.question.id === "259364")
    .rows.some((r) => r.missing),
);
const html = view.render(result);
assert(html.includes("Expected answer (rule)"));
assert(html.includes("Patient’s answer"));
assert(html.includes("Points applied"));
assert(html.includes("effect-neutral"));
assert(html.includes("Not answered"));
const q = [{ id: "test", prompt: "<unsafe>", options: ["Yes", "No"] }];
const conditional = [
  {
    category: "Demo",
    questionId: "test",
    answer: "Yes",
    weight: -10,
    unless: { questionId: "other", answers: ["Yes"] },
  },
  { category: "Demo", questionId: "test", answer: "Yes", weight: 3 },
];
result = view.build(conditional, { test: "Yes", other: "Yes" }, q, "Demo");
assert.equal(result.cards[0].rows[0].ruleWeight, -7);
assert.equal(result.cards[0].total, 3);
assert(result.cards[0].waived);
assert(view.render(result).includes("&lt;unsafe&gt;"));
for (const category of window.NEBULA_BANDS.trainedCategories) {
  const r = view.build(rules, answers, questions, category);
  assert.equal(
    r.cards.reduce((sum, c) => sum + c.total, 0),
    core.score(rules, answers)[category].points,
  );
  const empty = view.build(rules, {}, questions, category);
  assert(empty.cards.every((c) => c.total === 0));
}
console.log(
  "PASS: shared comparison tables, potential points, unmatched/missing multi-answers and conditional scoring.",
);
