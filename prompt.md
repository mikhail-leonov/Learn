# prompt.md — regeneration prompt for the Trainer app

The prompt below is self-contained: given to a capable code-generation model, it
should reproduce this project (structure, behavior, and look) without access to
the original files.

---

## Prompt

Build **Trainer** — a single-page, offline quiz/drill web app, part of the "FT
framework" family of small apps. No build step, no server, no external network
calls; it must run by opening `index.html` from disk. Plain ES5 JavaScript
(IIFE-scoped, `var`, no classes, no arrow functions), one global namespace
`window.FT`. The only third-party assets are local copies of Bootstrap 5
(CSS+JS), Bootstrap Icons, and the Fraunces font — reference them at
`public/css/bootstrap/bootstrap.min.css`, `public/js/bootstrap/bootstrap.min.js`,
`public/icons/common/bootstrap-icons.css`, `public/fonts/common/fraunces.css`,
but do NOT generate them.

### File layout (generate exactly these files)

```
Trainer/
├── index.html
├── sample-training.json        (5 plausible demo questions, 6 answers each)
├── README.md
└── public/
    ├── css/app.css
    └── js/
        ├── app.js              (i18n engine + app, ONE file)
        └── lng/en.js, lng/ru.js
```

Script order in `index.html`: bootstrap → `app.js` → `lng/en.js` → `lng/ru.js`,
with `?v=1` cache-busting query strings. `app.js` defines the engine at the top
and defers the app's `init()` to `DOMContentLoaded` so packs register first.

### Purpose and data

The app displays training data from a user-supplied JSON file. Canonical item:
a **question** plus **6 answers**, each answer carrying a mark `proper: 0|1`.

```json
[{ "question": "…", "answers": [{ "text": "…", "proper": 1 }, …] }]
```

A `normalize(raw)` function must tolerate real-world variance:
- root: bare array, `{questions:[…]}`, or `{items:[…]}`;
- question text under `question` | `q` | `title`;
- answer list under `answers` | `variants` | `options`;
- answer text under `text` | `answer` | `a`;
- proper flag under `proper` | `correct` | `right` (any truthy number → 1);
- answers given as plain strings with a numeric `proper`/`correct` **index**
  field on the question object.

Keep an item only if it has question text, ≥2 answers, and ≥1 proper answer.
Multiple proper answers are legal: picking any proper one counts as correct.

Give every question a **stable content-derived id**: FNV-1a 32-bit hash
(offset basis 0x811c9dc5) over question + answers joined with control-char
separators, rendered base36. Loading additional files APPENDS and dedupes by
this id; the empty file / bad JSON cases show a dismissable timed error line.
A "Clear all" button wipes everything back to the empty state.

### App flow (state machine: `idle | ready | quiz | done`)

1. **idle** — centered empty state: icon, "No questions loaded yet", a hint
   describing the JSON format.
2. **ready** — after a load: a centered card with an icon, "{n} questions
   ready.", and a large **Start** button.
3. **quiz** — user hits Start:
   - build a **shuffled deck** (Fisher–Yates on index array); each question is
     asked exactly once per run;
   - for each question, **shuffle its answers** and store that shuffled
     snapshot in a per-run `results` record `{question, answers, chosen, ok}`
     so the final review reflects exactly what was displayed;
   - header row: position `{n} / {total}` (accent color, tabular numerals) on
     the left, running counter "Proper so far: {ok}" on the right; below it a
     4px progress bar that fills question-by-question;
   - the question renders as a card; answers render as full-width lettered
     rows — a circled serif letter A, B, C… then the answer text;
   - clicking a row (or pressing keys `1`–`9`): lock all rows (`disabled`),
     record the pick, increment the counter if `proper===1`, then color:
     every proper row green with a check icon, the chosen wrong row red with
     an x icon, all remaining rows dimmed; reveal a **Next** button (labelled
     **Finish** on the last question) and focus it;
   - `Enter`/`ArrowRight` advance after answering; `Escape` (or a small Quit
     button) abandons the run back to **ready**;
   - all user strings reach the DOM via `textContent` ONLY — never innerHTML.
