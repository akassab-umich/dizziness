(() => {
  "use strict";
  const defaults = window.NEBULA_DATA;
  if (!defaults) throw new Error("Questionnaire data did not load.");
  const ACCESS_SESSION_KEY = "nebula-access-20261028";
  const byId = (id) => document.getElementById(id);
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const clean = (value) =>
    String(value ?? "")
      .trim()
      .replace(/\s+/g, " ");
  const normalized = (value) =>
    clean(value)
      .toLocaleLowerCase()
      .replace(/[.’]/g, " ")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  const questions = clone(defaults.questions);
  const state = { current: 0, answers: {}, skipped: new Set() };

  const gate = byId("access-gate"),
    accessForm = byId("access-form"),
    accessCode = byId("access-code"),
    accessError = byId("access-error");
  function unlock() {
    sessionStorage.setItem(ACCESS_SESSION_KEY, "granted");
    document.body.classList.remove("auth-locked");
    gate.hidden = true;
  }
  if (sessionStorage.getItem(ACCESS_SESSION_KEY) === "granted") unlock();
  accessForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    accessError.textContent = "";
    if (await window.NebulaAccess.matches(accessCode.value)) {
      accessCode.value = "";
      unlock();
    } else {
      accessError.textContent = "Incorrect access code.";
      accessCode.select();
    }
  });

  const elements = {
    list: byId("question-list"),
    meta: byId("question-meta"),
    answerState: byId("answer-state"),
    prompt: byId("question-prompt"),
    options: byId("answer-options"),
    previous: byId("previous-question"),
    next: byId("next-question"),
    clearAnswer: byId("clear-answer"),
    scores: byId("score-list"),
    patientId: byId("patient-id"),
    toast: byId("toast"),
  };
  const escapeHtml = (value) =>
    String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  const isAnswered = (question) => {
    const value = state.answers[question.id];
    return Array.isArray(value) ? value.length > 0 : clean(value) !== "";
  };
  const answerValues = (value) =>
    Array.isArray(value)
      ? value.map(clean).filter(Boolean)
      : clean(value)
        ? [clean(value)]
        : [];
  const conditionMet = (question) =>
    !question.showWhen ||
    answerValues(state.answers[question.showWhen.questionId])
      .map(normalized)
      .includes(normalized(question.showWhen.answer));
  const visibleQuestions = () => questions.filter(conditionMet);
  const currentQuestion = () => {
    const visible = visibleQuestions();
    state.current = Math.max(0, Math.min(state.current, visible.length - 1));
    return visible[state.current];
  };
  const questionStatus = (question) =>
    isAnswered(question)
      ? "answered"
      : state.skipped.has(question.id)
        ? "skipped"
        : "unanswered";
  const statusLabels = {
    answered: "Answered",
    skipped: "Skipped — not answered",
    unanswered: "Not answered",
  };

  function renderQuestionList() {
    elements.list.innerHTML = visibleQuestions()
      .map((question, index) => {
        const status = questionStatus(question);
        return `<button class="question-link ${index === state.current ? "active" : ""} ${status}" data-index="${index}" title="${escapeHtml(question.prompt)}" ${index === state.current ? 'aria-current="step"' : ""}><span>${status === "answered" ? "✓" : "○"}</span><b class="question-number ${status}" title="${statusLabels[status]}">${String(index + 1).padStart(2, "0")}</b><em>${escapeHtml(window.NEBULA_QUESTION_LABELS?.[question.id] || question.prompt)}</em></button>`;
      })
      .join("");
    elements.list
      .querySelector(".active")
      ?.scrollIntoView({ block: "nearest" });
  }
  function inputMarkup(question, value) {
    if (question.kind === "single" || question.kind === "multi") {
      const type = question.kind === "multi" ? "checkbox" : "radio";
      return question.options
        .map((option) => {
          const checked =
            question.kind === "multi"
              ? (value || []).includes(option)
              : value === option;
          return `<label class="choice"><input type="${type}" name="answer-${escapeHtml(question.id)}" value="${escapeHtml(option)}" ${checked ? "checked" : ""}><span>${escapeHtml(option)}</span></label>`;
        })
        .join("");
    }
    if (question.kind === "date")
      return `<input class="free-answer" type="date" aria-label="${escapeHtml(question.prompt)}" value="${escapeHtml(value || "")}">`;
    if (question.kind === "numeric")
      return `<input class="free-answer" type="number" min="0" aria-label="${escapeHtml(question.prompt)}" value="${escapeHtml(value ?? "")}">`;
    return `<textarea class="free-answer" rows="4" aria-label="${escapeHtml(question.prompt)}">${escapeHtml(value || "")}</textarea>`;
  }
  function renderQuestion() {
    const visible = visibleQuestions(),
      question = currentQuestion();
    elements.meta.textContent = `Question ${state.current + 1} of ${visible.length}  |  ID ${question.id}`;
    elements.answerState.textContent = statusLabels[questionStatus(question)];
    elements.clearAnswer.disabled = !isAnswered(question);
    elements.prompt.textContent = question.prompt;
    elements.options.innerHTML = inputMarkup(
      question,
      state.answers[question.id],
    );
    elements.previous.disabled = state.current === 0;
    elements.next.disabled = state.current === visible.length - 1;
    renderQuestionList();
    renderScores();
  }
  function activeRules(model = "default") {
    return window.NEBULA_BANDS.rules;
  }
  function renderScores() {
    const scores = window.NebulaModel.score(activeRules(), state.answers);
    const ranked = Object.entries(scores).sort(
      ([a, x], [b, y]) => y.points - x.points || a.localeCompare(b),
    );
    const scale = Math.max(100, ...ranked.map(([, v]) => Math.abs(v.points)));
    byId("score-list").innerHTML = ranked
      .map(
        ([c, v]) =>
          `<button type="button" class="score-row score-button" data-model="points" data-category="${escapeHtml(c)}" aria-haspopup="dialog" aria-controls="score-dialog" aria-expanded="false" aria-label="Explain ${escapeHtml(c)} points"><div class="score-label"><span class="score-class-label">${escapeHtml(c)}${(state.recorded || []).includes(c) ? "<small> ✓ Recorded</small>" : ""}</span><span><b class="score-value ${v.points > 0 ? "positive" : v.points < 0 ? "negative" : "zero"}">${v.points >= 0 ? "+" : ""}${Number(v.points.toFixed(3))} pts</b></span></div><div class="score-track" aria-hidden="true"><i class="${v.points < 0 ? "negative" : "positive"}" style="width:${(Math.abs(v.points) / scale) * 50}%"></i></div></button>`,
      )
      .join("");
    document.dispatchEvent(new CustomEvent("nebula:change"));
  }
  function setAnswerFromControl(target) {
    if (state.loadedCaseId)
      elements.patientId.value = state.loadedCaseId + "-modified";
    const question = currentQuestion();
    if (question.kind === "multi") {
      const inputs = [
        ...elements.options.querySelectorAll('input[type="checkbox"]'),
      ];
      if (normalized(target.value) === "none of the above" && target.checked)
        inputs.forEach((input) => {
          if (input !== target) input.checked = false;
        });
      else if (target.checked)
        inputs.forEach((input) => {
          if (normalized(input.value) === "none of the above")
            input.checked = false;
        });
      state.answers[question.id] = inputs
        .filter((input) => input.checked)
        .map((input) => input.value);
    } else state.answers[question.id] = target.value;
    if (!isAnswered(question)) delete state.answers[question.id];
    questions
      .filter((item) => item.showWhen && !conditionMet(item))
      .forEach((item) => delete state.answers[item.id]);
    if (target.matches(".free-answer")) {
      // Keep the input mounted so typing does not lose focus or the caret.
      elements.answerState.textContent = statusLabels[questionStatus(question)];
      elements.clearAnswer.disabled = !isAnswered(question);
      renderQuestionList();
      renderScores();
    } else renderQuestion();
  }
  function navigateTo(index) {
    const visible = visibleQuestions();
    const next = Math.max(0, Math.min(index, visible.length - 1));
    if (next === state.current) return;
    // Jumping ahead also marks the intervening questions as skipped.
    const passed =
      next > state.current
        ? visible.slice(state.current, next)
        : [currentQuestion()];
    passed.forEach((question) => state.skipped.add(question.id));
    state.current = next;
    renderQuestion();
  }
  function resetQuestionnaire() {
    state.answers = {};
    state.skipped.clear();
    state.current = 0;
    state.recorded = [];
    state.sources = [];
    state.loadedCaseId = null;
    elements.patientId.value = "";
    byId("patient-age").value = "";
    byId("patient-sex").value = "";
    renderQuestion();
    document.dispatchEvent(new Event("nebula:case-reset"));
  }
  function downloadJson(value, filename) {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
  function exportCase() {
    const ageInput = byId("patient-age"),
      age = ageInput.value === "" ? null : Number(ageInput.value);
    if (
      !ageInput.checkValidity() ||
      (age !== null && (!Number.isInteger(age) || age < 0 || age > 120))
    )
      return showToast(
        "Enter a whole-number age from 0 to 120, or leave it blank.",
        true,
      );
    let patientId = clean(elements.patientId.value) || `CASE-${Date.now()}`;
    elements.patientId.value = patientId;
    const now = new Date(),
      stamp = now.toISOString().replace(/[-:]/g, "").slice(0, 15),
      safeId = patientId.replace(/[^a-z0-9_-]/gi, "_");
    downloadJson(
      {
        format: "nebula-patient-case",
        version: 1,
        questionnaire_revision: defaults.questionnaireRevision,
        patient: {
          anonymous_id: patientId,
          age,
          sex: byId("patient-sex").value || null,
          recorded_labels: state.recorded || [],
        },
        Sources: state.sources || [],
        answers: clone(state.answers),
      },
      `${safeId}_${stamp}.json`,
    );
  }
  let toastTimer;
  function showToast(message, error = false) {
    clearTimeout(toastTimer);
    elements.toast.textContent = message;
    elements.toast.classList.toggle("error", error);
    elements.toast.classList.add("show");
    toastTimer = setTimeout(
      () => elements.toast.classList.remove("show"),
      3200,
    );
  }

  elements.list.addEventListener("click", (event) => {
    const button = event.target.closest("[data-index]");
    if (button) navigateTo(Number(button.dataset.index));
  });
  elements.options.addEventListener("change", (event) =>
    setAnswerFromControl(event.target),
  );
  elements.options.addEventListener("input", (event) => {
    if (event.target.matches(".free-answer"))
      setAnswerFromControl(event.target);
  });
  elements.previous.addEventListener("click", () => {
    navigateTo(state.current - 1);
  });
  elements.next.addEventListener("click", () => {
    navigateTo(state.current + 1);
  });
  elements.clearAnswer.addEventListener("click", () => {
    delete state.answers[currentQuestion().id];
    questions
      .filter((item) => item.showWhen && !conditionMet(item))
      .forEach((item) => delete state.answers[item.id]);
    renderQuestion();
  });
  byId("new-questionnaire").addEventListener("click", resetQuestionnaire);
  byId("export-json").addEventListener("click", exportCase);
  window.NebulaApp = {
    questionStatus,
    loadCase: (value) => {
      state.answers = window.NebulaModel.sanitize(value.answers, questions);
      state.skipped.clear();
      state.current = 0;
      state.loadedCaseId = value.caseId;
      state.recorded = value.recorded;
      state.sources = value.sources;
      elements.patientId.value = value.caseId;
      byId("patient-age").value = value.age ?? "";
      byId("patient-sex").value = value.sex;
      renderQuestion();
    },
    snapshot: (model = "points") =>
      clone({
        answers: state.answers,
        rules: activeRules(model),
        model: "Model",
      }),
    downloadJson,
  };
  renderQuestion();
})();
