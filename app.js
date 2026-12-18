(function () {
  "use strict";

  /* ------------------------------------------------------------------ *
   * Data
   * ------------------------------------------------------------------ */

  const PASSAGES = [
    "The quick brown fox jumps over the lazy dog, but a truly fast typist focuses on rhythm rather than speed. Keep your eyes on the text, relax your hands, and let accuracy lead the way.",
    "Practice does not make perfect; perfect practice makes perfect. Each session is a chance to build muscle memory, so slow down whenever errors appear and let consistency grow.",
    "A calm mind and steady fingers can type far more than a hurried one. Breathe, find your pace, and remember that every clean sentence is a small victory worth keeping.",
    "Technology moves quickly, yet the keyboard remains one of the most direct ways to turn thought into action. Clear input, careful timing, and honest feedback make any skill improve.",
    "Rain tapped softly on the window while the old clock counted seconds in the hall. Inside the quiet room, only the sound of keys marked the passing of another minute.",
    "Good software feels simple because someone cared about every detail. Buttons respond, text is readable, and feedback arrives exactly when the user needs it most.",
    "Plan 3 small steps, test each one, and write down what changed: 2 minutes of review often saves 20 minutes of debugging later."
  ];

  // Standard definition: one "word" is five correct characters.
  const CHARS_PER_WORD = 5;
  const DEFAULT_HINT =
    "Start typing to begin. Backspace fixes mistakes; the timer stops when you reach the end.";

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  const byId = (id) => document.getElementById(id);

  const els = {
    stage: byId("stage"),
    passageWrap: byId("passageWrap"),
    passageView: byId("passageView"),
    input: byId("typingInput"),
    progress: byId("progress"),
    progressBar: byId("progressBar"),
    results: byId("resultsView"),

    modeSelect: byId("modeSelect"),
    restartBtn: byId("restartBtn"),
    newBtn: byId("newBtn"),
    retryBtn: byId("retryBtn"),
    newBtn2: byId("newBtn2"),
    hint: byId("hint"),

    statTime: byId("statTime"),
    statWpm: byId("statWpm"),
    statCpm: byId("statCpm"),
    statAccuracy: byId("statAccuracy"),
    statErrors: byId("statErrors"),

    resultsReason: byId("resultsReason"),
    resultsTitle: byId("resultsTitle"),
    resWpm: byId("resWpm"),
    resCpm: byId("resCpm"),
    resAccuracy: byId("resAccuracy"),
    resTime: byId("resTime"),
    resErrors: byId("resErrors"),
    resChars: byId("resChars")
  };

  /* ------------------------------------------------------------------ *
   * State
   * ------------------------------------------------------------------ */

  const state = {
    passage: "",
    typed: "",
    started: false,
    finished: false,
    startTime: 0,
    elapsedMs: 0,
    limitMs: 0, // 0 = untimed, otherwise time limit in milliseconds
    timerId: null,
    totalKeystrokes: 0,
    errorKeystrokes: 0
  };

  /* ------------------------------------------------------------------ *
   * Helpers
   * ------------------------------------------------------------------ */

  function randomPassage(exclude) {
    const pool = PASSAGES.filter((p) => p !== exclude);
    const list = pool.length > 0 ? pool : PASSAGES;
    return list[Math.floor(Math.random() * list.length)];
  }

  function formatClock(ms) {
    const safeMs = Math.max(0, ms);
    const totalTenths = Math.floor(safeMs / 100);
    const tenths = totalTenths % 10;
    const totalSeconds = Math.floor(totalTenths / 10);
    const seconds = totalSeconds % 60;
    const minutes = Math.floor(totalSeconds / 60);
    return minutes + ":" + String(seconds).padStart(2, "0") + "." + tenths;
  }

  function focusInput() {
    if (els.input.disabled) return;
    els.input.focus({ preventScroll: true });
    const len = els.input.value.length;
    try {
      els.input.setSelectionRange(len, len);
    } catch (_err) {
      /* ignore */
    }
  }

  /* ------------------------------------------------------------------ *
   * Statistics
   * ------------------------------------------------------------------ */

  function computeStats() {
    const { passage, typed, elapsedMs, totalKeystrokes, errorKeystrokes } = state;

    let correctChars = 0;
    for (let i = 0; i < typed.length; i++) {
      if (typed[i] === passage[i]) correctChars++;
    }

    const minutes = elapsedMs / 60000;
    const cpm = minutes > 0 ? correctChars / minutes : 0;
    const wpm = cpm / CHARS_PER_WORD;
    const accuracy =
      totalKeystrokes > 0
        ? ((totalKeystrokes - errorKeystrokes) / totalKeystrokes) * 100
        : 100;

    return {
      timeMs: elapsedMs,
      correctChars,
      typedChars: typed.length,
      errors: errorKeystrokes,
      wpm,
      cpm,
      accuracy
    };
  }

  function updateStatsUI(stats) {
    els.statTime.textContent = formatClock(stats.timeMs);
    els.statWpm.textContent = String(Math.round(stats.wpm));
    els.statCpm.textContent = String(Math.round(stats.cpm));
    els.statAccuracy.textContent = Math.round(stats.accuracy) + "%";
    els.statErrors.textContent = String(stats.errors);
  }

  /* ------------------------------------------------------------------ *
   * Rendering
   * ------------------------------------------------------------------ */

  function renderPassage() {
    const { passage, typed, finished } = state;
    const frag = document.createDocumentFragment();

    for (let i = 0; i < passage.length; i++) {
      const ch = passage[i];
      const span = document.createElement("span");
      span.className = "char";
      span.textContent = ch;

      if (i < typed.length) {
        span.classList.add(typed[i] === ch ? "correct" : "incorrect");
      } else if (i === typed.length && !finished) {
        span.classList.add("current");
      } else {
        span.classList.add("pending");
      }

      frag.appendChild(span);
    }

    els.passageView.replaceChildren(frag);
  }

  function updateProgress() {
    const pct = state.passage.length
      ? (state.typed.length / state.passage.length) * 100
      : 0;
    els.progressBar.style.width = Math.min(100, pct) + "%";
  }

  /* ------------------------------------------------------------------ *
   * Timer
   * ------------------------------------------------------------------ */

  function startTimer() {
    state.started = true;
    state.startTime = performance.now();
    els.hint.textContent =
      state.limitMs > 0
        ? "Timer running — " +
          state.limitMs / 1000 +
          "-second sprint in progress. Backspace fixes mistakes."
        : "Timer running — finish the passage to see your results. Backspace fixes mistakes.";
    state.timerId = window.setInterval(tick, 100);
  }

  function stopTimer() {
    if (state.timerId !== null) {
      window.clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function tick() {
    if (!state.started || state.finished) return;

    const elapsed = performance.now() - state.startTime;

    if (state.limitMs > 0 && elapsed >= state.limitMs) {
      state.elapsedMs = state.limitMs;
      updateStatsUI(computeStats());
      finish("time");
      return;
    }

    state.elapsedMs = elapsed;
    updateStatsUI(computeStats());
  }

  /* ------------------------------------------------------------------ *
   * Input handling
   * ------------------------------------------------------------------ */

  function handleInput() {
    if (state.finished) return;

    let value = els.input.value.replace(/[\r\n]+/g, " ");

    // Never let the input grow past the passage length.
    if (value.length > state.passage.length) {
      value = value.slice(0, state.passage.length);
      els.input.value = value;
    }

    // Count every newly inserted character; mistakes stay counted even if fixed.
    const prevLen = state.typed.length;
    if (value.length > prevLen) {
      for (let i = prevLen; i < value.length; i++) {
        state.totalKeystrokes++;
        if (value[i] !== state.passage[i]) state.errorKeystrokes++;
      }
    }

    state.typed = value;

    if (!state.started && value.length > 0) {
      startTimer();
    }

    renderPassage();
    updateProgress();
    updateStatsUI(computeStats());

    if (value.length === state.passage.length) {
      finish("complete");
    }
  }

  /* ------------------------------------------------------------------ *
   * Finish / results
   * ------------------------------------------------------------------ */

  function finish(reason) {
    if (state.finished) return;
    state.finished = true;
    stopTimer();

    if (state.started) {
      state.elapsedMs = performance.now() - state.startTime;
    }
    if (state.limitMs > 0) {
      state.elapsedMs = Math.min(state.elapsedMs, state.limitMs);
    }

    els.input.disabled = true;

    const stats = computeStats();
    renderPassage();
    updateProgress();
    updateStatsUI(stats);
    showResults(reason, stats);
  }

  function pickTitle(reason, stats) {
    if (reason === "time") {
      if (stats.wpm >= 60) return "Blazing fast!";
      if (stats.wpm >= 35) return "Nice pace!";
      return "Keep practicing!";
    }
    if (stats.errors === 0 && stats.accuracy >= 100) return "Flawless finish!";
    if (stats.accuracy >= 90) return "Well done!";
    return "Finished — now polish accuracy!";
  }

  function showResults(reason, stats) {
    els.resultsReason.textContent = reason === "time" ? "Time's up" : "Passage complete";
    els.resultsTitle.textContent = pickTitle(reason, stats);

    els.resWpm.textContent = String(Math.round(stats.wpm));
    els.resCpm.textContent = String(Math.round(stats.cpm));
    els.resAccuracy.textContent = stats.accuracy.toFixed(1) + "%";
    els.resTime.textContent = (stats.timeMs / 1000).toFixed(1) + "s";
    els.resErrors.textContent = String(stats.errors);
    els.resChars.textContent = stats.correctChars + " / " + stats.typedChars;

    els.results.hidden = false;
    els.passageWrap.hidden = true;
    els.progress.hidden = true;
    els.hint.textContent =
      "Use Try again for this passage, or New passage for a fresh one.";

    els.retryBtn.focus({ preventScroll: true });
  }

  /* ------------------------------------------------------------------ *
   * Reset
   * ------------------------------------------------------------------ */

  function resetTest(newPassage) {
    stopTimer();

    if (newPassage) {
      state.passage = randomPassage(state.passage);
    }

    state.typed = "";
    state.started = false;
    state.finished = false;
    state.startTime = 0;
    state.elapsedMs = 0;
    state.totalKeystrokes = 0;
    state.errorKeystrokes = 0;

    els.input.value = "";
    els.input.disabled = false;
    els.results.hidden = true;
    els.passageWrap.hidden = false;
    els.progress.hidden = false;
    els.hint.textContent =
      state.limitMs > 0
        ? "Type as much as you can in " +
          state.limitMs / 1000 +
          " seconds. Backspace fixes mistakes."
        : DEFAULT_HINT;

    renderPassage();
    updateProgress();
    updateStatsUI(computeStats());
    focusInput();
  }

  function applyMode() {
    const mode = els.modeSelect.value;
    state.limitMs = mode === "untimed" ? 0 : Number(mode) * 1000;
    resetTest(false);
  }

  /* ------------------------------------------------------------------ *
   * Events
   * ------------------------------------------------------------------ */

  els.input.addEventListener("input", handleInput);

  // Keep the test append-only: block caret movement, Enter, Delete, and
  // editing shortcuts that would rewrite the invisible textarea's content.
  els.input.addEventListener("keydown", function (e) {
    if (state.finished) return;

    const key = e.key;
    if (
      key === "Enter" ||
      key === "Delete" ||
      key === "ArrowLeft" ||
      key === "ArrowRight" ||
      key === "ArrowUp" ||
      key === "ArrowDown" ||
      key === "Home" ||
      key === "End" ||
      key === "PageUp" ||
      key === "PageDown" ||
      key === "Insert"
    ) {
      e.preventDefault();
      return;
    }

    if (
      (e.ctrlKey || e.metaKey) &&
      ["a", "v", "x", "z", "y"].indexOf(key.toLowerCase()) !== -1
    ) {
      e.preventDefault();
    }
  });

  els.input.addEventListener("paste", function (e) {
    e.preventDefault();
  });

  els.input.addEventListener("drop", function (e) {
    e.preventDefault();
  });

  els.stage.addEventListener("click", function (e) {
    if (!state.finished && e.target === els.stage) {
      focusInput();
    }
  });

  window.addEventListener("blur", function () {
    els.passageWrap.classList.add("unfocused");
  });

  window.addEventListener("focus", function () {
    els.passageWrap.classList.remove("unfocused");
  });

  els.modeSelect.addEventListener("change", applyMode);

  els.restartBtn.addEventListener("click", function () {
    resetTest(false);
  });

  els.newBtn.addEventListener("click", function () {
    resetTest(true);
  });

  els.retryBtn.addEventListener("click", function () {
    resetTest(false);
  });

  els.newBtn2.addEventListener("click", function () {
    resetTest(true);
  });

  /* ------------------------------------------------------------------ *
   * Init
   * ------------------------------------------------------------------ */

  state.limitMs = 0;
  state.passage = randomPassage("");
  resetTest(false);
})();
