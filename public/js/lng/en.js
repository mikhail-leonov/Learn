/* js/lng/en.js - English language pack. Registers itself with the i18n engine. */
(function (FT) {
  "use strict";
  FT.I18n.register("en", {
    name: "English",
    nativeName: "English",
    dir: "ltr",
    strings: {
      "app.title": "Trainer",
      "app.tagline": "A question drill for knowledge worth keeping.",
      "loader.prompt": "Load JSON",
      "loader.hint": "Drop a JSON file here, or click to choose - a list of questions, each with answers marked proper 0 or 1",
      "loader.error": "Couldn't read that file - is it valid JSON?",
      "loader.empty": "That file had no usable questions in it (each needs a question, answers, and at least one proper answer).",
      "empty.title": "No questions loaded yet.",
      "empty.hint": "Load a JSON file: a list of questions, each with 6 answers marked proper 0 or 1.",
      "ready.count": "{n} questions ready.",
      "action.start": "Start",
      "action.next": "Next",
      "action.finish": "Finish",
      "action.restart": "Try again",
      "action.quit": "Quit",
      "action.clear": "Clear all",
      "quiz.position": "{n} / {total}",
      "quiz.score": "Proper so far: {ok}",
      "result.title": "Session complete",
      "result.detail": "{ok} proper out of {total}",
      "result.missed": "Questions you missed",
      "result.yours": "Your pick",
      "result.proper": "Proper",
      "result.perfect": "A perfect run - every answer proper.",
      "footer.note": "Built on the FT framework."
    }
  });
})(window.FT);
