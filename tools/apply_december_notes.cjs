/** Apply the December 2 workshop directions to a preserved November model. */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const baseline = path.resolve(process.argv[2] || "");
if (!process.argv[2])
  throw Error("Pass the preserved pre-notes band-model.js path.");
global.window = {};
require(baseline);
const model = window.NEBULA_BANDS;
if (model.version !== "remaining-weighted-classes-2026-11-24")
  throw Error("Use the November 24 baseline, not an already updated model.");
const baselineHash = crypto
  .createHash("sha256")
  .update(JSON.stringify(model.rules))
  .digest("hex");
const changes = [];
function set(category, questionId, answer, weight, reason) {
  const index = model.rules.findIndex(
    (r) =>
      r.category === category &&
      r.questionId === questionId &&
      r.answer === answer &&
      !r.unless,
  );
  const before = index < 0 ? null : structuredClone(model.rules[index]);
  if (before && before.weight === weight) return;
  const after = {
    ...(before || { category, questionId, answer, editable: true }),
    weight,
    direction: Math.sign(weight) || before?.direction || 1,
    notesRevision: "2026-12-02",
    overrideSource: "December 2 workshop notes",
  };
  if (index < 0) model.rules.push(after);
  else model.rules[index] = after;
  changes.push({
    category,
    questionId,
    answer,
    before,
    afterWeight: weight,
    reason,
  });
}
// The notes give directions, not exact weights. These modest whole-point values
// are declared choices; no patient fitting or new clinical criteria are implied.
for (const [answer, weight] of [
  ["Only 1 episode", 0],
  ["2-4 episodes", 5],
  ["5-9 episodes", 8],
  ["10 or more episodes", 10],
])
  set(
    "Cardiovascular / Orthostatic",
    "259367",
    answer,
    weight,
    "More lifetime episodes give more cardiovascular support.",
  );
set(
  "Cardiovascular / Orthostatic",
  "259369",
  "Seconds",
  -5,
  "Change seconds from positive to negative, as requested.",
);
set(
  "BPPV",
  "259369",
  "Minutes",
  4,
  "Minutes receive half of the existing 8-point seconds rule.",
);
for (const answer of [
  "Hours",
  "Days",
  "Days and can last continuously for weeks",
])
  set(
    "BPPV",
    "259369",
    answer,
    -7,
    "Hours and longer all receive a duration penalty.",
  );
set(
  "Third Window",
  "259369",
  "Seconds",
  0,
  "Interpret seconds-only-for-BPPV as removing Third Window seconds support.",
);
set(
  "Migraine",
  "259369",
  "Minutes",
  0,
  "Minutes stay neutral; the note does not request a negative migraine rule.",
);
for (const answer of [
  "Hours",
  "Days",
  "Days and can last continuously for weeks",
])
  set(
    "Schwannoma Hypofunction",
    "259369",
    answer,
    5,
    "Longer durations give modest Schwannoma support; short durations stay neutral.",
  );
const motionAndVisual = [
  "car rides",
  "reading",
  "windshield wipers",
  "supermarket aisles, malls, or tunnels",
  "restaurants or movie theaters",
  "turning your head while walking",
  "large crowds/social gatherings",
  "watching TV",
  "walking on carpeting with a complex pattern",
  "working on the computer",
  "traffic",
  "movement of things around you",
  "your own movement",
];
for (const answer of motionAndVisual)
  set(
    "PPPD",
    "259372",
    answer,
    6,
    "Strengthen existing visual/motion activity evidence without adding new questions.",
  );
set(
  "Anxiety without PPPD",
  "259372",
  "supermarket aisles, malls, or tunnels",
  -8,
  "Apply the requested anxiety penalty for supermarket/mall/tunnel provocation; other motion options stay neutral for anxiety.",
);
set(
  "Bilateral",
  "259361",
  "Sudden",
  -15,
  "Make sudden onset more negative than -10 points.",
);
model.notesUpdate = {
  date: "2026-12-02",
  priorVersion: model.version,
  priorMethod: model.method,
  baselineRulesSHA256: baselineHash,
  method: "Manual workshop point overrides; no retraining",
  exactMagnitudesProvidedByNotes: false,
  futureQuestionsUsed: false,
  changes,
};
model.version = "workshop-notes-2026-12-02";
model.method =
  "November 24 fitted model plus explicit December 2 workshop overrides; prior fit metadata describes the pre-override model";
fs.writeFileSync(
  path.resolve(__dirname, "../web/band-model.js"),
  "window.NEBULA_BANDS = " + JSON.stringify(model, null, 2) + ";\n",
);
console.log(`Applied ${changes.length} documented rule changes.`);
