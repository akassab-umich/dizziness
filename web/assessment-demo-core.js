/* Demo exports and scoring. The shared questionnaire and model stay unchanged. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.NebulaDemo = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const cases = [
    { id: "bppv", name: "BPPV", category: "BPPV" },
    { id: "menieres", name: "Meniere’s", category: "Meniere's" },
  ];
  function questions(data) {
    return data.questions.filter((q) =>
      ["single", "multi", "date", "numeric"].includes(q.kind),
    );
  }
  function build({
    firstName,
    caseId,
    answers,
    data,
    model,
    scoring,
    exportedAt,
  }) {
    const selected = cases.find((c) => c.id === caseId);
    if (!selected || !firstName.trim())
      throw Error("Choose a case and enter your first name.");
    const allowed = questions(data),
      clean = {};
    for (const q of allowed) {
      const value = answers[q.id];
      if (q.kind === "single" || q.kind === "multi") {
        const values = Array.isArray(value)
          ? value
          : value == null
            ? []
            : [value];
        if (values.some((v) => !q.options.includes(v)))
          throw Error("Unknown answer for " + q.id);
        if (q.kind === "single" && values.length > 1)
          throw Error("Single-choice question has multiple answers.");
        if (
          values.length > 1 &&
          values.some((v) => scoring.norm(v) === "none of the above")
        )
          throw Error(
            "None of the above cannot be combined with other answers.",
          );
        if (values.length)
          clean[q.id] = q.kind === "single" ? values[0] : [...new Set(values)];
      } else if (value !== undefined && value !== "") {
        if (q.kind === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(String(value)))
          throw Error("Invalid date.");
        if (
          q.kind === "numeric" &&
          (!Number.isFinite(Number(value)) || Number(value) < 0)
        )
          throw Error("Invalid number.");
        clean[q.id] = String(value);
      }
    }
    const visible = allowed.filter(
      (q) =>
        !q.showWhen ||
        scoring
          .values(clean[q.showWhen.questionId])
          .includes(scoring.norm(q.showWhen.answer)),
    );
    for (const q of allowed) if (!visible.includes(q)) delete clean[q.id];
    const scores = scoring.score(model.rules, clean);
    const results = Object.entries(scores)
      .map(([category, s]) => ({ category, points: s.points }))
      .sort(
        (a, b) => b.points - a.points || a.category.localeCompare(b.category),
      )
      .map((s, i) => ({ ...s, rank: i + 1 }));
    return {
      schemaVersion: "dizziness-demo/v1",
      firstName: firstName.trim(),
      case: {
        id: selected.id,
        name: selected.name,
        category: selected.category,
        labelSource:
          "Selected demo assignment; not an independently verified diagnosis",
      },
      exportedAt,
      modelVersion: model.version,
      questionnaireRevision: data.questionnaireRevision,
      answers: clean,
      questions: visible.map((q) => ({
        questionId: q.id,
        question: q.prompt,
        kind: q.kind,
        options: q.options,
        answers: Array.isArray(clean[q.id])
          ? clean[q.id]
          : clean[q.id] === undefined
            ? []
            : [clean[q.id]],
        answered: clean[q.id] !== undefined,
      })),
      results,
    };
  }
  function filename(result) {
    const safe = (s) =>
      s
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9-]+/g, "_")
        .replace(/^_+|_+$/g, "");
    return `${safe(result.firstName) || "Participant"}_${safe(result.case.name)}_${result.exportedAt.replace(/[:.]/g, "-")}.json`;
  }
  return { cases, questions, build, filename };
});
