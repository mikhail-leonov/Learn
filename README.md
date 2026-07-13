# Trainer

A single-page, offline, dependency-light quiz app in the **FT framework** family
(sibling of *Anecdotes*). It drills the user on training data loaded from a JSON
file: each item is a question with several answers (typically 6), each answer
marked `proper: 0 | 1`. Questions are asked in random order, answers are shuffled,
proper picks are counted, and the run ends with a percentage plus a review of
every missed question.

Aesthetic: the archivist's exam drawer. Questions are index/exam cards on aged
ruled paper; answers are lettered answer-sheet rows (A-F); the accent is an
examiner's blue pencil. Green marks proper answers, the red margin line marks
mistakes.

---

## Quick start

1. Extract the project so it sits at e.g. `D:\Projects\Trainer\`.
2. Copy the shared FT assets from a sibling project (e.g. Anecdotes) — they are
   **not** bundled:
   - `public/css/bootstrap/bootstrap.min.css`
   - `public/js/bootstrap/bootstrap.min.js`
   - `public/fonts/common/` (Fraunces + `fraunces.css`)
   - `public/icons/common/` (Bootstrap Icons + `bootstrap-icons.css`)
3. Open `index.html` in a browser (no server or build step required).
4. Drop `sample-training.json` onto the **Load JSON** control (or click it to
   pick a file) and hit **Start**.

---

## Project structure

```
Trainer/
├── index.html                  app shell: header/loader, 4 screens, footer
├── sample-training.json        5 demo questions for smoke-testing
└── public/
    ├── css/
    │   └── app.css             design tokens + all app styles
    └── js/
        ├── app.js              FT i18n engine + the Trainer app (one file)
        └── lng/
            ├── en.js           English pack (self-registering)
            └── ru.js           Russian pack (self-registering)
```

Script load order matters and is fixed in `index.html`:
`bootstrap.min.js` → `app.js` (defines `window.FT` + `FT.I18n`) → language packs.
The app's `init()` is deferred to `DOMContentLoaded`, by which point all packs
have registered.

---

## Input JSON format

Canonical shape — a top-level array:

```json
[
  {
    "question": "Which HTTP status code means 'Not Found'?",
    "answers": [
      { "text": "200", "proper": 0 },
      { "text": "301", "proper": 0 },
      { "text": "403", "proper": 0 },
      { "text": "404", "proper": 1 },
      { "text": "500", "proper": 0 },
      { "text": "502", "proper": 0 }
    ]
  }
]
```

`normalize()` also tolerates:

| Aspect        | Accepted variants                                        |
|---------------|----------------------------------------------------------|
| Root          | `[...]`, `{ "questions": [...] }`, `{ "items": [...] }`  |
| Question text | `question`, `q`, `title`                                  |
| Answer list   | `answers`, `variants`, `options`                          |
| Answer text   | `text`, `answer`, `a`                                     |
| Proper flag   | `proper`, `correct`, `right` (truthy number → 1)          |
| String answers| plain strings + numeric `proper`/`correct` **index** on the question |

Validation: an item is kept only if it has question text, **≥ 2 answers**, and
**≥ 1 proper answer**. Multiple `proper: 1` answers are allowed — picking any
one of them counts as correct, and the review lists all of them. Six answers is
the intended case, not a hard limit.

Loading several files appends and **dedupes** by a content-derived id
(FNV-1a 32-bit hash of question + answers, base36) — reloading the same or an
overlapping file is harmless. **Clear all** wipes everything.

---

## App flow

1. **Empty** — hint about the expected JSON.
2. **Ready** — after a successful load: question count + **Start** button.
3. **Quiz** — one question at a time:
   - question order: a shuffled deck (Fisher–Yates), each question exactly once;
   - answer order: shuffled per question; the shuffled snapshot is stored so the
     final review shows exactly what the user saw;
   - position `n / total`, running proper counter, and a thin progress bar;
   - clicking an answer locks the rows, colors the pick green/red, reveals every
     proper answer, then a **Next** (or **Finish** on the last card) appears;
   - **Quit** returns to Ready without a score.
4. **Done** — big percentage, `{ok} proper out of {total}`, then either a
   "perfect run" note or a review list: for each miss, the question, **Your pick**
   (red) and the **Proper** answer(s) (green). **Try again** reshuffles and restarts.

### Keyboard (quiz screen)

| Key            | Action                          |
|----------------|---------------------------------|
| `1` … `9`      | pick answer A … I               |
| `Enter` / `→`  | next question (after answering) |
| `Esc`          | quit the run                    |

---

## Internationalization

`FT.I18n` (embedded at the top of `app.js`) is a tiny key/value engine:

- packs call `FT.I18n.register(code, { name, nativeName, dir, strings })`;
- static markup is translated via `data-i18n="key"` (textContent) and
  `data-i18n-attr="attr:key;attr2:key2"` (attributes);
- dynamic strings use `FT.I18n.t(key)` with `{placeholder}` substitution
  (`fmt()` helper in the app);
- switching language mid-run does **not** reset the run: static chrome is
  re-applied, dynamic strings are refreshed via `refreshDynamic()`.

To add a language: copy `public/js/lng/en.js`, translate the `strings` map,
register a new code, add a `<script>` tag after the existing packs. The switcher
builds itself from registered packs.

---

## Implementation notes

- **No frameworks** beyond Bootstrap CSS/JS for base button styling; the app is
  plain ES5, IIFE-scoped, one global (`window.FT`).
- **Safety:** all user JSON reaches the DOM through `textContent` only — it is
  never injected as HTML.
- **State machine:** `state.phase ∈ idle | ready | quiz | done`; `render()`
  toggles the four screens off it.
- **Accessibility:** visible `:focus-visible` outlines; focus moves to the
  Next button once a question resolves; `prefers-reduced-motion` disables
  transitions.
- **No persistence:** nothing is written to storage; refresh clears the data.

---

Built on the FT framework.
