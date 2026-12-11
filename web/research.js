(() => {
  "use strict";
  const questionnaire = window.NEBULA_DATA,
    app = window.NebulaApp;
  const byId = (id) => document.getElementById(id),
    escapeHtml = (v) =>
      String(v ?? "").replace(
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
  const dialog = byId("score-dialog");
  let openCategory = null,
    openModel = "default";
  function explain(category, model = openModel) {
    openCategory = category;
    openModel = model;
    const s = app.snapshot(model);
    const explanation = window.NebulaScoreExplanation.build(
      s.rules,
      s.answers,
      questionnaire.questions,
      category,
    );
    byId("score-dialog-title").textContent = category;
    byId("score-dialog-body").innerHTML =
      `<p>${escapeHtml(s.model)}</p>` +
      window.NebulaScoreExplanation.render(explanation);
    if (!dialog.open) dialog.showModal();
  }
  for (const id of ["score-list"])
    byId(id).addEventListener("click", (e) => {
      const b = e.target.closest("[data-category]");
      if (b) explain(b.dataset.category, b.dataset.model);
    });
  byId("close-score-dialog").addEventListener("click", () => {
    openCategory = null;
    dialog.close();
  });
  dialog.addEventListener("cancel", () => {
    openCategory = null;
  });
  dialog.addEventListener("close", () => {
    openCategory = null;
  });
  document.addEventListener("nebula:change", () => {
    if (openCategory && dialog.open) explain(openCategory);
  });
})();