4. **done** — a score card: uppercase eyebrow label "Session complete", a huge
   serif percentage (`Math.round(correct/total*100)`), the line "{ok} proper
   out of {total}", and a **Try again** button that reshuffles and restarts.
   Below: if everything was correct, a "perfect run" note with an award icon;
   otherwise a section **"Questions you missed"** listing every wrong record —
   the question, a row tagged **Your pick** (red pill + red text) with what the
   user chose, and a row tagged **Proper** (green pill + green bold text) for
   each proper answer.

### Header (identical chrome to sibling FT apps)

Brand: a rounded square accent-colored mark with a mortarboard icon + the app
title in the display face; an italic serif tagline underneath. Top-right
toolbar: a compact pill-shaped **Load JSON** control (a `<label>` wrapping a
hidden `<input type=file accept=".json,application/json">`, also a drag-and-drop
target with an `is-over` highlight state) and a button-group **language
switcher** built dynamically from registered packs. Under the header row, a
right-aligned status area: the timed error line and, once data exists, the
"Clear all" (outline-danger) button. Footer: "Built on the FT framework."

### i18n engine (top of app.js, before the app IIFE)

`FT.I18n` with: `register(code, pack)`; `languages()` returning
`[{code,name,nativeName,dir}]`; `has`, `get`, `set(code)` (sets
`documentElement.lang`/`dir`, re-applies translations, notifies listeners);
`onChange(fn)`; `t(key, fallback)` (falls back to provided text, then the key);
`apply(root)` translating `[data-i18n]` textContent and
`[data-i18n-attr="attr:key;attr2:key2"]` attributes. Dynamic strings use
`t()` + `{placeholder}` replacement. Language switching mid-quiz must NOT reset
the run: re-translate chrome, refresh only dynamic strings (position, counter,
ready count, or re-render the results screen).

Language packs (self-registering IIFEs) for **en** and **ru** with keys:
`app.title`, `app.tagline`, `loader.prompt`, `loader.hint`, `loader.error`,
`loader.empty`, `empty.title`, `empty.hint`, `ready.count`, `action.start`,
`action.next`, `action.finish`, `action.restart`, `action.quit`,
`action.clear`, `quiz.position` ("{n} / {total}"), `quiz.score`,
`result.title`, `result.detail`, `result.missed`, `result.yours`,
`result.proper`, `result.perfect`, `footer.note`. Default language: `en` if
registered, else the first pack. Russian must be real UTF-8 Cyrillic.

### Visual design (app.css)

Aesthetic: an archivist's **exam drawer** — index cards on aged ruled paper.
CSS custom properties on `:root`:

```
--paper #f5f1e8 · --card #fffdf8 · --ink #23211c · --muted #6f6a5f
--rule #d8d0bf · --margin-red #c0473a · --wrong-soft #fbe9e7
--tab #3c5a86 (examiner's blue-pencil accent) · --tab-soft #e6ebf3
--ok #2f6d4f · --ok-soft #e4efe8
--shadow (soft double shadow) · --radius 10px
--display "Fraunces", Georgia, serif · --body system-ui stack
```

Details: body has a faint ruled-paper texture via a repeating 32px
`linear-gradient` in translucent margin-red; `.container { max-width: 100% }`;
question and review cards carry a 2px vertical **red margin line** via
`::before`; answer letters are serif circles that adopt the accent on hover and
fill solid green/red when resolved; the score percentage is Fraunces at
`clamp(3rem, 9vw, 4.5rem)`; buttons reuse Bootstrap's `.btn` with a custom
`.btn-play` in the accent color. Include `:focus-visible` outlines, a
`prefers-reduced-motion` reset, and a ≤560px mobile tweak. Header, loader pill,
error box, empty state, and footer styling match the FT family conventions.

### Quality bar

ES5 only, no globals beyond `FT`; comments in the same terse style as the FT
family (section banners `/* ---------- x ---------- */`); ids cached once in an
`els` map via a `cache()` function listing every id; a single `bindEvents()`;
`render()` toggles screens off `state.phase`. No persistence, no analytics,
no network.

---

## Notes for whoever runs this prompt

- Pair it with the shared FT static assets (Bootstrap, Fraunces, Bootstrap
  Icons) copied from a sibling project; the generated code only references them.
- If regenerating just one file, paste this whole prompt plus the current
  contents of the other files as context so conventions stay aligned.
