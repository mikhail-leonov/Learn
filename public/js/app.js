/* js/app.js - Trainer.
   Single file combining the FT i18n engine and the app.
   Load order: bootstrap, then THIS file, then the language packs (en.js, ru.js).
   The engine must exist before any pack registers; the app's init() is deferred
   to DOMContentLoaded, by which point all packs have registered themselves. */
/* ===========================================================================
   FT namespace + i18n engine
   Defines window.FT and FT.I18n. Must run before any language pack.
   =========================================================================== */
window.FT = window.FT || {};
(function (FT) {
  "use strict";
  var packs = {};      // code -> pack
  var current = null;  // active language code
  var listeners = [];  // change callbacks
  function apply(root) {
    root = root || document;
    root.querySelectorAll("[data-i18n]").forEach(function (el) {
      var key = el.getAttribute("data-i18n");
      el.textContent = I18n.t(key, el.textContent);
    });
    root.querySelectorAll("[data-i18n-attr]").forEach(function (el) {
      el.getAttribute("data-i18n-attr").split(";").forEach(function (pair) {
        var bits = pair.split(":");
        if (bits.length === 2) {
          el.setAttribute(bits[0].trim(), I18n.t(bits[1].trim()));
        }
      });
    });
  }
  var I18n = {
    register: function (code, pack) {
      pack = pack || {};
      pack.code = code;
      packs[code] = pack;
    },
    languages: function () {
      return Object.keys(packs).map(function (code) {
        var p = packs[code];
        return {
          code: code,
          name: p.name || code,
          nativeName: p.nativeName || p.name || code,
          dir: p.dir || "ltr"
        };
      });
    },
    has: function (code) { return Object.prototype.hasOwnProperty.call(packs, code); },
    get: function () { return current; },
    set: function (code) {
      if (!packs[code]) return false;
      current = code;
      var doc = document.documentElement;
      doc.lang = code;
      doc.dir = packs[code].dir || "ltr";
      apply(document);
      listeners.forEach(function (fn) { try { fn(code); } catch (e) { /* ignore */ } });
      return true;
    },
    onChange: function (fn) { if (typeof fn === "function") listeners.push(fn); },
    t: function (key, fallback) {
      var p = packs[current];
      var s = p && p.strings ? p.strings[key] : undefined;
      if (s === undefined || s === null || s === "") {
        return fallback !== undefined ? fallback : key;
      }
      return s;
    },
    apply: apply
  };
  FT.I18n = I18n;
})(window.FT);
/* ===========================================================================
   Trainer app
   Loads a JSON list of training questions (question + 6 answers, each marked
   proper 0|1), asks them one by one in random order with the answers shuffled,
   counts proper picks, and finishes with a percentage plus a review of every
   missed question showing the proper answer and what the user chose.
   =========================================================================== */
