/** Lightweight checks that need no patient data or package installation. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const web = path.resolve(__dirname, "../web");
for (const filename of fs
  .readdirSync(web)
  .filter((name) => name.endsWith(".js"))) {
  execFileSync(process.execPath, ["--check", path.join(web, filename)]);
}
global.window = {};
for (const name of ["questionnaire-data", "band-model"]) {
  require(path.join(web, name + ".js"));
}
const scoring = require(path.join(web, "model-core.js"));
const answers = { 259356: "dizziness" };
assert(scoring.score(window.NEBULA_BANDS.rules, answers).Bilateral.points <= 0);
const retired = new Set([
  "259358",
  "259359",
  "259365",
  "259368",
  "259373",
  "259376",
  "259377",
  "259388",
  "259424",
  "259425",
  "259426",
  "260448",
]);
assert(
  window.NEBULA_DATA.questions.every((question) => !retired.has(question.id)),
);
console.log("PASS: browser syntax, points model and retired questions.");

const importer = require(path.join(web, "case-import.js"));
const synthetic = {
  Responses: [],
  Sources: [{ SheetName: "NeuritisHypo (13)" }],
  Age: 45,
  Gender: "Male",
  Diagnoses: ["NeuritisHypo", "SchwannomaHypo"],
};
assert.deepEqual(
  importer.parse(synthetic, window.NEBULA_DATA.questions).recorded,
  ["Neuritis", "Schwannoma Hypofunction"],
);
assert.throws(
  () =>
    importer.parse(
      { ...synthetic, Diagnoses: ["UnspecifiedHypo"] },
      window.NEBULA_DATA.questions,
    ),
  /no diagnosis with current scoring rules/,
);

// Typed responses must survive case export/import without changing any score.
const caseAnswers = {
  259356: "dizziness",
  259360: "2026-12-01",
  259423: 'Example text with <tags> & "quotes".\nSecond line.',
  260450: ["certain foods"],
  260606: "Example food",
  260607: "Hidden beverage response",
};
const imported = importer.parse(
  {
    format: "nebula-patient-case",
    patient: { anonymous_id: "SYNTHETIC-EXAMPLE" },
    answers: caseAnswers,
  },
  window.NEBULA_DATA.questions,
);
const restored = scoring.sanitize(
  imported.answers,
  window.NEBULA_DATA.questions,
);
const { 260607: hidden, ...visibleAnswers } = caseAnswers;
assert.deepEqual(restored, visibleAnswers);
assert.deepEqual(
  scoring.score(window.NEBULA_BANDS.rules, restored),
  scoring.score(window.NEBULA_BANDS.rules, {
    259356: "dizziness",
    260450: ["certain foods"],
  }),
);
const textQuestion = window.NEBULA_DATA.questions.find(
  (q) => q.id === "259423",
);
assert.equal(
  importer.parse(
    {
      ...synthetic,
      Responses: [{ Question: textQuestion.prompt, Answers: ["Example text"] }],
    },
    window.NEBULA_DATA.questions,
  ).answers[textQuestion.id],
  "Example text",
);
assert.deepEqual(
  scoring.sanitize({ 259423: { invalid: true } }, window.NEBULA_DATA.questions),
  {},
);
console.log(
  "PASS: typed case responses round-trip, respect visibility and do not change points.",
);

const questionKinds = new Map(
  window.NEBULA_DATA.questions.map((question) => [question.id, question.kind]),
);
let model = window.NEBULA_BANDS;
if (model.notesUpdate) {
  model = require("./check_notes_update.cjs")(
    model,
    window.NEBULA_DATA.questions,
  );
}
// Earlier fitting constraints apply to the recovered baseline, before explicit overrides.
if (model.sparseFit) {
  const candidates = require("../web/sparse-rule-candidates.js");
  const byKey = (r) =>
    JSON.stringify([r.category, r.questionId, r.answer, r.unless || null]);
  const allowed = new Map(candidates.map((r) => [byKey(r), r]));
  const counts = new Map();
  for (const rule of model.rules) {
    const source = allowed.get(byKey(rule));
    assert(source && questionKinds.has(rule.questionId));
    assert.equal(rule.direction, source.direction);
    assert(Number.isInteger(rule.weight));
    assert(rule.weight === 0 || Math.sign(rule.weight) === rule.direction);
    if (rule.weight) {
      assert(rule.patientSelected);
      assert(
        Math.abs(rule.weight) >= 5 &&
          Math.abs(rule.weight) <=
            (questionKinds.get(rule.questionId) === "multi" ? 10 : 25),
      );
      if (rule.consensus)
        assert.equal(Math.sign(rule.thirdRoundJudgment), rule.direction);
      const k = JSON.stringify([
        rule.category,
        rule.questionId,
        Math.sign(rule.weight),
      ]);
      counts.set(k, (counts.get(k) || 0) + 1);
      if (questionKinds.get(rule.questionId) === "multi")
        assert.equal(counts.get(k), 1);
    }
  }
  for (const category of model.trainedCategories)
    assert(
      new Set(
        model.rules
          .filter((r) => r.category === category && r.weight)
          .map((r) => r.questionId),
      ).size <= 8,
    );
  console.log(
    "PASS: sparse rule identities, directions, checkbox budgets and eight-question limit.",
  );
} else if (model.constraints?.radiusFraction === 0.25) {
  require(path.join(web, "notes-model.js"));
  const key = (rule) =>
    JSON.stringify([
      rule.category,
      rule.questionId,
      rule.answer,
      rule.unless || null,
    ]);
  const anchors = new Map(
    window.NEBULA_NOTES.rules.map((rule) => [key(rule), rule]),
  );
  assert.equal(model.basedOnVersion, window.NEBULA_NOTES.version);
  require(path.join(web, "consensus-rules.js"));
  const consensus = new Map(
    window.NEBULA_CONSENSUS.rules.map((r) => [key(r), r]),
  );
  const reviews = require(path.join(web, "assessment-reviews.js"));
  const ids = {
    "Labyrinthitis Hypofunction": "labyrinthitis-hypofunction",
    "Schwannoma Hypofunction": "schwannoma-hypofunction",
  };
  for (const rule of model.rules) {
    if (rule.remaining) {
      assert.deepEqual(model.remainingFit.reviewerWeights, {
        Michelle: 0.65,
        Katie: 0.35,
      });
      assert(
        ["Cardiovascular / Orthostatic", "Anxiety without PPPD"].includes(
          rule.category,
        ),
      );
      assert(
        rule.sourceJudgments.every((v) =>
          ["Katie", "Michelle"].includes(v.reviewer),
        ),
      );
      const tally = { "-1": 0, 0: 0, 1: 0 };
      for (const v of rule.sourceJudgments)
        if (v.direction !== null)
          tally[v.direction] += model.remainingFit.reviewerWeights[v.reviewer];
      assert(
        tally[rule.direction] >
          Math.max(
            ...Object.entries(tally)
              .filter(([s]) => Number(s) !== rule.direction)
              .map(([, v]) => v),
          ),
      );
      assert(questionKinds.has(rule.questionId));
      assert(Number.isInteger(rule.weight));
      assert(rule.weight === 0 || Math.sign(rule.weight) === rule.direction);
      assert(
        Math.abs(rule.weight) >= rule.minimum &&
          Math.abs(rule.weight) <= rule.maximum,
      );
      if (rule.frozenForInsufficientCases)
        assert.equal(Math.abs(rule.weight), rule.priorMagnitude);
      continue;
    }
    if (rule.consensus && model.consensusFit?.clinicalShortlistRetained) {
      require(path.join(web, "reviewed-rule-policy.js"));
      const proposal = window.NEBULA_REVIEWED_POLICY.rules.find(
        (r) => key(r) === key(rule),
      );
      assert(proposal && questionKinds.has(rule.questionId));
      const votes = rule.sourceJudgments.filter((v) => v.status === "rated");
      assert(votes.filter((v) => v.direction === rule.direction).length >= 2);
      assert(!votes.some((v) => v.direction === -rule.direction));
      assert(Number.isInteger(rule.weight));
      assert(rule.weight === 0 || Math.sign(rule.weight) === rule.direction);
      assert(
        Math.abs(rule.weight) >= proposal.minimum &&
          Math.abs(rule.weight) <= proposal.maximum,
      );
      assert(
        ["Labyrinthitis Hypofunction", "Schwannoma Hypofunction"].includes(
          rule.category,
        ),
      );
      continue;
    }
    if (rule.consensus) {
      const reference = consensus.get(key(rule));
      assert(reference && questionKinds.has(rule.questionId));
      const votes = ["Katie", "Michelle"].map((name) =>
        reviews
          .find(
            (r) => r.reviewer === name && r.diagnosisId === ids[rule.category],
          )
          .ratings.find(
            (a) => a.questionId === rule.questionId && a.answer === rule.answer,
          ),
      );
      assert(
        votes.every((v) => v && Math.sign(v.significance) === rule.direction),
      );
      assert(rule.weight === 0 || Math.sign(rule.weight) === rule.direction);
      assert(Number.isInteger(rule.weight));
      assert(
        rule.weight === 0
          ? true
          : Math.abs(rule.weight) >= 5 &&
              Math.abs(rule.weight) <= reference.maximum,
      );
      if (
        rule.weight &&
        model.consensusFit?.surveyMagnitudesUsedAsPoints === false
      )
        assert.equal(Math.sign(rule.thirdRoundJudgment), rule.direction);
      continue;
    }
    const anchor = anchors.get(key(rule));
    assert(anchor, "New scoring link was not in the workshop model");
    assert(
      questionKinds.has(rule.questionId),
      "Rule references a retired question",
    );
    assert.equal(rule.anchorWeight, anchor.weight);
    assert.equal(rule.direction, Math.sign(anchor.weight));
    assert.equal(Math.sign(rule.weight), Math.sign(anchor.weight));
    assert(Number.isInteger(rule.weight));
    const radius = Math.max(1, Math.round(Math.abs(anchor.weight) * 0.25));
    assert(
      Math.abs(rule.weight - anchor.weight) <= radius,
      "Workshop bound exceeded",
    );
    if (anchor.weight === 0 || anchor.weight === -100)
      assert.equal(rule.weight, anchor.weight);
    assert(model.trainedCategories.includes(rule.category));
  }
  for (const category of ["Neuritis", "Bilateral"]) {
    const weight = (answer) =>
      model.rules.find(
        (r) =>
          r.category === category &&
          r.questionId === "259366" &&
          r.answer === answer,
      ).weight;
    assert.equal(2 * weight("moderate"), weight("mild") + weight("severe"));
    if (category === "Neuritis")
      assert(
        weight("mild") >= weight("moderate") &&
          weight("moderate") >= weight("severe"),
      );
    else
      assert(
        weight("severe") >= weight("moderate") &&
          weight("moderate") >= weight("mild"),
      );
  }
  console.log(
    "PASS: workshop rule identities, integer bounds, zeros and clinical directions.",
  );
} else {
  for (const rule of model.rules) {
    const magnitude = Math.abs(rule.weight);
    assert([1, -1].includes(rule.direction));
    assert(rule.weight === 0 || Math.sign(rule.weight) === rule.direction);
    const maximum = questionKinds.get(rule.questionId) === "multi" ? 10 : 30;
    assert(
      Number.isInteger(rule.weight) &&
        (magnitude === 0 || (magnitude >= 5 && magnitude <= maximum)),
    );
  }
}
