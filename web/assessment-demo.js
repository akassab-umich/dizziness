(() => {
  "use strict";
  const core = window.NebulaDemo,
    data = window.NEBULA_DATA,
    model = window.NEBULA_BANDS,
    scoring = window.NebulaModel;
  const byId = (id) => document.getElementById(id);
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
  const points = (n) => `${n > 0 ? "+" : ""}${n} pts`;
  const color = (n) => (n > 0 ? "demo-positive" : n < 0 ? "demo-negative" : "");
  const state = { firstName: "", caseId: null, answers: {}, result: null };
  const questions = core.questions(data);
  function page(id) {
    for (const name of ["case-menu", "questionnaire-page", "results-page"])
      byId(name).hidden = name !== id;
    window.scrollTo(0, 0);
  }
  function count() {
    byId("answer-count").textContent =
      `${Object.keys(state.answers).length} of ${questions.length} answered`;
  }
  function start(caseId) {
    state.caseId = caseId;
    state.answers = {};
    state.result = null;
    byId("case-title").textContent =
      core.cases.find((c) => c.id === caseId).name + " case";
    byId("demo-questions").innerHTML = questions
      .map(
        (q, i) =>
          `<fieldset class="demo-question panel"><legend><small>Question ${i + 1} · ${escape(q.id)}</small>${escape(q.prompt)}</legend>${["single", "multi"].includes(q.kind) ? `<div class="demo-options">${q.options.map((answer, j) => `<label class="demo-option" for="answer-${q.id}-${j}"><input id="answer-${q.id}-${j}" type="${q.kind === "multi" ? "checkbox" : "radio"}" name="${q.id}" value="${escape(answer)}" data-question="${q.id}" /><span>${escape(answer)}</span></label>`).join("")}</div>` : `<input class="date-answer" data-question="${q.id}" id="answer-${q.id}" aria-label="${escape(q.prompt)}" type="${q.kind === "date" ? "date" : "number"}" ${q.kind === "numeric" ? 'min="0"' : ""} />`}</fieldset>`,
      )
      .join("");
    count();
    page("questionnaire-page");
    byId("case-title").focus();
  }
  function menu() {
    state.caseId = null;
    state.answers = {};
    state.result = null;
    byId("demo-questions").replaceChildren();
    page("case-menu");
    byId("menu-title").focus();
  }
  byId("demo-login").addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = byId("first-name").value.trim();
    if (!name) {
      byId("first-name").setCustomValidity("Enter your first name.");
      byId("first-name").reportValidity();
      return;
    }
    byId("access-error").textContent = "";
    if (!(await window.NebulaAccess.matches(byId("demo-code").value))) {
      byId("access-error").textContent = "Incorrect access code.";
      return;
    }
    state.firstName = name;
    byId("demo-code").value = "";
    byId("participant-name").textContent = name;
    byId("access-gate").hidden = true;
    byId("demo-app").hidden = false;
    document.body.classList.remove("auth-locked");
    menu();
  });
  byId("first-name").addEventListener("input", () =>
    byId("first-name").setCustomValidity(""),
  );
  document
    .querySelectorAll("[data-case]")
    .forEach((button) =>
      button.addEventListener("click", () => start(button.dataset.case)),
    );
  byId("demo-questions").addEventListener("input", (event) => {
    const input = event.target,
      q = questions.find((q) => q.id === input.dataset.question);
    if (!q) return;
    if (q.kind === "multi") {
      const controls = [
        ...byId("demo-questions").querySelectorAll(`input[name="${q.id}"]`),
      ];
      if (input.checked && scoring.norm(input.value) === "none of the above")
        controls.forEach((c) => {
          if (c !== input) c.checked = false;
        });
      else if (input.checked)
        controls.forEach((c) => {
          if (scoring.norm(c.value) === "none of the above") c.checked = false;
        });
      const values = controls.filter((c) => c.checked).map((c) => c.value);
      if (values.length) state.answers[q.id] = values;
      else delete state.answers[q.id];
    } else if (input.value !== "") state.answers[q.id] = input.value;
    else delete state.answers[q.id];
    count();
  });
  function download() {
    const result = state.result;
    if (!result) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(result, null, 2) + "\n"], {
        type: "application/json",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = core.filename(result);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    byId("results-file").textContent = core.filename(result);
  }
  function explain(category) {
    const result = state.result,
      groups = new Map();
    byId("explanation-title").textContent = `Why these points? · ${category}`;
    for (const rule of model.rules.filter(
      (r) =>
        r.category === category &&
        r.weight &&
        scoring.matched(r, result.answers),
    )) {
      if (!groups.has(rule.questionId)) groups.set(rule.questionId, []);
      groups.get(rule.questionId).push(rule);
    }
    byId("demo-explanation").innerHTML =
      [...groups]
        .map(([id, rules]) => {
          const q = questions.find((q) => q.id === id),
            total = rules.reduce((n, r) => n + r.weight, 0);
          return `<article class="demo-explanation-question"><h4>${escape(q?.prompt || id)}</h4>${rules.map((r) => `<div class="demo-contribution"><span>${escape(r.answer)}</span><b class="${color(r.weight)}">${points(r.weight)}</b></div>`).join("")}<div class="demo-contribution"><strong>Question total</strong><b class="${color(total)}">${points(total)}</b></div></article>`;
        })
        .join("") ||
      "<p>No selected answers added or removed points for this class.</p>";
    byId("demo-scores")
      .querySelectorAll("[data-category]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.category === category)),
      );
  }
  byId("demo-questionnaire").addEventListener("submit", (event) => {
    event.preventDefault();
    state.result = core.build({
      ...state,
      data,
      model,
      scoring,
      exportedAt: new Date().toISOString(),
    });
    const result = state.result,
      target = result.results.find((r) => r.category === result.case.category);
    byId("results-title").textContent = result.case.name + " case results";
    byId("target-result").innerHTML =
      `<div><p class="eyebrow">Selected demo case</p><h3>${escape(result.case.name)}</h3><span>Rank ${target.rank} of ${result.results.length}</span></div><strong class="${color(target.points)}">${points(target.points)}</strong>`;
    byId("demo-scores").innerHTML = result.results
      .map(
        (r) =>
          `<button type="button" class="demo-score" data-category="${escape(r.category)}" aria-pressed="false"><span>${r.rank}. ${escape(r.category)}</span><b class="${color(r.points)}">${points(r.points)}</b></button>`,
      )
      .join("");
    explain(result.case.category);
    page("results-page");
    download();
    byId("download-reminder").showModal();
  });
  byId("demo-scores").addEventListener("click", (event) => {
    const b = event.target.closest("[data-category]");
    if (b) explain(b.dataset.category);
  });
  byId("view-results").addEventListener("click", () => {
    byId("download-reminder").close();
    byId("results-title").focus();
  });
  byId("download-again").addEventListener("click", download);
  byId("retake-case").addEventListener("click", () => start(state.caseId));
  byId("back-menu").addEventListener("click", menu);
  byId("change-case").addEventListener("click", () =>
    byId("leave-case").showModal(),
  );
  byId("keep-case").addEventListener("click", () => byId("leave-case").close());
  byId("confirm-leave").addEventListener("click", () => {
    byId("leave-case").close();
    menu();
  });
})();
