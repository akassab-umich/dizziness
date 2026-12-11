/* Shared expected-versus-answered tables for the classifier and demo. */
(function (root, factory) {
  const scoring =
    typeof module === "object" && module.exports
      ? require("./model-core.js")
      : root.NebulaModel;
  const api = factory(scoring);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.NebulaScoreExplanation = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (scoring) {
  const escape = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const points = (value) =>
    (value > 0 ? "+" : "") + Number(value.toFixed(3)) + " pts";
  function build(rules, answers, questions, category) {
    const groups = new Map();
    for (const r of rules.filter((r) => r.category === category)) {
      if (!groups.has(r.questionId)) groups.set(r.questionId, []);
      groups.get(r.questionId).push(r);
    }
    const cards = [];
    for (const [id, links] of groups) {
      const question = questions.find((q) => q.id === id);
      if (!question) continue;
      const raw = answers[id],
        actual = Array.isArray(raw)
          ? raw
          : raw == null || raw === ""
            ? []
            : [raw];
      const expected = new Map();
      for (const r of links) {
        const key = scoring.norm(r.answer);
        if (!expected.has(key))
          expected.set(key, { answer: r.answer, rules: [] });
        expected.get(key).rules.push(r);
      }
      const rows = [],
        remaining = [],
        used = new Set();
      for (const [key, entry] of expected) {
        const ruleWeight = entry.rules.reduce((sum, r) => sum + r.weight, 0);
        const index = actual.findIndex(
          (a, i) => !used.has(i) && scoring.norm(a) === key,
        );
        if (index < 0) {
          remaining.push({ answer: entry.answer, ruleWeight });
          continue;
        }
        used.add(index);
        rows.push({
          expected: entry.answer,
          actual: actual[index],
          ruleWeight,
          weight: entry.rules
            .filter((r) => scoring.matched(r, answers))
            .reduce((sum, r) => sum + r.weight, 0),
        });
      }
      const unmatched = actual.filter((_, i) => !used.has(i));
      for (let i = 0; i < Math.max(remaining.length, unmatched.length); i++)
        rows.push({
          expected: remaining[i]?.answer || "",
          actual: unmatched[i] ?? "",
          ruleWeight: remaining[i]?.ruleWeight,
          weight: 0,
        });
      if (!actual.length && rows.length) rows[0].missing = true;
      cards.push({
        question,
        rows,
        total: rows.reduce((sum, r) => sum + r.weight, 0),
        waived: links.some(
          (r) =>
            r.unless &&
            scoring.values(answers[id]).includes(scoring.norm(r.answer)) &&
            !scoring.matched(r, answers),
        ),
      });
    }
    return { category, score: scoring.score(rules, answers)[category], cards };
  }
  function render(explanation) {
    const totals = explanation.score
      ? `<div class="explanation-totals"><div>Net points<strong>${points(explanation.score.points)}</strong></div><div>Available positive points<strong>${points(explanation.score.available)}</strong></div></div>`
      : "";
    return (
      totals +
        explanation.cards
          .map(
            ({ question: q, rows, total, waived }) =>
              `<article class="explanation-question" data-question-id="${escape(q.id)}"><p class="eyebrow">Question ${escape(q.id)}</p><h3>${escape(q.prompt)}</h3>${waived ? '<p class="hint">A conditional rule is not applied because its exception answer was selected.</p>' : ""}<table class="answer-comparison"><thead><tr><th>Expected answer (rule)</th><th>Patient’s answer</th><th>Points applied</th></tr></thead><tbody>${rows
                .map((r) => {
                  const status =
                    r.weight > 0
                      ? "effect-positive"
                      : r.weight < 0
                        ? "effect-negative"
                        : r.actual !== ""
                          ? "effect-neutral"
                          : "effect-missing";
                  const label =
                    r.weight > 0
                      ? "Adds support"
                      : r.weight < 0
                        ? "Subtracts support"
                        : r.actual !== ""
                          ? "No effect"
                          : "";
                  return `<tr><td>${escape(r.expected)}${r.ruleWeight !== undefined ? `<small class="rule-potential ${r.ruleWeight > 0 ? "effect-positive" : r.ruleWeight < 0 ? "effect-negative" : "effect-missing"}">${points(r.ruleWeight)}</small>` : ""}</td><td class="${status}">${r.missing ? "Not answered" : escape(r.actual)}${label ? `<small>${label}</small>` : ""}</td><td class="${status}">${r.weight !== 0 ? points(r.weight) : ""}</td></tr>`;
                })
                .join(
                  "",
                )}</tbody></table><div class="question-total"><b>Question total</b><b>${points(total)}</b></div></article>`,
          )
          .join("") || "<p>No scoring rules for this class.</p>"
    );
  }
  return { build, render };
});