(function (FT) {
  "use strict";
  if (!FT || !FT.I18n) {
    console.error("FT i18n engine must be defined before the app runs");
    return;
  }
  var state = {
    questions: [],   // [{ id, text, answers:[{ text, proper }] }]
    phase: "idle",   // idle | ready | quiz | done
    deck: [],        // shuffled question order for this run (indexes into questions)
    pos: 0,          // current position in the deck
    correct: 0,      // proper answers so far
    // per-question run records:
    // { question, answers (shuffled snapshot), chosen (index into answers, -1), ok }
    results: [],
    answered: false  // has the current question been resolved yet
  };
  var els = {};
  function $(id) { return document.getElementById(id); }
  function cache() {
    [
      "fileInput", "fileDrop", "loaderMeta", "clearAll", "loaderError",
      "emptyState", "readyState", "readyCount", "startBtn",
      "quiz", "quizPos", "quizScore", "progressFill", "questionText",
      "answerList", "quitBtn", "nextBtn",
      "result", "scorePercent", "scoreDetail", "restartBtn",
      "reviewBlock", "reviewList", "perfectNote", "langSwitch"
    ].forEach(function (id) { els[id] = $(id); });
  }
  // ---- helpers ----
  // Stable id derived from the question itself (FNV-1a, 32-bit, base36).
  // Same content -> same id, so loading overlapping files dedupes cleanly.
  function hashContent(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
    }
    return (h >>> 0).toString(36);
  }
  // Fisher-Yates on a copy.
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function fmt(key, vars) {
    var s = FT.I18n.t(key);
    Object.keys(vars).forEach(function (k) {
      s = s.replace("{" + k + "}", vars[k]);
    });
    return s;
  }
  // ---- data ----
  // Accepts: a top-level array, or { questions: [...] } / { items: [...] }.
  // Each item: { question, answers: [{ text, proper: 0|1 }, ...] }.
  // Tolerated variants: q/title for question; variants/options for answers;
  // answer/a for answer text; correct/right for proper; answers as plain
  // strings with a numeric `proper` index on the question itself.
  function normalize(raw) {
    var arr = Array.isArray(raw) ? raw
      : (raw && Array.isArray(raw.questions)) ? raw.questions
      : (raw && Array.isArray(raw.items)) ? raw.items
      : [];
    return arr.map(function (q) {
      q = q || {};
      var text = q.question != null ? String(q.question)
               : q.q        != null ? String(q.q)
               : q.title    != null ? String(q.title) : "";
      var list = Array.isArray(q.answers) ? q.answers
               : Array.isArray(q.variants) ? q.variants
               : Array.isArray(q.options) ? q.options : [];
      var properIdx = typeof q.proper === "number" ? q.proper
                    : typeof q.correct === "number" ? q.correct : -1;
      var answers = list.map(function (a, i) {
        if (typeof a === "string") a = { text: a, proper: i === properIdx ? 1 : 0 };
        a = a || {};
        var t = a.text   != null ? String(a.text)
              : a.answer != null ? String(a.answer)
              : a.a      != null ? String(a.a) : "";
        var p = a.proper != null ? a.proper
              : a.correct != null ? a.correct
              : a.right   != null ? a.right : 0;
        return { text: t.trim(), proper: Number(p) ? 1 : 0 };
      }).filter(function (a) { return a.text; });
      return {
        id: hashContent(text + "\u0000" + answers.map(function (a) {
          return a.proper + a.text;
        }).join("\u0001")),
        text: text.trim(),
        answers: answers
      };
    }).filter(function (q) {
      // a usable question has text, at least 2 answers, and at least 1 proper
      return q.text
        && q.answers.length >= 2
        && q.answers.some(function (a) { return a.proper; });
    });
  }
  // Append incoming questions to whatever is already loaded, deduping by
  // content id. Returns the count parsed from this file.
  function ingest(raw) {
    var incoming = normalize(raw);
    var seen = {};
    state.questions.forEach(function (q) { seen[q.id] = true; });
    incoming.forEach(function (q) {
      if (!seen[q.id]) { state.questions.push(q); seen[q.id] = true; }
    });
    if (state.questions.length && state.phase === "idle") state.phase = "ready";
    render();
    return incoming.length;
  }
  function clearAll() {
    state.questions = [];
    state.phase = "idle";
    state.deck = [];
    state.results = [];
    state.pos = 0;
    state.correct = 0;
    render();
  }
  // ---- run control ----
  function startRun() {
    if (!state.questions.length) return;
    state.deck = shuffle(state.questions.map(function (_, i) { return i; }));
    state.pos = 0;
    state.correct = 0;
    state.results = [];
    state.phase = "quiz";
    render();
  }
  function quitRun() {
    state.phase = "ready";
    render();
  }
  function currentQuestion() {
    return state.questions[state.deck[state.pos]];
  }
  function pickAnswer(idx) {
    if (state.answered) return;
    state.answered = true;
    var rec = state.results[state.results.length - 1];
    rec.chosen = idx;
    rec.ok = rec.answers[idx].proper === 1;
    if (rec.ok) state.correct++;
    resolveAnswers(rec);
    els.quizScore.textContent = fmt("quiz.score", { ok: state.correct });
    var last = state.pos === state.deck.length - 1;
    els.nextBtn.hidden = false;
    els.nextBtn.querySelector("[data-i18n]").setAttribute(
      "data-i18n", last ? "action.finish" : "action.next");
    FT.I18n.apply(els.nextBtn);
    els.nextBtn.focus();
  }
  function nextQuestion() {
    if (!state.answered) return;
    if (state.pos === state.deck.length - 1) {
      state.phase = "done";
      render();
      return;
    }
    state.pos++;
    renderQuestion();
  }
  // ---- rendering ----
  function render() {
    var hasData = state.questions.length > 0;
    els.loaderMeta.hidden = !hasData;
    els.emptyState.hidden = state.phase !== "idle";
    els.readyState.hidden = state.phase !== "ready";
    els.quiz.hidden       = state.phase !== "quiz";
    els.result.hidden     = state.phase !== "done";
    if (state.phase === "ready") {
      els.readyCount.textContent = fmt("ready.count", { n: state.questions.length });
    } else if (state.phase === "quiz") {
      renderQuestion();
    } else if (state.phase === "done") {
      renderResult();
    }
  }
  function renderQuestion() {
    var q = currentQuestion();
    state.answered = false;
    // snapshot the shuffled answers so the review can show exactly what was seen
    state.results.push({
      question: q.text,
      answers: shuffle(q.answers),
      chosen: -1,
      ok: false
    });
    var rec = state.results[state.results.length - 1];
    els.quizPos.textContent = fmt("quiz.position",
      { n: state.pos + 1, total: state.deck.length });
    els.quizScore.textContent = fmt("quiz.score", { ok: state.correct });
    els.progressFill.style.width =
      (state.pos / state.deck.length * 100) + "%";
    els.questionText.textContent = q.text;
    els.nextBtn.hidden = true;
    els.answerList.innerHTML = "";
    rec.answers.forEach(function (a, i) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "answer";
      var letter = document.createElement("span");
      letter.className = "answer-letter";
      letter.textContent = String.fromCharCode(65 + i); // A, B, C ...
      var txt = document.createElement("span");
      txt.className = "answer-text";
      txt.textContent = a.text;
      btn.appendChild(letter);
      btn.appendChild(txt);
      btn.addEventListener("click", function () { pickAnswer(i); });
      els.answerList.appendChild(btn);
    });
  }
  // Color the rows once a pick is made: the chosen one green or red,
  // every proper one revealed green, the rest dimmed. All rows lock.
  function resolveAnswers(rec) {
    var rows = els.answerList.querySelectorAll(".answer");
    rows.forEach(function (row, i) {
      row.disabled = true;
      var a = rec.answers[i];
      var mark = document.createElement("i");
      mark.className = "answer-mark bi";
      if (a.proper) {
        row.classList.add("is-proper");
        mark.classList.add("bi-check-lg");
        row.appendChild(mark);
      } else if (i === rec.chosen) {
        row.classList.add("is-wrong");
        mark.classList.add("bi-x-lg");
        row.appendChild(mark);
      } else {
        row.classList.add("is-dim");
      }
    });
    els.progressFill.style.width =
      ((state.pos + 1) / state.deck.length * 100) + "%";
  }
  function renderResult() {
    var total = state.results.length;
    var pct = total ? Math.round(state.correct / total * 100) : 0;
    els.scorePercent.textContent = pct + "%";
    els.scoreDetail.textContent = fmt("result.detail",
      { ok: state.correct, total: total });
    var missed = state.results.filter(function (r) { return !r.ok; });
    els.reviewBlock.hidden = missed.length === 0;
    els.perfectNote.hidden = missed.length !== 0;
    els.reviewList.innerHTML = "";
    missed.forEach(function (r) { els.reviewList.appendChild(reviewCard(r)); });
  }
  // One missed question: the question, what the user chose (red),
  // and the proper answer(s) (green). textContent only - user JSON
  // is never injected as HTML.
  function reviewCard(r) {
    var el = document.createElement("article");
    el.className = "review-item";
    var h = document.createElement("h3");
    h.className = "review-question";
    h.textContent = r.question;
    el.appendChild(h);
    function row(cls, keyLabel, text) {
      var div = document.createElement("div");
      div.className = "review-row " + cls;
      var key = document.createElement("span");
      key.className = "review-key";
      key.textContent = keyLabel;
      var val = document.createElement("span");
      val.className = "review-val";
      val.textContent = text;
      div.appendChild(key);
      div.appendChild(val);
      return div;
    }
    if (r.chosen !== -1) {
      el.appendChild(row("is-yours", FT.I18n.t("result.yours"),
        r.answers[r.chosen].text));
    }
    r.answers.forEach(function (a) {
      if (a.proper) {
        el.appendChild(row("is-proper", FT.I18n.t("result.proper"), a.text));
      }
    });
    return el;
  }
  // ---- loader ----
  function showError(msg) {
    els.loaderError.textContent = msg;
    els.loaderError.hidden = false;
    clearTimeout(showError._t);
    showError._t = setTimeout(function () { els.loaderError.hidden = true; }, 4000);
  }
  function readFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var data;
      try { data = JSON.parse(reader.result); }
      catch (e) { showError(FT.I18n.t("loader.error")); return; }
      var added = ingest(data);
      if (!added) showError(FT.I18n.t("loader.empty"));
    };
    reader.onerror = function () { showError(FT.I18n.t("loader.error")); };
    reader.readAsText(file);
  }
  // ---- language switcher ----
  function buildLangSwitcher() {
    els.langSwitch.innerHTML = "";
    FT.I18n.languages().forEach(function (l) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "btn btn-sm btn-outline-dark lang-btn";
      b.textContent = l.nativeName;
      b.title = l.name;
      b.setAttribute("data-lang", l.code);
      b.addEventListener("click", function () { FT.I18n.set(l.code); });
      els.langSwitch.appendChild(b);
    });
  }
  function syncLang() {
    var cur = FT.I18n.get();
    els.langSwitch.querySelectorAll("[data-lang]").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-lang") === cur);
    });
  }
  // Language change must not lose a run in progress: re-translate the static
  // chrome (I18n.set already did) and refresh only the dynamic strings.
  function refreshDynamic() {
    if (state.phase === "ready") {
      els.readyCount.textContent = fmt("ready.count", { n: state.questions.length });
    } else if (state.phase === "quiz") {
      els.quizPos.textContent = fmt("quiz.position",
        { n: state.pos + 1, total: state.deck.length });
      els.quizScore.textContent = fmt("quiz.score", { ok: state.correct });
    } else if (state.phase === "done") {
      renderResult();
    }
  }
  // ---- wiring ----
  function bindEvents() {
    els.fileInput.addEventListener("change", function (e) {
      if (e.target.files && e.target.files[0]) readFile(e.target.files[0]);
      e.target.value = "";
    });
    ["dragenter", "dragover"].forEach(function (ev) {
      els.fileDrop.addEventListener(ev, function (e) {
        e.preventDefault();
        els.fileDrop.classList.add("is-over");
      });
    });
    ["dragleave", "drop"].forEach(function (ev) {
      els.fileDrop.addEventListener(ev, function (e) {
        e.preventDefault();
        els.fileDrop.classList.remove("is-over");
      });
    });
    els.fileDrop.addEventListener("drop", function (e) {
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) readFile(f);
    });
    els.clearAll.addEventListener("click", clearAll);
    els.startBtn.addEventListener("click", startRun);
    els.restartBtn.addEventListener("click", startRun);
    els.quitBtn.addEventListener("click", quitRun);
    els.nextBtn.addEventListener("click", nextQuestion);
    document.addEventListener("keydown", function (e) {
      if (state.phase !== "quiz") return;
      // 1..9 pick an answer; Enter / ArrowRight advance once answered
      if (e.key >= "1" && e.key <= "9") {
        var i = Number(e.key) - 1;
        var rec = state.results[state.results.length - 1];
        if (!state.answered && rec && i < rec.answers.length) {
          pickAnswer(i);
          e.preventDefault();
        }
      } else if ((e.key === "Enter" || e.key === "ArrowRight") && state.answered) {
        nextQuestion();
        e.preventDefault();
      } else if (e.key === "Escape") {
        quitRun();
        e.preventDefault();
      }
    });
  }
  function init() {
    cache();
    bindEvents();
    buildLangSwitcher();
    FT.I18n.onChange(function () {
      syncLang();
      refreshDynamic();
    });
    var initial = FT.I18n.has("en") ? "en"
      : (FT.I18n.languages()[0] && FT.I18n.languages()[0].code);
    if (initial) FT.I18n.set(initial);
    syncLang();
    render();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window.FT);
