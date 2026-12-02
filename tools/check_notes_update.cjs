/** Validate explicit workshop overrides and recover the pre-override rules. */
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const key = (r) =>
  JSON.stringify([r.category, r.questionId, r.answer, r.unless || null]);
module.exports = function checkNotes(model, questions) {
  assert.equal(model.version, "workshop-notes-2026-12-02");
  const note = model.notesUpdate;
  assert.equal(note.futureQuestionsUsed, false);
  const changes = new Map(note.changes.map((r) => [key(r), r]));
  assert.equal(changes.size, note.changes.length);
  const seen = new Set(),
    baseline = [];
  for (const r of model.rules) {
    const k = key(r);
    assert(!seen.has(k), "Duplicate scoring rule");
    seen.add(k);
    const q = questions.find((q) => q.id === r.questionId);
    assert(
      q && q.options.includes(r.answer),
      "Unknown or retired question/answer",
    );
    assert(Number.isInteger(r.weight));
    const patch = changes.get(k);
    if (!patch) {
      assert(!r.notesRevision);
      baseline.push(r);
      continue;
    }
    assert.equal(r.notesRevision, note.date);
    assert.equal(r.weight, patch.afterWeight);
    assert(r.weight === 0 || Math.sign(r.weight) === r.direction);
    assert.equal(r.overrideSource, "December 2 workshop notes");
    if (patch.before) {
      assert.equal(key(patch.before), k);
      const expected = {
        ...patch.before,
        weight: patch.afterWeight,
        direction: Math.sign(patch.afterWeight) || patch.before.direction || 1,
        notesRevision: note.date,
        overrideSource: "December 2 workshop notes",
      };
      assert.deepEqual(
        r,
        expected,
        "Unexpected edits outside declared override",
      );
      baseline.push(patch.before);
    }
  }
  for (const k of changes.keys())
    assert(seen.has(k), "Missing declared override");
  assert.equal(
    crypto.createHash("sha256").update(JSON.stringify(baseline)).digest("hex"),
    note.baselineRulesSHA256,
    "Unrelated November rules must remain unchanged",
  );
  const weight = (c, q, a) =>
    model.rules.find(
      (r) => r.category === c && r.questionId === q && r.answer === a,
    )?.weight || 0;
  assert.equal(
    weight("BPPV", "259369", "Minutes") * 2,
    weight("BPPV", "259369", "Seconds"),
  );
  for (const a of [
    "Hours",
    "Days",
    "Days and can last continuously for weeks",
  ]) {
    assert(weight("BPPV", "259369", a) < 0);
    assert(weight("Schwannoma Hypofunction", "259369", a) > 0);
  }
  assert(weight("Cardiovascular / Orthostatic", "259369", "Seconds") < 0);
  assert.equal(weight("Migraine", "259369", "Minutes"), 0);
  assert.equal(weight("Third Window", "259369", "Seconds"), 0);
  const episodes = [
    "Only 1 episode",
    "2-4 episodes",
    "5-9 episodes",
    "10 or more episodes",
  ].map((a) => weight("Cardiovascular / Orthostatic", "259367", a));
  episodes.forEach((v, i) => {
    if (i) assert(v > episodes[i - 1]);
  });
  assert(weight("Bilateral", "259361", "Sudden") < -10);
  assert(
    weight(
      "Anxiety without PPPD",
      "259372",
      "supermarket aisles, malls, or tunnels",
    ) < 0,
  );
  const motion = note.changes.filter((r) => r.category === "PPPD");
  assert.equal(motion.length, 13);
  assert(
    motion.every(
      (r) => r.questionId === "259372" && r.afterWeight > r.before.weight,
    ),
  );
  console.log(
    "PASS: December workshop directions, untouched rules and exact baseline recovery.",
  );
  return {
    ...model,
    version: note.priorVersion,
    method: note.priorMethod,
    rules: baseline,
  };
};
