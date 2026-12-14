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
    openModel = "default",
    closing = false;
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
    for (const button of byId("score-list").querySelectorAll("[data-category]"))
      button.setAttribute(
        "aria-expanded",
        String(button.dataset.category === category),
      );
    if (!dialog.open) {
      dialog.classList.remove("is-closing");
      dialog.showModal();
    }
  }
  for (const id of ["score-list"])
    byId(id).addEventListener("click", (e) => {
      const b = e.target.closest("[data-category]");
      if (b) explain(b.dataset.category, b.dataset.model);
    });
  async function closeExplanation() {
    if (closing || !dialog.open) return;
    closing = true;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      dialog.classList.add("is-closing");
      await Promise.race([
        new Promise((resolve) =>
          dialog.addEventListener("animationend", resolve, { once: true }),
        ),
        new Promise((resolve) => setTimeout(resolve, 180)),
      ]);
    }
    dialog.close();
  }
  byId("close-score-dialog").addEventListener("click", closeExplanation);
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeExplanation();
  });
  dialog.addEventListener("close", () => {
    openCategory = null;
    closing = false;
    dialog.classList.remove("is-closing");
    for (const button of byId("score-list").querySelectorAll("[data-category]"))
      button.setAttribute("aria-expanded", "false");
  });
  document.addEventListener("nebula:change", () => {
    if (openCategory && dialog.open) explain(openCategory);
  });
})();
